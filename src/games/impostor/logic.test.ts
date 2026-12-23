import { describe, expect, it } from 'vitest';
import rawPairs from '../../data/impostor/pairs.json';
import {
  CATEGORIES, DEFAULT_SETTINGS, eliminate, makeRound, parseAnswer, pickPair, questionFor, reduce, safeToResume, start,
  seated, validate, type Pair, type Settings, type State,
} from './logic';

const pairs = rawPairs as Pair[];
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const settings = (n: number, extra: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS, players: Array.from({ length: n }, (_, i) => `G${i}`), ...extra,
});
const pair: Pair = { id: 'x', category: 'soldi', unit: '€', a: 'A?', b: 'B?' };

function toVote(s: Settings, impostors: number[]): State {
  let st = start(s, { ...makeRound(s, pair, seeded(1)), impostors });
  for (let i = 0; i < s.players.length; i++) {
    st = reduce(st, { type: 'open' });
    st = reduce(st, { type: 'answer', value: String(i + 1) });
  }
  expect(st.phase).toBe('table');
  st = reduce(reduce(st, { type: 'next' }), { type: 'next' });
  return st.phase === 'discuss' ? reduce(st, { type: 'next' }) : st;
}
const castVotes = (st: State, votes: number[]) =>
  votes.reduce((s, target) => reduce(reduce(s, { type: 'open' }), { type: 'vote', target }), st);

describe('domande', () => {
  it('almeno 40 coppie, id unici, nessun testo ripetuto', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(40);
    expect(new Set(pairs.map((p) => p.id)).size).toBe(pairs.length);
    const texts = pairs.flatMap((p) => [p.a, p.b]);
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('ogni categoria di serie ha 20 coppie complete', () => {
    for (const c of CATEGORIES.filter((x) => x.id !== 'nostre')) {
      expect(pairs.filter((p) => p.category === c.id && p.unit && p.a.endsWith('?') && p.b.endsWith('?'))).toHaveLength(20);
    }
  });
});

it("l'unità mostrata non fa intuire l'altra domanda", () => {
  expect(pairs.filter((p) => / o /.test(p.unit))).toEqual([]);
});

describe('sorteggio', () => {
  it('non ripete finché ce ne sono di nuove, poi ricomincia', () => {
    const rng = seeded(3);
    let used: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 21; i++) {
      const r = pickPair(pairs, ['sport'], used, rng);
      seen.push(r.pair.id);
      used = r.used;
    }
    expect(new Set(seen.slice(0, 20)).size).toBe(20);
    expect(seen[20]).not.toBe(seen[19]);
    expect(used).toHaveLength(1);
  });
  it('tutti i posti possono essere impostore e le domande si scambiano', () => {
    const rng = seeded(9);
    const rounds = Array.from({ length: 300 }, () => makeRound(settings(5), pair, rng));
    expect(new Set(rounds.map((r) => r.impostors[0])).size).toBe(5);
    expect(new Set(rounds.map((r) => r.citizenQuestion)).size).toBe(2);
  });
  it('due impostori solo da 6 in su', () => {
    expect(makeRound(settings(5, { impostors: 2 }), pair, seeded(1)).impostors).toHaveLength(1);
    expect(new Set(makeRound(settings(6, { impostors: 2 }), pair, seeded(1)).impostors).size).toBe(2);
  });
});

describe('risposte', () => {
  it.each([
    ['12', '€', '12'], [' 12,50 ', '€', '12,5'], ['0', 'volte', '0'], ['-3', '€', null], ['dodici', '€', null], ['', '€', null],
    ['11', '/10', null], ['0', '/10', null], ['7', '/10', '7'], ['  pizza   fritta ', 'testo', 'pizza fritta'],
  ])('%s %s', (raw, unit, out) => expect(parseAnswer(raw, unit)).toBe(out));
});

describe('voto e punti', () => {
  it('impostore beccato: 1 punto a tutti i cittadini, 1 in più a chi lo ha votato', () => {
    const st = castVotes(toVote(settings(4), [2]), [2, 2, 0, 0]);
    // 2 voti a testa per 2 e 0: parità, si salvano entrambi.
    expect(st.outcome).toMatchObject({ tie: true, eliminated: [], caught: [], points: [1, 1, 3, 0] });
    const ok = castVotes(toVote(settings(4), [2]), [2, 2, 0, 2]);
    expect(ok.outcome).toMatchObject({ tie: false, eliminated: [2], points: [2, 2, 0, 2] });
  });
  it('due impostori, ne prendono uno', () => {
    const st = castVotes(toVote(settings(6, { impostors: 2 }), [0, 1]), [2, 2, 0, 0, 0, 2]);
    expect(st.outcome).toMatchObject({ caught: [0], points: [0, 3, 2, 2, 2, 1] });
  });
  it('eliminate gestisce le parità sul bordo', () => {
    expect(eliminate([3, 1, 1, 0], 2)).toEqual({ eliminated: [0], tie: true });
    expect(eliminate([2, 2, 1], 2)).toEqual({ eliminated: [0, 1], tie: false });
    expect(eliminate([4, 0, 0], 2)).toEqual({ eliminated: [0], tie: false });
  });
  it('non ci si può votare da soli', () => {
    const st = reduce(toVote(settings(3), [0]), { type: 'open' });
    expect(reduce(st, { type: 'vote', target: 0 })).toBe(st);
  });
  it('voto di gruppo: serve il numero giusto di accusati', () => {
    const st = toVote(settings(4, { vote: 'gruppo', discussionSec: 0 }), [3]);
    expect(st.phase).toBe('groupVote');
    expect(reduce(st, { type: 'groupVote', targets: [1, 2] })).toBe(st);
    expect(reduce(st, { type: 'groupVote', targets: [3] }).outcome!.points).toEqual([1, 1, 1, 0]);
  });
  it('i punti si sommano tra i giri', () => {
    let st = castVotes(toVote(settings(3), [0]), [1, 0, 0]);
    expect(st.scores).toEqual([0, 2, 2]);
    st = reduce(st, { type: 'newRound', round: makeRound(st.settings, pair, seeded(5)) });
    expect(st).toMatchObject({ phase: 'pass', turn: 0, roundNo: 2, outcome: null, scores: [0, 2, 2] });
  });
});

it('ognuno legge la domanda giusta', () => {
  const r = { ...makeRound(settings(3), pair, seeded(2)), impostors: [1] };
  expect(questionFor(r, 1)).toBe(r.impostorQuestion);
  expect(questionFor(r, 0)).toBe(r.citizenQuestion);
});

it('riaprendo la partita non si vede la domanda di un altro', () => {
  const st = reduce(start(settings(3), makeRound(settings(3), pair, seeded(1))), { type: 'open' });
  expect(st.phase).toBe('answer');
  expect(safeToResume(st).phase).toBe('pass');
});

it('validazione', () => {
  expect(validate(settings(3), pairs)).toBeNull();
  expect(validate(settings(2), pairs)).toMatch(/almeno 3/);
  expect(validate({ ...settings(3), players: ['Ada', 'Pia ', '', 'Leo'] }, pairs)).toBeNull();
  expect(seated({ ...settings(7), players: ['Ada', 'Pia ', '', 'Leo'], impostors: 2 })).toMatchObject({ players: ['Ada', 'Pia', 'Leo'], impostors: 1 });
  expect(validate({ ...settings(3), players: ['Ada', 'ada ', 'Leo'] }, pairs)).toMatch(/stesso nome/);
  expect(validate(settings(3, { categories: ['nostre'] }), pairs)).toMatch(/Non ci sono domande/);
});

import { describe, expect, it } from 'vitest';
import games from '../data/gamedle.json';
import { addResult, dayStreak, EMPTY } from '../core/storage/stats';
import { shouldIgnore } from '../core/ui/doubleTap';
import * as asta from './asta/logic';
import * as bomba from './bomba/logic';
import * as buco from './buco/logic';
import * as falso from './falso/logic';
import { clues, scoreFor, statusOf, type Game } from './gamedle/logic';
import * as quanti from './quanti/logic';
import * as sintonia from './sintonia/logic';
import * as tribunale from './tribunale/logic';

const P = ['Ada', 'Leo', 'Pia'];

it('Quanti di Noi: punti giusti e nessuna traccia di chi ha detto sì', () => {
  let s = quanti.start(P, 'Q');
  for (const [yes, guess] of [[false, 2], [true, 1], [true, 0]] as const) s = quanti.reduce(quanti.reduce(s, { type: 'open' }), { type: 'answer', yes, guess });
  expect(s.yes).toEqual([true, true, false]);
  s = quanti.reduce(s, { type: 'reveal' });
  expect(s.points).toEqual([3, 1, 0]);
  s = quanti.reduce(s, { type: 'next', question: 'R' });
  expect(s).toMatchObject({ phase: 'pass', roundNo: 2, scores: [3, 1, 0], yes: [] });
});

it('Bomba: si perde una vita a botta, vince l\'ultimo', () => {
  let s = bomba.start(['Ada', 'Leo'], 'c');
  for (let i = 0; i < 3; i++) {
    s = bomba.reduce(s, { type: 'light', seconds: 20 });
    expect(bomba.safe(s).phase).toBe('ready');
    s = bomba.reduce(bomba.reduce(s, { type: 'explode' }), { type: 'blame', player: 0, category: 'd' });
  }
  expect(s.phase).toBe('over');
  expect(bomba.alive(s)).toEqual([1]);
  for (const r of [0, 0.5, 0.999]) { expect(bomba.fuse(() => r)).toBeGreaterThanOrEqual(15); expect(bomba.fuse(() => r)).toBeLessThanOrEqual(55); }
});

it('Asta: chi mantiene incassa, chi fallisce paga, i doppioni non contano', () => {
  const go = (x: asta.State) => asta.reduce(x, { type: 'go' });
  let s = asta.reduce(asta.start(P, 'p', true), { type: 'bid', player: 1, count: 2 });
  expect(s.phase).toBe('handoff');
  s = go(s);
  s = asta.reduce(asta.reduce(s, { type: 'found', id: 'a' }), { type: 'found', id: 'a' });
  expect(s.phase).toBe('prove');
  s = asta.reduce(s, { type: 'found', id: 'b' });
  expect(s).toMatchObject({ phase: 'result', scores: [0, 2, 0] });
  s = asta.reduce(go(asta.reduce(asta.reduce(s, { type: 'next', promptId: 'q' }), { type: 'bid', player: 1, count: 5 })), { type: 'stop' });
  expect(s.scores).toEqual([0, -3, 0]);
});

it('Falso d\'Autore: 2 a chi trova la vera, 1 per ogni fregato, niente copie', () => {
  let s = falso.start(P, ['Epa', 'La pancia'], [1, -1, 0, 2]);
  const write = (text: string) => { s = falso.reduce(falso.reduce(s, { type: 'open' }), { type: 'write', text }); };
  s = falso.reduce(s, { type: 'open' });
  expect(falso.writeError(s, 'la  PANCIA.')).toMatch(/vera/);
  s = falso.reduce(s, { type: 'write', text: 'un tipo di barca. ' });
  expect(s.fakes[0]).toBe('Un tipo di barca');
  expect(falso.writeError(s, 'Un tipo di barca')).toMatch(/già scritta/);
  write('Una lettera greca');
  write('Un fiore di campo');
  expect(s.phase).toBe('votePass');
  const own = falso.reduce(s, { type: 'open' });
  expect(falso.reduce(own, { type: 'vote', option: 0 })).toBe(own);
  for (const option of [-1, 0, 0]) s = falso.reduce(falso.reduce(s, { type: 'open' }), { type: 'vote', option });
  expect(s).toMatchObject({ phase: 'table', points: [] });
  s = falso.reduce(s, { type: 'reveal' });
  expect(s.points).toEqual([4, 0, 0]);
});

it('Sintonia: punti a fasce e fine dopo il giro completo', () => {
  expect([50, 54, 60, 67, 68].map((g) => sintonia.pointsFor(g, 50))).toEqual([4, 4, 3, 2, 0]);
  let s = sintonia.start(P, ['a', 'b'], 40);
  for (let i = 0; i < sintonia.roundsFor(3); i++) {
    expect(sintonia.guideOf(s)).toBe(i % 3);
    s = sintonia.reduce(sintonia.reduce(sintonia.reduce(s, { type: 'open' }), { type: 'hide' }), { type: 'guess', value: 40 });
    s = sintonia.reduce(s, { type: 'next', scale: ['c', 'd'], target: 40 });
  }
  expect(s).toMatchObject({ phase: 'over', total: 24 });
  for (const r of [0, 0.999]) { const t = sintonia.makeTarget(() => r); expect(t).toBeGreaterThanOrEqual(8); expect(t).toBeLessThanOrEqual(92); }
});

it('Tribunale: a turno tutti imputati, mai accusa e imputato insieme', () => {
  for (let r = 1; r < 9; r++) { const [a, p] = tribunale.makeRoles(3, r, Math.random); expect(a).toBe((r - 1) % 3); expect(p).not.toBe(a); }
  const jury = Array(5).fill(0).reduce<tribunale.State>((s) => tribunale.reduce(s, { type: 'next' }), tribunale.start(P, { charge: 'x', word: 'y' }, [0, 2], true));
  expect(jury.phase).toBe('jury');
  expect(tribunale.reduce(jury, { type: 'verdict', guilty: true, usedWord: true }).points).toEqual([1, 0, 2]);
  expect(tribunale.reduce(jury, { type: 'verdict', guilty: false, usedWord: false }).points).toEqual([2, 0, 0]);
});

describe('Gamedle', () => {
  const g = (id: string) => (games as Game[]).find((x) => x.id === id)!;
  it('almeno 50 giochi, id unici', () => { expect(games.length).toBeGreaterThanOrEqual(50); expect(new Set(games.map((x) => x.id)).size).toBe(games.length); });
  it('le frecce puntano verso la soluzione', () => {
    const c = clues(g('dark-souls'), g('elden-ring'));
    expect(c.map((x) => x.heat)).toEqual(['no', 'partial', 'yes', 'yes', 'no']);
    expect(c[0]!.arrow).toBe('↑');
    expect(clues(g('elden-ring'), g('elden-ring')).every((x) => x.heat === 'yes' && !x.arrow)).toBe(true);
  });
  it('gli indizi non contengono il titolo', () => {
    for (const x of games as Game[]) for (const h of x.hints) expect(h.toLowerCase(), x.name).not.toBe(x.name.toLowerCase());
  });
  it('vittoria, sconfitta e punti', () => {
    expect(statusOf(['a', 'elden-ring'], g('elden-ring'), 'emoji')).toBe('won');
    expect(statusOf(['a', 'b', 'c', 'd'], g('elden-ring'), 'emoji')).toBe('lost');
    expect([scoreFor(1, 'classic'), scoreFor(8, 'classic')]).toEqual([100, 13]);
  });
});

it('statistiche: record, serie di vittorie e giorni di fila', () => {
  const at = (d: number) => new Date(2026, 2, d, 23, 30).getTime();
  const r = (d: number, score: number, won?: boolean) => ({ gameId: 'g', mode: 'm', score, endedAt: at(d), won });
  const s = [r(27, 10, true), r(28, 30, true), r(29, 5, false), r(29, 20, true)].reduce(addResult, EMPTY);
  expect(s.modes['g/m']).toEqual({ plays: 4, best: 30, total: 65, streak: 1, bestStreak: 2, wins: 3 });
  // Il 29 marzo 2026 cambia l'ora: la serie non deve rompersi.
  expect(dayStreak(s.days, at(29))).toEqual({ current: 3, best: 3 });
  expect(dayStreak(s.days, at(30)).current).toBe(3);
  expect(dayStreak(s.days, at(31)).current).toBe(0);
});

it('i mazzi non hanno doppioni e bastano per molte serate', async () => {
  const size = { quanti: 120, bomba: 120, sintonia: 90, falso: 110, tribunale: 90, 'tribunale-parole': 85, 'tribunale-stili': 25, 'bomba-imprevisti': 20, buco: 70, 'buco-nero': 70, 'buco-banco': 95 };
  for (const [name, min] of Object.entries(size)) {
    const deck = ((await import(`../data/party/${name}.json`)) as { default: unknown[] }).default.map((x) => String(x).toLowerCase());
    expect(deck.length, name).toBeGreaterThanOrEqual(min);
    expect(new Set(deck).size, name).toBe(deck.length);
  }
});
it('Falso d\'Autore: la definizione non nomina la lingua, sennò si riconosce subito', async () => {
  const deck = (await import('../data/party/falso.json')).default as string[][];
  for (const [w, d] of deck) expect(d, w).not.toMatch(/^(In |A )[A-Z]|giapponese|tedesco|svedese|spagnolo|veneto/i);
});

describe('Buco nero', () => {
  const zero = () => 0;
  const write = (s: buco.State, texts: string[]) => texts.reduce((x, text) => buco.reduce(buco.reduce(x, { type: 'open' }), { type: 'answer', text, rng: zero }), buco.reduce(s, { type: 'open' }));
  const judge = (s: buco.State, text: string) => {
    let x = buco.reduce(s, { type: 'open' });
    for (let i = 0; i < s.entries.length; i++) x = buco.reduce(x, { type: 'nextRead' });
    return buco.reduce(x, { type: 'pick', entry: x.entries.findIndex((e) => e.text === text) });
  };
  it('il giudice non scrive, gira a ogni frase e il punto va a chi ha vinto', () => {
    let s = write(buco.start(P, 'Ho visto ___.', 2), ['il gatto.', 'la zia']);
    expect(s.phase).toBe('judgePass');
    expect(s.entries.flatMap((e) => e.who).sort()).toEqual([1, 2]);
    s = judge(s, 'il gatto');
    expect(s).toMatchObject({ phase: 'result', scores: [0, 1, 0] });
    expect(buco.fill(s.card, s.wins[0]!.text)).toBe('Ho visto il gatto.');
    s = buco.reduce(s, { type: 'next', card: 'Ecco ___.' });
    expect(s).toMatchObject({ judge: 1, phase: 'card', scores: [0, 1, 0], answers: [], entries: [] });
    expect(buco.writersOf(s)).toEqual([2, 0]);
  });
  it('risposte uguali: una sola carta e un punto a tutti e due', () => {
    const s = judge(write(buco.start(P, 'x ___', 5), ['La zia', 'la zia!']), 'La zia');
    expect(s.entries).toHaveLength(1);
    expect(s.points).toEqual([0, 1, 1]);
  });
  it('se vince il telefono nessuno prende punti, ma chi scrive la stessa cosa si tiene il merito', () => {
    expect(judge(write(buco.start(P, 'x ___', 5, 'il ficus'), ['a', 'b']), 'il ficus').points).toEqual([0, 0, 0]);
    expect(judge(write(buco.start(P, 'x ___', 5, 'il ficus'), ['Il ficus', 'b']), 'Il ficus').points).toEqual([0, 1, 0]);
  });
  it('al traguardo si vince, e chi vuole va avanti senza limite', () => {
    const s = judge(write(buco.start(P, 'x ___', 1), ['a', 'b']), 'b');
    expect(buco.isOver(s)).toBe(true);
    expect(buco.reduce(s, { type: 'next', card: 'y ___' }).goal).toBe(0);
  });
  it('riaprendo non si vedono risposte segrete', () => {
    const s = buco.reduce(buco.reduce(buco.start(P, 'x ___', 5), { type: 'open' }), { type: 'open' });
    expect(s.phase).toBe('write');
    expect(buco.safe(s).phase).toBe('pass');
    const j = buco.reduce(write(buco.start(P, 'x ___', 5), ['a', 'b']), { type: 'open' });
    expect(j.phase).toBe('read');
    expect(buco.safe(j)).toMatchObject({ phase: 'judgePass', reading: 0 });
  });
  it('ogni frase ha un buco solo e l\'articolo resta da scrivere', async () => {
    for (const name of ['buco', 'buco-nero']) {
      for (const card of (await import(`../data/party/${name}.json`)).default as string[]) {
        expect(card.match(/_+/g), card).toEqual(['___']);
        expect(card, card).not.toMatch(/(^|\s)(il|lo|la|i|gli|le|un|uno|una|del|dello|della|dei|al|allo|alla|dal|dalla|nel|nella|sul|sulla|col|di|da|a|in|su) ___/i);
      }
    }
    expect(buco.withBlank('Odio')).toBe('Odio ___.');
  });
});

describe('telefono che gira', () => {
  it('Asta: si rilancia a turno, chi lascia è fuori, vince l\'ultimo rimasto', () => {
    let s = asta.start(P, 'p');
    const raise = (count: number) => { s = asta.reduce(s, { type: 'raise', count, max: 10 }); };
    const leave = () => { s = asta.reduce(s, { type: 'leave' }); };
    raise(3); expect(s.turn).toBe(1);
    const low = asta.reduce(s, { type: 'raise', count: 3, max: 10 }); expect(low).toBe(s);
    raise(4); leave(); expect(s.turn).toBe(0);
    leave();
    expect(s).toMatchObject({ phase: 'handoff', bidder: 1, bid: 4 });
    // Il massimo chiude subito; il turno iniziale gira a ogni lotto.
    s = asta.reduce(asta.reduce(asta.reduce(s, { type: 'go' }), { type: 'stop' }), { type: 'next', promptId: 'q' });
    expect(s).toMatchObject({ phase: 'turn', turn: 1, out: [], bidder: -1, bid: 0 });
    raise(10); expect(s).toMatchObject({ phase: 'handoff', bidder: 1 });
  });
  it('Asta: se lasciano tutti, l\'ultimo deve provarci', () => {
    let s = asta.start(P, 'p');
    s = asta.reduce(asta.reduce(s, { type: 'leave' }), { type: 'leave' });
    expect(asta.mustBid(s)).toBe(true);
    expect(asta.reduce(s, { type: 'leave' })).toBe(s);
    expect(asta.reduce(s, { type: 'raise', count: 1, max: 10 })).toMatchObject({ phase: 'handoff', bidder: 2, bid: 1 });
  });
  it('Asta e Tribunale: riaprendo a tempo iniziato si torna al passaggio, anche con salvataggi vecchi', () => {
    const { voice: _v, turn: _t, out: _o, ...old } = asta.reduce(asta.reduce(asta.start(P, 'p', true), { type: 'bid', player: 1, count: 2 }), { type: 'go' });
    expect(asta.safe(old as asta.State)).toMatchObject({ phase: 'handoff', voice: true, out: [] });
    const { hands: _h, ballots: _b, turn: _u, ...trial } = { ...tribunale.start(P, { charge: 'x', word: 'y' }, [0, 2]), phase: 'defence' as const };
    expect(tribunale.safe(trial as tribunale.State)).toMatchObject({ phase: 'defencePass', hands: true, ballots: [] });
  });
  it('Tribunale: votano solo i giurati, parità innocente, risultato solo dopo il passaggio al centro', () => {
    let s = tribunale.start(['A', 'B', 'C', 'D'], { charge: 'x', word: 'y' }, [0, 2]);
    expect(tribunale.jurorsOf(s)).toEqual([1, 3]);
    for (let i = 0; i < 5; i++) s = tribunale.reduce(s, { type: 'next' });
    for (const ballot of [{ guilty: true, usedWord: true }, { guilty: false, usedWord: false }]) {
      expect(s.phase).toBe('votePass');
      s = tribunale.reduce(tribunale.reduce(s, { type: 'next' }), { type: 'ballot', ballot });
    }
    expect(s).toMatchObject({ phase: 'table', points: [] });
    expect(tribunale.reduce(s, { type: 'next' })).toMatchObject({ phase: 'result', guilty: false, usedWord: true, points: [3, 0, 0, 0] });
  });
  it('il doppio tocco si scarta solo se la schermata è cambiata', () => {
    expect(shouldIgnore(null, 0)).toBe(false);
    expect(shouldIgnore({ at: 100, distance: 5, gone: true }, 250)).toBe(true);
    expect(shouldIgnore({ at: 100, distance: 5, gone: false }, 250)).toBe(false);
    expect(shouldIgnore({ at: 100, distance: 5, gone: true }, 600)).toBe(false);
    expect(shouldIgnore({ at: 100, distance: 90, gone: true }, 250)).toBe(false);
  });
});

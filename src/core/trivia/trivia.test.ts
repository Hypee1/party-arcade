import { describe, expect, it } from 'vitest';
import rawEntities from '../../data/entities.json';
import rawEstimates from '../../data/estimates.json';
import rawPrompts from '../../data/prompts.json';
import { canFly, climb, makeFlight, makeTarget, parseNumber, pointsFor, quickEstimates, timeLoss, valueOf, withUnit, type Estimate, type Round } from '../../games/jetish/logic';
import { createMatcher } from '../matcher/match';
import { choosePrompts, matches } from '../questions/local';
import { PACKS, type Entity, type EntityKind, type Prompt, type ResolvedPrompt } from '../questions/types';
import { bestAnswers, hopPoints, tierOf, TIERS } from './scoring';

const entities = rawEntities as unknown as Record<EntityKind, Entity[]>;
const prompts = (rawPrompts as Prompt[]).map((p): ResolvedPrompt => ({ ...p, answers: entities[p.kind].filter((e) => matches(e, p.where)) }));
const get = (id: string) => prompts.find((p) => p.id === id)!;
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const packs = PACKS.map((p) => p.id);

describe('dati', () => {
  it('ogni domanda ha abbastanza risposte e ce ne sono almeno 30 per ogni gioco', () => {
    for (const p of prompts) expect(p.answers.length, p.id).toBeGreaterThanOrEqual(8);
    expect(prompts.length).toBeGreaterThanOrEqual(30);
    expect(prompts.filter((p) => p.years).length).toBeGreaterThanOrEqual(30);
    expect(prompts.filter(canFly).length).toBeGreaterThanOrEqual(30);
  });
  it('ogni risposta valida, scritta per intero, viene riconosciuta come valida', () => {
    const matchers = Object.fromEntries(Object.entries(entities).map(([k, v]) => [k, createMatcher(v)]));
    const bad: string[] = [];
    for (const p of prompts) {
      const valid = new Set(p.answers.map((e) => e.id));
      for (const e of p.answers) for (const n of [e.name, ...e.aliases]) {
        const m = matchers[p.kind]!.match(n, valid);
        if (m.status !== 'exact') bad.push(`${p.id}: ${n} -> ${m.status}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('rarità', () => {
  it('il Kazakistan è raro nel mondo ma la Francia no', () => {
    expect(TIERS[tierOf(get('stati'), 'country:fra')].points).toBe(10);
    expect(TIERS[tierOf(get('stati'), 'country:tuv')].points).toBe(100);
    expect(tierOf(get('stati'), 'country:vat')).toBe('clever');
  });
  it('in ogni domanda ci sono risposte da poco e risposte da tanto', () => {
    for (const p of prompts) {
      const pts = p.answers.map((e) => TIERS[tierOf(p, e.id)].points);
      expect(Math.min(...pts), p.id).toBeLessThanOrEqual(15);
      expect(Math.max(...pts), p.id).toBeGreaterThanOrEqual(85);
    }
  });
  it('Wonderhop: gli estremi valgono 100 nella loro modalità e 10 nell\'opposta', () => {
    const p = get('pixar');
    expect(hopPoints(p, 'movie:toy-story', 'past')).toBe(100);
    expect(hopPoints(p, 'movie:toy-story', 'future')).toBe(10);
    for (const q of prompts) for (const m of ['sky', 'abyss', ...(q.years ? ['past', 'future'] : [])] as const) {
      const best = bestAnswers(q, (id) => hopPoints(q, id, m as 'sky'), 1)[0]!;
      expect(hopPoints(q, best.id, m as 'sky'), `${q.id} ${m}`).toBe(100);
    }
  });
});

describe('scelta delle domande', () => {
  it('niente doppioni, pacchetti alternati, quelle viste per ultime', () => {
    const first = choosePrompts(prompts, { packs, count: 7, recentIds: [] }, seeded(4));
    expect(new Set(first.map((p) => p.id)).size).toBe(7);
    expect(new Set(first.map((p) => p.pack)).size).toBe(6);
    let recent: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < 14; i++) {
      const run = choosePrompts(prompts, { packs, count: 7, recentIds: recent }, seeded(i));
      run.forEach((p) => { expect(seen.has(p.id)).toBe(false); seen.add(p.id); });
      recent = [...run.map((p) => p.id), ...recent];
    }
  });
  it('Past e Future ricevono solo domande con una data', () => {
    expect(choosePrompts(prompts, { packs: ['geografia'], count: 7, recentIds: [], fits: (p) => !!p.years }, seeded(1)).every((p) => p.years)).toBe(true);
  });
});

describe('Jetish', () => {
  it.each([['42.195', 42195], ['15 mln', 15e6], ['1,5 milioni', 1.5e6], ['7,5', 7.5], ['2 miliardi', 2e9], ['300 mila', 3e5], ['1.000.000', 1e6], ['3.5', 3.5], ['ciao', null], ['', null], ['-4', null]])('legge %s', (raw, n) => expect(parseNumber(raw)).toBe(n));

  it('ogni target ha una risposta da 125 punti e il testo non contiene numeri rotti', () => {
    const rng = seeded(11);
    for (const p of prompts.filter(canFly)) for (let i = 0; i < 12; i++) {
      const r = makeTarget(p, rng) as Extract<Round, { type: 'target' }>;
      expect(Math.max(...p.answers.map((e) => pointsFor(r, valueOf(e, r.field)))), r.text).toBe(125);
      expect(r.text).not.toMatch(/NaN|undefined|\{t\}/);
    }
  });
  it('stime dirette: esatto 125, vicino tanto, sballato zero', () => {
    const { rounds } = makeFlight([get('stati')], [(rawEstimates as Estimate[])[0]!], seeded(1));
    const r = rounds[1]!;
    expect(pointsFor(r, 330)).toBe(125);
    expect(pointsFor(r, 300)).toBeGreaterThan(100);
    expect(pointsFor(r, 5000)).toBe(0);
    expect(pointsFor(r, 0)).toBe(0);
  });
  it('volo perfetto: 10.000 metri. Esitare costa 4 metri al secondo dopo 3', () => {
    let alt = 0;
    for (let i = 0; i < 7; i++) alt = climb(alt, 125, i === 3, 2.9).altitude;
    expect(alt).toBe(10000);
    expect([timeLoss(3.9), timeLoss(4), timeLoss(30), timeLoss(99)]).toEqual([0, 4, 108, 108]);
    expect(climb(0, 0, false, 30)).toEqual({ altitude: 0, gained: 0, lost: 0 });
  });
  it('un volo ha 7 round, 2 stime dirette, mai la prima', () => {
    for (let s = 0; s < 30; s++) {
      const f = makeFlight(prompts.filter(canFly).slice(0, 5), (rawEstimates as Estimate[]).slice(0, 2), seeded(s));
      expect(f.rounds).toHaveLength(7);
      expect(f.rounds.filter((r) => r.type === 'direct')).toHaveLength(2);
      expect(f.rounds[0]!.type).toBe('target');
      expect(f.golden).toBeLessThan(7);
    }
  });
  it('scrive i numeri in italiano', () => {
    expect(withUnit(20843754, 'abitanti')).toBe('20,8 milioni di abitanti');
    expect(withUnit(4806, 'metri')).toBe('4.806 metri');
    expect(withUnit(-27, 'anno')).toBe('27 a.C.');
  });
});

describe('rigiocabilità', () => {
  const runs = (count: number, perRun: number, fits?: (p: Prompt) => boolean) => {
    let recent: string[] = [];
    let firstRepeat = 0;
    const packsPerRun: number[] = [];
    for (let i = 1; i <= count; i++) {
      const run = choosePrompts(prompts, { packs, count: perRun, recentIds: recent, fits }, seeded(i * 77));
      if (!firstRepeat && run.some((p) => recent.includes(p.id))) firstRepeat = i;
      packsPerRun.push(new Set(run.map((p) => p.pack)).size);
      recent = [...run.map((p) => p.id), ...recent.filter((x) => !run.some((p) => p.id === x))].slice(0, 1000);
    }
    return { firstRepeat, packsPerRun };
  };
  it('almeno 30 partite di trivia prima di rivedere una domanda, e mai una partita monotona', () => {
    const { firstRepeat, packsPerRun } = runs(80, 7);
    expect(firstRepeat).toBeGreaterThan(30);
    expect(Math.min(...packsPerRun)).toBeGreaterThanOrEqual(3);
    expect(runs(20, 7, (p) => !!p.years).firstRepeat || 99).toBeGreaterThan(15);
    expect(runs(20, 5, canFly).firstRepeat || 99).toBeGreaterThan(15);
  });
  it('Jetish ha centinaia di stime oltre a quelle scritte a mano, senza doppioni', () => {
    const list = quickEstimates(Object.values(entities).flat());
    expect(list.length).toBeGreaterThan(250);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    for (const e of list) expect(Number.isFinite(e.value) && e.value > 0, e.text).toBe(true);
  });
  it('Jetish non chiede mai un numero già limitato dalla domanda', () => {
    for (const p of prompts.filter(canFly)) for (let i = 0; i < 6; i++) {
      const r = makeTarget(p, seeded(i)) as Extract<Round, { type: 'target' }>;
      expect(p.where.min?.[r.field] ?? p.where.max?.[r.field], r.text).toBeUndefined();
    }
  });
});

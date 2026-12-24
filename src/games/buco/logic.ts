import { normalize } from '../../core/matcher/normalize';
import { shuffle, type Rng } from '../../core/random';

/** Chi firma la risposta del telefono: non è un giocatore e non prende punti. */
export const BANK = -1;
export interface Entry { text: string; /** Più di uno se hanno scritto la stessa cosa. */ who: number[] }
export interface Win { card: string; text: string; who: number[] }
export interface State {
  players: string[]; scores: number[]; roundNo: number; card: string; judge: number;
  /** Punti per vincere, 0 se si va avanti finché si ha voglia. */
  goal: number;
  /** Quello che ci mette il telefono, se il gruppo lo vuole in gara. */
  bank?: string;
  phase: 'card' | 'pass' | 'write' | 'judgePass' | 'read' | 'pick' | 'result';
  turn: number; answers: string[]; entries: Entry[]; reading: number; chosen: number; points: number[]; wins: Win[];
}
export type Action =
  | { type: 'open' } | { type: 'answer'; text: string; rng: Rng } | { type: 'nextRead' } | { type: 'pick'; entry: number }
  | { type: 'next'; card: string; bank?: string };

export const start = (players: string[], card: string, goal: number, bank?: string): State =>
  ({ players, scores: players.map(() => 0), roundNo: 1, card, judge: 0, goal, bank, phase: 'card', turn: 0, answers: [], entries: [], reading: 0, chosen: -1, points: [], wins: [] });

/** Scrivono tutti tranne il giudice, partendo da chi gli sta accanto. */
export const writersOf = (s: Pick<State, 'players' | 'judge'>): number[] =>
  s.players.slice(1).map((_, k) => (s.judge + 1 + k) % s.players.length);

/** Il punto finale lo mette già la frase. */
export const tidy = (text: string): string => text.trim().replace(/\s+/g, ' ').replace(/[.,;]+$/, '').trim();
const BLANK = /_{2,}/;
/** Una frase scritta dal gruppo senza spazio vuoto lo riceve in fondo. */
export const withBlank = (card: string): string => (BLANK.test(card) ? card : `${card.trim().replace(/[.:]+$/, '')} ___.`);
export function split(card: string): [string, string] {
  const full = withBlank(card);
  const at = BLANK.exec(full)!;
  return [full.slice(0, at.index), full.slice(at.index + at[0].length)];
}
export const fill = (card: string, text: string): string => split(card).join(text);

/** Mescolate, così l'ordine non dice chi ha scritto cosa. Due risposte uguali diventano una. */
export function mix(s: State, answers: readonly string[], rng: Rng): Entry[] {
  const found = new Map<string, Entry>();
  const add = (text: string, who: number) => {
    const key = normalize(text) || text;
    const e = found.get(key);
    if (e) e.who.push(who); else found.set(key, { text, who: [who] });
  };
  writersOf(s).forEach((w, i) => add(answers[i]!, w));
  // Se qualcuno ha scritto proprio la stessa cosa del telefono, il merito è suo.
  if (s.bank && !found.has(normalize(s.bank))) add(s.bank, BANK);
  return shuffle([...found.values()], rng);
}
export const leaders = (s: State): number[] => { const top = Math.max(...s.scores); return s.players.flatMap((_, i) => (s.scores[i] === top ? [i] : [])); };
export const isOver = (s: State): boolean => s.goal > 0 && s.phase === 'result' && Math.max(...s.scores) >= s.goal;

export function reduce(s: State, a: Action): State {
  if (a.type === 'open') {
    const next: Partial<Record<State['phase'], State['phase']>> = { card: 'pass', pass: 'write', judgePass: 'read' };
    return next[s.phase] ? { ...s, phase: next[s.phase]! } : s;
  }
  if (a.type === 'answer' && s.phase === 'write') {
    const text = tidy(a.text);
    if (!text) return s;
    const answers = [...s.answers, text];
    return answers.length === s.players.length - 1
      ? { ...s, answers, entries: mix(s, answers, a.rng), phase: 'judgePass', reading: 0 }
      : { ...s, answers, phase: 'pass', turn: s.turn + 1 };
  }
  if (a.type === 'nextRead' && s.phase === 'read') return s.reading + 1 < s.entries.length ? { ...s, reading: s.reading + 1 } : { ...s, phase: 'pick' };
  if (a.type === 'pick' && s.phase === 'pick') {
    const e = s.entries[a.entry];
    if (!e) return s;
    const points = s.players.map((_, i) => (e.who.includes(i) ? 1 : 0));
    return { ...s, phase: 'result', chosen: a.entry, points, scores: s.scores.map((v, i) => v + points[i]!), wins: [...s.wins, { card: s.card, text: e.text, who: e.who }] };
  }
  if (a.type === 'next' && s.phase === 'result') {
    return { ...start(s.players, a.card, isOver(s) ? 0 : s.goal, a.bank), scores: s.scores, roundNo: s.roundNo + 1, judge: (s.judge + 1) % s.players.length, wins: s.wins };
  }
  return s;
}
/** Riaprendo l'app non si finisce mai davanti a una risposta segreta. */
export const safe = (s: State): State =>
  s.phase === 'write' ? { ...s, phase: 'pass' } : s.phase === 'read' || s.phase === 'pick' ? { ...s, phase: 'judgePass', reading: 0 } : s;

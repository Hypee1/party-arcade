export interface State {
  players: string[]; scores: number[]; roundNo: number; question: string;
  phase: 'pass' | 'answer' | 'table' | 'result'; turn: number;
  yes: boolean[]; guesses: number[]; points: number[];
}
export type Action = { type: 'open' } | { type: 'answer'; yes: boolean; guess: number } | { type: 'reveal' } | { type: 'next'; question: string };

export const start = (players: string[], question: string): State =>
  ({ players, scores: players.map(() => 0), roundNo: 1, question, phase: 'pass', turn: 0, yes: [], guesses: [], points: [] });

/** Numero esatto 3 punti, sbagliato di uno 1 punto. */
export const pointsFor = (guess: number, actual: number): number => (guess === actual ? 3 : Math.abs(guess - actual) === 1 ? 1 : 0);
export const count = (s: State): number => s.yes.filter(Boolean).length;

export function reduce(s: State, a: Action): State {
  if (a.type === 'open' && s.phase === 'pass') return { ...s, phase: 'answer' };
  if (a.type === 'answer' && s.phase === 'answer') {
    if (a.guess < 0 || a.guess > s.players.length) return s;
    // L'ordine delle risposte non serve a nessuno: si tengono rimescolate per non poter risalire a chi ha detto cosa.
    const next = { ...s, yes: [...s.yes, a.yes].sort((x, y) => Number(y) - Number(x)), guesses: [...s.guesses, a.guess] };
    return s.turn === s.players.length - 1 ? { ...next, phase: 'table', turn: 0 } : { ...next, phase: 'pass', turn: s.turn + 1 };
  }
  if (a.type === 'reveal' && s.phase === 'table') {
    const points = s.guesses.map((g) => pointsFor(g, count(s)));
    return { ...s, phase: 'result', points, scores: s.scores.map((v, i) => v + points[i]!) };
  }
  if (a.type === 'next' && s.phase === 'result') return { ...start(s.players, a.question), scores: s.scores, roundNo: s.roundNo + 1 };
  return s;
}
export const safe = (s: State): State => (s.phase === 'answer' ? { ...s, phase: 'pass' } : s);

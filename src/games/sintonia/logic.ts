export type Scale = [left: string, right: string];
export interface State {
  players: string[]; roundNo: number; scale: Scale; target: number;
  phase: 'pass' | 'clue' | 'guess' | 'result' | 'over'; guess: number; total: number; history: number[];
}
export type Action = { type: 'open' } | { type: 'hide' } | { type: 'guess'; value: number } | { type: 'next'; scale: Scale; target: number };

export const start = (players: string[], scale: Scale, target: number): State =>
  ({ players, roundNo: 1, scale, target, phase: 'pass', guess: 50, total: 0, history: [] });
export const guideOf = (s: State): number => (s.roundNo - 1) % s.players.length;
/** Con pochi giocatori ognuno fa la guida due volte. */
export const roundsFor = (players: number): number => (players <= 4 ? players * 2 : players);
/** Mai troppo vicino ai bordi: lo spicchio deve stare tutto sulla scala. */
export const makeTarget = (rng: () => number): number => 8 + Math.round(rng() * 84);
export const BANDS = [{ within: 4, points: 4 }, { within: 10, points: 3 }, { within: 17, points: 2 }] as const;
export const pointsFor = (guess: number, target: number): number => BANDS.find((b) => Math.abs(guess - target) <= b.within)?.points ?? 0;

export function reduce(s: State, a: Action): State {
  if (a.type === 'open' && s.phase === 'pass') return { ...s, phase: 'clue' };
  if (a.type === 'hide' && s.phase === 'clue') return { ...s, phase: 'guess' };
  if (a.type === 'guess' && s.phase === 'guess') {
    const p = pointsFor(a.value, s.target);
    return { ...s, phase: 'result', guess: a.value, total: s.total + p, history: [...s.history, p] };
  }
  if (a.type === 'next' && s.phase === 'result') {
    return s.roundNo >= roundsFor(s.players.length) ? { ...s, phase: 'over' } : { ...s, roundNo: s.roundNo + 1, scale: a.scale, target: a.target, phase: 'pass', guess: 50 };
  }
  return s;
}
export const safe = (s: State): State => (s.phase === 'clue' ? { ...s, phase: 'pass' } : s);
export function verdict(total: number, rounds: number): string {
  const share = total / (rounds * 4);
  return share >= 0.8 ? 'Un cervello solo' : share >= 0.6 ? 'Vi capite al volo' : share >= 0.4 ? 'Si può lavorare' : share >= 0.2 ? 'Parlate lingue diverse' : 'Ma vi conoscete?';
}

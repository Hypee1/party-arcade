import type { Rng } from '../../core/random';

export const LIVES = 3;
export interface State {
  players: string[]; lives: number[]; roundNo: number; category: string; /** Regola in più per questo giro, vuota se non c'è. */ twist?: string;
  phase: 'ready' | 'ticking' | 'boom' | 'over'; seconds: number; last: number | null;
}
export type Action = { type: 'category'; category: string } | { type: 'light'; seconds: number } | { type: 'explode' } | { type: 'blame'; player: number; category: string; twist?: string };

/** Durata nascosta: mai così corta da essere ingiusta, mai prevedibile. */
export const fuse = (rng: Rng): number => 15 + Math.round(rng() * 40);
export const start = (players: string[], category: string): State =>
  ({ players, lives: players.map(() => LIVES), roundNo: 1, category, phase: 'ready', seconds: 0, last: null });
export const alive = (s: State): number[] => s.lives.flatMap((l, i) => (l > 0 ? [i] : []));

export function reduce(s: State, a: Action): State {
  if (a.type === 'category' && s.phase === 'ready') return { ...s, category: a.category };
  if (a.type === 'light' && s.phase === 'ready') return { ...s, phase: 'ticking', seconds: a.seconds };
  if (a.type === 'explode' && s.phase === 'ticking') return { ...s, phase: 'boom' };
  if (a.type === 'blame' && s.phase === 'boom' && (s.lives[a.player] ?? 0) > 0) {
    const next = { ...s, lives: s.lives.map((l, i) => (i === a.player ? l - 1 : l)), last: a.player };
    return alive(next).length === 1 ? { ...next, phase: 'over' } : { ...next, phase: 'ready', category: a.category, twist: a.twist ?? '', roundNo: s.roundNo + 1 };
  }
  return s;
}
/** Una bomba già accesa non si riprende: si riparte dalla miccia. */
export const safe = (s: State): State => (s.phase === 'ticking' ? { ...s, phase: 'ready' } : s);

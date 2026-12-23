import { shuffle, type Rng } from '../../core/random';
import { normalize } from '../../core/matcher/normalize';

export type Entry = [word: string, truth: string];
export interface State {
  players: string[]; scores: number[]; roundNo: number; word: string; truth: string;
  phase: 'pass' | 'write' | 'votePass' | 'vote' | 'table' | 'result'; turn: number;
  fakes: string[]; /** Ordine sullo schermo: indice del giocatore, -1 per la definizione vera. */ order: number[];
  votes: number[]; points: number[];
}
export type Action = { type: 'open' } | { type: 'write'; text: string } | { type: 'vote'; option: number } | { type: 'reveal' } | { type: 'next'; entry: Entry; order: number[] };

export const makeOrder = (players: number, rng: Rng): number[] => shuffle([-1, ...Array.from({ length: players }, (_, i) => i)], rng);
export const start = (players: string[], [word, truth]: Entry, order: number[]): State =>
  ({ players, scores: players.map(() => 0), roundNo: 1, word, truth, phase: 'pass', turn: 0, fakes: [], order, votes: [], points: [] });
export const textOf = (s: State, option: number): string => (option === -1 ? s.truth : s.fakes[option]!);

/** Maiuscola all'inizio e niente punto finale: la forma non deve tradire chi ha scritto. */
export function tidy(raw: string): string {
  const t = raw.trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').slice(0, 110);
  return t && t[0]!.toUpperCase() + t.slice(1);
}
export function writeError(s: State, raw: string): string | null {
  const t = normalize(raw);
  if (t.length < 4) return 'Scrivi una definizione un po\' più lunga.';
  if (t === normalize(s.truth)) return 'È quella vera! Inventane un\'altra.';
  return s.fakes.some((f) => normalize(f) === t) ? 'L\'ha già scritta qualcun altro. Cambiala.' : null;
}

export function reduce(s: State, a: Action): State {
  const last = s.turn === s.players.length - 1;
  if (a.type === 'open') return s.phase === 'pass' ? { ...s, phase: 'write' } : s.phase === 'votePass' ? { ...s, phase: 'vote' } : s;
  if (a.type === 'write' && s.phase === 'write' && !writeError(s, a.text)) {
    const next = { ...s, fakes: [...s.fakes, tidy(a.text)] };
    return last ? { ...next, phase: 'votePass', turn: 0 } : { ...next, phase: 'pass', turn: s.turn + 1 };
  }
  if (a.type === 'vote' && s.phase === 'vote' && a.option !== s.turn && s.order.includes(a.option)) {
    const votes = [...s.votes, a.option];
    if (!last) return { ...s, votes, phase: 'votePass', turn: s.turn + 1 };
    // L'ultimo che vota non deve vedere i risultati prima degli altri.
    return { ...s, votes, phase: 'table' };
  }
  if (a.type === 'reveal' && s.phase === 'table') {
    // 2 punti a chi trova quella vera, 1 per ogni persona ingannata.
    const points = s.players.map((_, i) => (s.votes[i] === -1 ? 2 : 0) + s.votes.filter((v) => v === i).length);
    return { ...s, phase: 'result', points, scores: s.scores.map((v, i) => v + points[i]!) };
  }
  if (a.type === 'next' && s.phase === 'result') return { ...start(s.players, a.entry, a.order), scores: s.scores, roundNo: s.roundNo + 1 };
  return s;
}
export const safe = (s: State): State => (s.phase === 'write' ? { ...s, phase: 'pass' } : s.phase === 'vote' ? { ...s, phase: 'votePass' } : s);

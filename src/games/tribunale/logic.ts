import { shuffle, type Rng } from '../../core/random';

/** L'obbligo dell'imputato è una parola da infilare oppure un modo di parlare. */
export interface Case { charge: string; word?: string; style?: string }
export interface Ballot { guilty: boolean; usedWord: boolean }
export interface State {
  players: string[]; scores: number[]; roundNo: number; charge: string; word?: string; style?: string; accused: number; prosecutor: number;
  /** jury è il voto per alzata di mano; votePass, vote e table servono al voto segreto col telefono che gira. */
  phase: 'charge' | 'prosecutionPass' | 'prosecution' | 'defencePass' | 'defence' | 'jury' | 'votePass' | 'vote' | 'table' | 'result';
  hands: boolean; turn: number; ballots: Ballot[]; guilty: boolean; usedWord: boolean; points: number[];
}
export type Action = { type: 'next' } | { type: 'ballot'; ballot: Ballot } | { type: 'verdict'; guilty: boolean; usedWord: boolean } | { type: 'newCase'; c: Case; roles: [number, number] };

/** L'imputato gira a turno, così capita a tutti; l'accusa è a sorte tra gli altri. */
export function makeRoles(players: number, roundNo: number, rng: Rng): [number, number] {
  const accused = (roundNo - 1) % players;
  return [accused, shuffle(Array.from({ length: players }, (_, i) => i).filter((i) => i !== accused), rng)[0]!];
}
export const start = (players: string[], c: Case, [accused, prosecutor]: [number, number], hands = false): State =>
  ({ players, scores: players.map(() => 0), roundNo: 1, ...c, accused, prosecutor, phase: 'charge', hands, turn: 0, ballots: [], guilty: false, usedWord: false, points: [] });
export const jurorsOf = (s: State): number[] => s.players.flatMap((_, i) => (i === s.accused || i === s.prosecutor ? [] : [i]));

/** Parità: innocente. Per l'obbligo basta che se ne sia accorta metà giuria. */
export function tally(ballots: Ballot[]): Ballot {
  const guilty = ballots.filter((b) => b.guilty).length;
  const used = ballots.filter((b) => b.usedWord).length;
  return { guilty: guilty * 2 > ballots.length, usedWord: used > 0 && used * 2 >= ballots.length };
}

function sentence(s: State, { guilty, usedWord }: Ballot): State {
  const points = s.players.map((_, i) => (i === s.accused ? (guilty ? 0 : 2) + (usedWord ? 1 : 0) : i === s.prosecutor && guilty ? 2 : 0));
  return { ...s, phase: 'result', guilty, usedWord, points, scores: s.scores.map((v, i) => v + points[i]!) };
}

export function reduce(s: State, a: Action): State {
  if (a.type === 'next') {
    if (s.phase === 'table') return sentence(s, tally(s.ballots));
    const next: Partial<Record<State['phase'], State['phase']>> = {
      charge: 'prosecutionPass', prosecutionPass: 'prosecution', prosecution: 'defencePass', defencePass: 'defence', defence: s.hands ? 'jury' : 'votePass', votePass: 'vote',
    };
    return next[s.phase] ? { ...s, phase: next[s.phase]! } : s;
  }
  if (a.type === 'ballot' && s.phase === 'vote') {
    const ballots = [...s.ballots, a.ballot];
    return ballots.length === jurorsOf(s).length ? { ...s, ballots, phase: 'table' } : { ...s, ballots, phase: 'votePass', turn: s.turn + 1 };
  }
  if (a.type === 'verdict' && s.phase === 'jury') return sentence(s, a);
  if (a.type === 'newCase' && s.phase === 'result') return { ...start(s.players, a.c, a.roles, s.hands), scores: s.scores, roundNo: s.roundNo + 1 };
  return s;
}
/** Riaprendo si torna al passaggio del telefono: niente voti in vista e il tempo riparte da capo. */
export const safe = (saved: State): State => {
  // Le partite salvate prima della 0.5.0 votavano solo per alzata di mano.
  const s = { ...saved, hands: saved.hands ?? true, turn: saved.turn ?? 0, ballots: saved.ballots ?? [] };
  const back: Partial<Record<State['phase'], State['phase']>> = { prosecution: 'prosecutionPass', defence: 'defencePass', vote: 'votePass' };
  return { ...s, phase: back[s.phase] ?? s.phase };
};

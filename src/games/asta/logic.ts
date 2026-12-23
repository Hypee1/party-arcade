export interface State {
  players: string[]; scores: number[]; roundNo: number; promptId: string;
  /** turn: il telefono gira e ognuno rilancia o lascia. bid: asta a voce, telefono al centro. handoff: va in mano a chi ha vinto. */
  phase: 'turn' | 'bid' | 'handoff' | 'prove' | 'result'; bidder: number; bid: number; found: string[]; points: number[];
  voice: boolean; turn: number; out: number[];
}
export type Action =
  | { type: 'skip'; promptId: string } | { type: 'bid'; player: number; count: number }
  | { type: 'raise'; count: number; max: number } | { type: 'leave' } | { type: 'go' } | { type: 'found'; id: string }
  | { type: 'stop' } | { type: 'next'; promptId: string };

const round = (players: string[], scores: number[], roundNo: number, promptId: string, voice: boolean): State =>
  ({ players, scores, roundNo, promptId, voice, phase: voice ? 'bid' : 'turn', turn: (roundNo - 1) % players.length, out: [], bidder: -1, bid: 0, found: [], points: [] });
export const start = (players: string[], promptId: string, voice = false): State => round(players, players.map(() => 0), 1, promptId, voice);
/** Più ne prometti, più tempo hai, ma sempre meno a testa. */
export const secondsFor = (bid: number): number => 20 + bid * 7;
export const maxBid = (answers: number): number => Math.min(30, answers);
export const inRace = (s: State): number[] => s.players.flatMap((_, i) => (s.out.includes(i) ? [] : [i]));
/** Se hanno lasciato tutti e nessuno ha promesso niente, all'ultimo tocca provarci. */
export const mustBid = (s: State): boolean => s.bidder === -1 && inRace(s).length === 1;

const advance = (s: State): State => {
  const race = inRace(s);
  if (s.bidder !== -1 && race.length === 1) return { ...s, phase: 'handoff' };
  let turn = s.turn;
  do turn = (turn + 1) % s.players.length; while (!race.includes(turn));
  return { ...s, turn };
};

function settle(s: State, won: boolean): State {
  // Chi mantiene la promessa incassa la puntata, chi fallisce la perde.
  const points = s.players.map((_, i) => (i === s.bidder ? (won ? s.bid : -s.bid) : 0));
  return { ...s, phase: 'result', points, scores: s.scores.map((v, i) => v + points[i]!) };
}
export function reduce(s: State, a: Action): State {
  if (a.type === 'skip' && (s.phase === 'bid' || (s.phase === 'turn' && s.bidder === -1))) return round(s.players, s.scores, s.roundNo, a.promptId, s.voice);
  if (a.type === 'bid' && s.phase === 'bid' && s.players[a.player] && a.count > 0) return { ...s, phase: 'handoff', bidder: a.player, bid: a.count };
  if (a.type === 'raise' && s.phase === 'turn' && a.count > s.bid && a.count <= a.max) {
    const next = { ...s, bidder: s.turn, bid: a.count };
    return a.count === a.max ? { ...next, phase: 'handoff' } : advance(next);
  }
  if (a.type === 'leave' && s.phase === 'turn' && !mustBid(s)) return advance({ ...s, out: [...s.out, s.turn] });
  if (a.type === 'go' && s.phase === 'handoff') return { ...s, phase: 'prove', found: [] };
  if (a.type === 'found' && s.phase === 'prove' && !s.found.includes(a.id)) {
    const next = { ...s, found: [...s.found, a.id] };
    return next.found.length >= s.bid ? settle(next, true) : next;
  }
  if (a.type === 'stop' && s.phase === 'prove') return settle(s, false);
  if (a.type === 'next' && s.phase === 'result') return round(s.players, s.scores, s.roundNo + 1, a.promptId, s.voice);
  return s;
}
/** Il tempo non si può congelare: riaprendo si riparte dal passaggio del telefono. */
export const safe = (saved: State): State => {
  // Le partite salvate prima della 0.5.0 non avevano il giro di rilanci.
  const s = { ...saved, voice: saved.voice ?? true, turn: saved.turn ?? 0, out: saved.out ?? [] };
  return s.phase === 'prove' ? { ...s, phase: 'handoff', found: [] } : s;
};

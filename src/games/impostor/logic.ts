/** Regole pure: nessun accesso a schermo, orologio o casualità non passata da fuori. */
import { drawFresh, shuffle, type Rng } from '../../core/random';

export const CATEGORIES = [
  { id: 'soldi', label: 'Soldi' },
  { id: 'abitudini', label: 'Abitudini' },
  { id: 'imbarazzanti', label: 'Imbarazzanti' },
  { id: 'sport', label: 'Sport' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'random', label: 'Random' },
  { id: 'nostre', label: 'Le nostre' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const TEXT_UNIT = 'testo';
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const MIN_FOR_TWO_IMPOSTORS = 6;

/** Le due domande sono intercambiabili: a ogni giro si sorteggia quale va ai cittadini. */
export interface Pair {
  id: string;
  category: CategoryId;
  unit: string;
  a: string;
  b: string;
}

export interface Settings {
  players: string[];
  impostors: 1 | 2;
  categories: CategoryId[];
  discussionSec: number;
  /** Mostra le risposte mescolate e senza nome. */
  anonymous: boolean;
  /** Se true, l'impostore viene avvisato subito. */
  aware: boolean;
  vote: 'segreto' | 'gruppo';
}

export const DEFAULT_SETTINGS: Settings = {
  players: ['', '', '', ''],
  impostors: 1,
  categories: ['soldi', 'abitudini', 'imbarazzanti', 'sport', 'gaming', 'random'],
  discussionSec: 120,
  anonymous: false,
  aware: false,
  vote: 'segreto',
};

export interface Round {
  pairId: string;
  unit: string;
  citizenQuestion: string;
  impostorQuestion: string;
  impostors: number[];
  answers: string[];
  /** Ordine in cui mostrare le risposte quando sono anonime. */
  shuffled: number[];
  /** votes[i] = indice del giocatore accusato da i. */
  votes: number[];
}

export interface Outcome {
  eliminated: number[];
  caught: number[];
  tie: boolean;
  tally: number[];
  points: number[];
}

export type Phase = 'pass' | 'answer' | 'table' | 'reveal' | 'discuss' | 'votePass' | 'vote' | 'groupVote' | 'result';

export interface State {
  settings: Settings;
  phase: Phase;
  turn: number;
  roundNo: number;
  round: Round;
  scores: number[];
  outcome: Outcome | null;
}

export type Action =
  | { type: 'open' }
  | { type: 'answer'; value: string }
  | { type: 'next' }
  | { type: 'vote'; target: number }
  | { type: 'groupVote'; targets: number[] }
  | { type: 'newRound'; round: Round };

/** Chi gioca davvero: le righe vuote non contano, e in pochi l'impostore è uno solo. */
export function seated(s: Settings): Settings {
  const players = s.players.map((n) => n.trim()).filter(Boolean);
  return { ...s, players, impostors: players.length < MIN_FOR_TWO_IMPOSTORS ? 1 : s.impostors };
}

export function validate(s: Settings, pool: readonly Pair[]): string | null {
  const names = seated(s).players;
  if (names.length < MIN_PLAYERS) return `Servono almeno ${MIN_PLAYERS} nomi.`;
  if (new Set(names.map((n) => n.toLowerCase())).size < names.length) return 'Due giocatori hanno lo stesso nome.';
  if (!s.categories.length) return 'Scegli almeno una categoria.';
  if (!pool.some((p) => s.categories.includes(p.category))) return 'Non ci sono domande in queste categorie.';
  return null;
}

export function pickPair(pool: readonly Pair[], categories: readonly CategoryId[], used: readonly string[], rng: Rng) {
  const { item, used: next } = drawFresh(pool.filter((p) => categories.includes(p.category)), (p) => p.id, used, rng);
  return { pair: item, used: next };
}

export function makeRound(settings: Settings, pair: Pair, rng: Rng): Round {
  const seats = settings.players.map((_, i) => i);
  const swap = rng() < 0.5;
  const count = seats.length >= MIN_FOR_TWO_IMPOSTORS ? settings.impostors : 1;
  return {
    pairId: pair.id,
    unit: pair.unit,
    citizenQuestion: swap ? pair.b : pair.a,
    impostorQuestion: swap ? pair.a : pair.b,
    impostors: shuffle(seats, rng).slice(0, count),
    answers: [],
    shuffled: shuffle(seats, rng),
    votes: [],
  };
}

export function start(settings: Settings, round: Round): State {
  return { settings, phase: 'pass', turn: 0, roundNo: 1, round, scores: settings.players.map(() => 0), outcome: null };
}

export const questionFor = (r: Round, player: number): string =>
  r.impostors.includes(player) ? r.impostorQuestion : r.citizenQuestion;

/** Restituisce la risposta pulita, oppure null se non è valida. */
export function parseAnswer(raw: string, unit: string): string | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (unit === TEXT_UNIT) return text.slice(0, 60);
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(text)) return null;
  const n = Number(text.replace(',', '.'));
  if (unit === '/10' && (n < 1 || n > 10)) return null;
  return String(n).replace('.', ',');
}

export function formatAnswer(value: string, unit: string): string {
  if (unit === TEXT_UNIT) return value;
  if (unit === '/10') return `${value}/10`;
  return unit === '€' ? `${value} €` : value;
}

/**
 * Vengono eliminati i più votati, tanti quanti sono gli impostori.
 * Chi è in parità sull'ultimo posto si salva.
 */
export function eliminate(tally: readonly number[], seats: number): { eliminated: number[]; tie: boolean } {
  const ranked = tally.map((v, i) => ({ v, i })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v);
  if (ranked.length <= seats) return { eliminated: ranked.map((x) => x.i), tie: false };
  const cut = ranked[seats - 1]!.v;
  const tie = ranked[seats]!.v === cut;
  return { eliminated: ranked.filter((x, k) => (tie ? x.v > cut : k < seats)).map((x) => x.i), tie };
}

function settle(state: State, eliminated: number[], tie: boolean, tally: number[]): State {
  const { impostors, votes } = state.round;
  const caught = impostors.filter((i) => eliminated.includes(i));
  const points = state.settings.players.map((_, i) => {
    if (impostors.includes(i)) return caught.includes(i) ? 0 : 3;
    const guess = votes[i];
    return caught.length + (guess !== undefined && impostors.includes(guess) ? 1 : 0);
  });
  return {
    ...state,
    phase: 'result',
    outcome: { eliminated, caught, tie, tally, points },
    scores: state.scores.map((s, i) => s + points[i]!),
  };
}

export function reduce(state: State, action: Action): State {
  const { phase, turn, round, settings } = state;
  const lastTurn = turn === settings.players.length - 1;

  switch (action.type) {
    case 'open':
      if (phase === 'pass') return { ...state, phase: 'answer' };
      if (phase === 'votePass') return { ...state, phase: 'vote' };
      return state;

    case 'answer': {
      if (phase !== 'answer') return state;
      const value = parseAnswer(action.value, round.unit);
      if (value === null) return state;
      const next = { ...state, round: { ...round, answers: [...round.answers, value] } };
      return lastTurn ? { ...next, phase: 'table', turn: 0 } : { ...next, phase: 'pass', turn: turn + 1 };
    }

    case 'next': {
      const toVote: Phase = settings.vote === 'gruppo' ? 'groupVote' : 'votePass';
      if (phase === 'table') return { ...state, phase: 'reveal' };
      if (phase === 'reveal') return { ...state, phase: settings.discussionSec > 0 ? 'discuss' : toVote, turn: 0 };
      if (phase === 'discuss') return { ...state, phase: toVote, turn: 0 };
      return state;
    }

    case 'vote': {
      if (phase !== 'vote' || action.target === turn || !settings.players[action.target]) return state;
      const votes = [...round.votes, action.target];
      const next = { ...state, round: { ...round, votes } };
      if (!lastTurn) return { ...next, phase: 'votePass', turn: turn + 1 };
      const tally = settings.players.map((_, i) => votes.filter((v) => v === i).length);
      const { eliminated, tie } = eliminate(tally, round.impostors.length);
      return settle(next, eliminated, tie, tally);
    }

    case 'groupVote':
      if (phase !== 'groupVote' || new Set(action.targets).size !== round.impostors.length) return state;
      return settle(state, action.targets, false, []);

    case 'newRound':
      if (phase !== 'result') return state;
      return { ...state, phase: 'pass', turn: 0, roundNo: state.roundNo + 1, round: action.round, outcome: null };
  }
}

/** Dopo una chiusura improvvisa non si riapre mai sulla schermata segreta di qualcuno. */
export function safeToResume(state: State): State {
  if (state.phase === 'answer') return { ...state, phase: 'pass' };
  if (state.phase === 'vote') return { ...state, phase: 'votePass' };
  return state;
}

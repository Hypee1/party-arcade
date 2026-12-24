import { dealOptions } from './choices.ts';
import type { Deck, Gesture } from './types.ts';
import { GESTURES } from './rules.ts';
import type { Picked, QuizMode } from './select.ts';

export type Pace = 'normale' | 'svelto' | 'relax';
/** Cambia se cambiano i punteggi o i tempi: una sfida fatta con altre regole non si può confrontare. */
export const RULES_VERSION = 2;
const LETTER: Record<Gesture, string> = { coro: 'c', fuori: 'f', antico: 'a', recente: 'r', bersaglio: 'b', stima: 's' };
const FROM = new Map(Object.entries(LETTER).map(([g, l]) => [l, g as Gesture]));
const MODES: QuizMode[] = ['mix', 'coro', 'fuori', 'intenditori', 'soffio', 'riavvolgi'];
const PACES: Pace[] = ['normale', 'svelto', 'relax'];

/** Regole, mazzo, modalità, ritmo e ordine dei turni. Niente nomi, niente risposte. */
export function encodeChallenge(deck: Deck, mode: QuizMode, pace: Pace, rounds: readonly Picked[]): string {
  const at = new Map(deck.questions.map((q, i) => [q.id, i]));
  return [RULES_VERSION, deck.version, MODES.indexOf(mode), PACES.indexOf(pace), rounds.map((r) => LETTER[r.gesture] + at.get(r.question.id)!.toString(36)).join('-')].join('.');
}

export type Challenge = { status: 'ok'; mode: QuizMode; pace: Pace; rounds: Picked[] } | { status: 'expired' } | { status: 'bad' };
export function decodeChallenge(deck: Deck, code: string): Challenge {
  const m = /^(\d+)\.([0-9a-z]+)\.(\d)\.(\d)\.([a-z][0-9a-z]+(?:-[a-z][0-9a-z]+){0,19})$/.exec(code.trim());
  if (!m) return { status: 'bad' };
  if (Number(m[1]) !== RULES_VERSION || m[2] !== deck.version) return { status: 'expired' };
  const mode = MODES[Number(m[3])], pace = PACES[Number(m[4])];
  const rounds = m[5]!.split('-').map((t) => ({ gesture: FROM.get(t[0]!), question: deck.questions[parseInt(t.slice(1), 36)] }));
  if (!mode || !pace || rounds.some((r) => !r.gesture || !r.question || !GESTURES[r.question.type].includes(r.gesture)) || new Set(rounds.map((r) => r.question!.id)).size !== rounds.length) return { status: 'bad' };
  return { status: 'ok', mode, pace, rounds: dealOptions(rounds as Picked[]) };
}

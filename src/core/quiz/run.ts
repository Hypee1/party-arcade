import type { Pace } from './challenge.ts';
import type { Picked, QuizMode } from './select.ts';
import { maxPoints, pointsFor } from './score.ts';
import type { Gesture, Question } from './types.ts';

export const SECONDS: Record<Pace, number> = { normale: 40, svelto: 20, relax: 0 };
/** Una risposta che il mazzo non conosce e di cui garantisce chi gioca: né punita né premiata. */
export const NEUTRAL_POINTS = 50;

export interface Turn {
  outcome: 'valid' | 'pass' | 'timeout' | 'neutral';
  input: string; points: number; max: number;
  itemId?: string; value?: number;
  /** Il testo è stato interpretato: si mostra che cosa si è letto. */
  read?: string;
}
export interface RunConfig { mode: QuizMode; pace: Pace; standard: boolean; seed: string; deck: string; day?: string; shared?: boolean; endless?: boolean }
export interface Run {
  format: 1; config: RunConfig;
  /** Le domande stanno qui dentro per intero: se il mazzo cambia, la partita iniziata resta com'era. */
  rounds: Picked[]; turns: Turn[]; index: number;
  phase: 'ready' | 'ask' | 'check' | 'reveal' | 'end';
  /** Cresce a ogni turno e a ogni verifica: una risposta con il numero vecchio è un doppione o un ritardo. */
  attempt: number;
  usedMs: number; startedAt: number | null;
  /** Falso se almeno una risposta è stata garantita a voce: la partita non fa record. */
  competitive: boolean;
  recorded: boolean;
}
export type Action =
  | { type: 'start'; now: number } | { type: 'pause'; now: number }
  | { type: 'answer'; attempt: number; now: number; input: string; itemId?: string; value?: number; read?: string }
  | { type: 'vouch'; attempt: number; now: number; input: string }
  | { type: 'pass'; attempt: number; now: number } | { type: 'timeout'; attempt: number; now: number }
  | { type: 'check'; attempt: number; now: number } | { type: 'checked'; attempt: number; now: number }
  | { type: 'next'; attempt: number; now: number; more?: Picked[] } | { type: 'recorded' };

export const newRun = (config: RunConfig, rounds: Picked[]): Run =>
  ({ format: 1, config, rounds, turns: [], index: 0, phase: 'ready', attempt: 0, usedMs: 0, startedAt: null, competitive: true, recorded: false });

export const usedMs = (r: Run, now: number): number => r.usedMs + (r.startedAt === null ? 0 : Math.max(0, now - r.startedAt));
export const limitMs = (r: Run): number => SECONDS[r.config.pace] * 1000;
export const leftMs = (r: Run, now: number): number => (limitMs(r) ? Math.max(0, limitMs(r) - usedMs(r, now)) : Infinity);
export const scoreOf = (r: Run): number => r.turns.reduce((s, t) => s + t.points, 0);
export const maxOf = (r: Run): number => r.turns.reduce((s, t) => s + t.max, 0);
export const roundOf = (r: Run): Picked => r.rounds[r.index]!;

const stop = (r: Run, now: number): Run => ({ ...r, usedMs: usedMs(r, now), startedAt: null });

/** Tutta la partita passa da qui. Un'azione fuori tempo o ripetuta restituisce lo stato di prima, identico. */
export function step(r: Run, a: Action): Run {
  if ('attempt' in a && a.attempt !== r.attempt) return r;
  const close = (t: Omit<Turn, 'max'>, extra: Partial<Run> = {}): Run => {
    const { question, gesture } = roundOf(r);
    return { ...stop(r, a.type === 'recorded' ? 0 : a.now), turns: [...r.turns, { ...t, max: maxPoints(question, gesture) }], phase: 'reveal', attempt: r.attempt + 1, ...extra };
  };
  switch (a.type) {
    case 'start':
      return (r.phase === 'ready' || r.phase === 'ask') && r.startedAt === null ? { ...r, phase: 'ask', startedAt: a.now } : r;
    case 'pause':
      return r.phase === 'ask' && r.startedAt !== null ? stop(r, a.now) : r;
    case 'answer': {
      if (r.phase !== 'ask' && r.phase !== 'check') return r;
      // Il tempo si guarda al momento dell'invio: se era già scaduto, è scaduto.
      if (r.phase === 'ask' && leftMs(r, a.now) <= 0) return close({ outcome: 'timeout', input: a.input, points: 0 });
      const { question, gesture } = roundOf(r);
      const points = pointsFor(question, gesture, a.itemId !== undefined ? { id: a.itemId } : { value: a.value! });
      return close({ outcome: 'valid', input: a.input, points, ...(a.itemId !== undefined && { itemId: a.itemId }), ...(a.value !== undefined && { value: a.value }), ...(a.read && { read: a.read }) });
    }
    case 'vouch':
      if (r.phase === 'ask' && leftMs(r, a.now) <= 0) return close({ outcome: 'timeout', input: '', points: 0 });
      return r.phase === 'ask' ? close({ outcome: 'neutral', input: a.input, points: Math.min(NEUTRAL_POINTS, maxPoints(roundOf(r).question, roundOf(r).gesture)) }, { competitive: false }) : r;
    case 'pass':
      return r.phase === 'ask' || r.phase === 'check' ? close({ outcome: 'pass', input: '', points: 0 }) : r;
    case 'timeout':
      return r.phase === 'ask' && leftMs(r, a.now) <= 0 ? close({ outcome: 'timeout', input: '', points: 0 }) : r;
    // Mentre si aspetta un server il tempo è fermo, e dopo riparte da dov'era.
    case 'check':
      if (r.phase === 'ask' && leftMs(r, a.now) <= 0) return close({ outcome: 'timeout', input: '', points: 0 });
      return r.phase === 'ask' ? { ...stop(r, a.now), phase: 'check' } : r;
    case 'checked':
      return r.phase === 'check' ? { ...r, phase: 'ask', startedAt: a.now } : r;
    case 'next': {
      if (r.phase !== 'reveal') return r;
      const missed = r.config.endless && r.turns.at(-1)!.points === 0;
      const rounds = a.more?.length ? [...r.rounds, ...a.more] : r.rounds;
      if (missed || r.index + 1 >= rounds.length) return { ...r, phase: 'end', attempt: r.attempt + 1 };
      return { ...r, rounds, index: r.index + 1, phase: 'ask', attempt: r.attempt + 1, usedMs: 0, startedAt: a.now };
    }
    case 'recorded':
      return r.phase === 'end' ? { ...r, recorded: true } : r;
  }
}

/** Dove finisce il record. Relax, filtri, sfide e partite con risposte garantite a voce stanno per conto loro. */
export function recordMode(r: Run): string {
  const { config: c } = r;
  const kind = !r.competitive ? 'amichevole' : c.endless ? 'senza-fine' : c.day ? 'giorno' : c.shared ? 'sfida' : r.rounds.length < 7 ? 'corta' : c.pace;
  return `${c.mode === 'intenditori' ? 'intenditori-' : ''}${kind}${c.standard || kind === 'amichevole' ? '' : '-su-misura'}`;
}
const KINDS: Record<string, string> = {
  normale: 'Normale', svelto: 'Svelto', relax: 'Relax', giorno: 'Sfida del giorno', sfida: 'Sfide tra amici', corta: 'Partite corte', 'senza-fine': 'Senza fine', amichevole: 'Fuori classifica',
};
export function recordLabel(mode: string): string {
  const expert = mode.startsWith('intenditori-'), custom = mode.endsWith('-su-misura');
  const kind = KINDS[mode.replace(/^intenditori-/, '').replace(/-su-misura$/, '')] ?? mode;
  return `${expert ? 'Da intenditori, ' : ''}${expert ? kind.toLowerCase() : kind}${custom ? ', con filtri' : ''}`;
}
/** Il record è una percentuale del massimo possibile: due partite con domande diverse si confrontano così. Senza fine conta i punti. */
export const resultOf = (r: Run): number => (r.config.endless ? scoreOf(r) : maxOf(r) ? Math.round((100 * scoreOf(r)) / maxOf(r)) : 0);

const TITLES: Record<Gesture, string> = {
  coro: 'Voce del popolo', fuori: 'Testa fuori dal coro', antico: 'Macchina del tempo', recente: 'Sempre sul pezzo', bersaglio: 'Mira da cecchino', stima: 'Occhio da geometra',
};
/** Il titolo viene dalla giocata migliore, non dal totale. */
export function titleOf(r: Run): { title: string; turn: number } | null {
  let best = -1;
  r.turns.forEach((t, i) => { if (t.outcome === 'valid' && t.points > 0 && (best < 0 || t.points / t.max > r.turns[best]!.points / r.turns[best]!.max)) best = i; });
  return best < 0 ? null : { title: TITLES[r.rounds[best]!.gesture], turn: best };
}
export const itemOf = (q: Question, id: string) => (q.type === 'estimate' ? undefined : q.items.find((i) => i.id === id));

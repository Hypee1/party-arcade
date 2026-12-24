import { normalize } from '../../core/matcher/normalize';
import { readAnswer, stems } from '../../core/quiz/match';
import type { Survey } from '../../core/quiz/types';

export interface Group { label: string; /** Indici dei giocatori. */ who: number[]; texts: string[] }
export interface State {
  players: string[]; scores: number[]; roundNo: number; question: Survey;
  phase: 'pass' | 'answer' | 'table' | 'groups' | 'result'; turn: number;
  /** Segrete finché il telefono non torna in mezzo: nessuna schermata le mostra prima. */
  answers: string[]; groups: Group[]; points: number[];
}
export type Action =
  | { type: 'open' } | { type: 'answer'; text: string } | { type: 'reveal' }
  | { type: 'merge'; a: number; b: number } | { type: 'split'; group: number } | { type: 'count' } | { type: 'next'; question: Survey };

export const start = (players: string[], question: Survey): State =>
  ({ players, scores: players.map(() => 0), roundNo: 1, question, phase: 'pass', turn: 0, answers: [], groups: [], points: [] });

/** Prima gli alias del mazzo, poi le stesse parole. Il resto lo unisce il tavolo a mano. */
export function groupUp(q: Survey, answers: readonly string[]): Group[] {
  const groups = new Map<string, Group>();
  answers.forEach((text, i) => {
    const r = readAnswer(q, text);
    const key = r.status === 'valid' ? `id:${r.id}` : `t:${[...new Set(stems(text))].sort().join(' ') || normalize(text)}`;
    const g = groups.get(key);
    if (g) { g.who.push(i); g.texts.push(text); } else groups.set(key, { label: r.status === 'valid' ? q.items.find((c) => c.id === r.id)!.name : text, who: [i], texts: [text] });
  });
  return bySize([...groups.values()]);
}
const bySize = (g: Group[]) => [...g].sort((a, b) => b.who.length - a.who.length);

/** Un punto per ogni altra persona che ha detto la stessa cosa. Due gruppi grandi uguali valgono uguale. */
export const pointsOf = (groups: readonly Group[], players: number): number[] =>
  Array.from({ length: players }, (_, i) => (groups.find((g) => g.who.includes(i))?.who.length ?? 1) - 1);

export function reduce(s: State, a: Action): State {
  if (a.type === 'open' && s.phase === 'pass') return { ...s, phase: 'answer' };
  if (a.type === 'answer' && s.phase === 'answer') {
    const text = a.text.trim();
    if (!text) return s;
    const answers = [...s.answers, text];
    return answers.length === s.players.length ? { ...s, answers, phase: 'table', turn: 0 } : { ...s, answers, phase: 'pass', turn: s.turn + 1 };
  }
  if (a.type === 'reveal' && s.phase === 'table') return { ...s, phase: 'groups', groups: groupUp(s.question, s.answers) };
  if (a.type === 'merge' && s.phase === 'groups') {
    const x = s.groups[a.a], y = s.groups[a.b];
    if (!x || !y || x === y) return s;
    const [big, small] = x.who.length >= y.who.length ? [x, y] : [y, x];
    return { ...s, groups: bySize([...s.groups.filter((g) => g !== x && g !== y), { label: big.label, who: [...big.who, ...small.who], texts: [...big.texts, ...small.texts] }]) };
  }
  if (a.type === 'split' && s.phase === 'groups') {
    const g = s.groups[a.group];
    return !g || g.who.length < 2 ? s : { ...s, groups: bySize([...s.groups.filter((x) => x !== g), ...g.who.map((w, i) => ({ label: g.texts[i]!, who: [w], texts: [g.texts[i]!] }))]) };
  }
  if (a.type === 'count' && s.phase === 'groups') {
    const points = pointsOf(s.groups, s.players.length);
    return { ...s, phase: 'result', points, scores: s.scores.map((v, i) => v + points[i]!) };
  }
  if (a.type === 'next' && s.phase === 'result') return { ...start(s.players, a.question), scores: s.scores, roundNo: s.roundNo + 1 };
  return s;
}
/** Riaprendo l'app si riparte dal passaggio, mai da una risposta a metà davanti agli occhi di tutti. */
export const safe = (s: State): State => (s.phase === 'answer' ? { ...s, phase: 'pass' } : s);

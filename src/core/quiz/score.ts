import type { Band, Gesture, Item, Question } from './types.ts';

export const MAX_POINTS = 100;
/** Chi risponde giusto prende sempre qualcosa: lontano dal meglio non vuol dire sbagliato. */
const FLOOR = 10;

export const BAND_NAMES: Record<Band, string> = {
  5: 'Molto comune', 4: 'Comune', 3: 'Intermedia', 2: 'Poco comune', 1: 'Insolita',
};

/** Posizione da 0 (il migliore) a 1 (il peggiore), con lo stesso posto per chi è a pari merito. */
export function rank(values: readonly number[], mine: number): number {
  const better = values.filter((v) => v < mine).length;
  const same = values.filter((v) => v === mine).length;
  const at = (v: number) => values.filter((x) => x < v).length + (values.filter((x) => x === v).length - 1) / 2;
  const first = at(Math.min(...values)), last = at(Math.max(...values));
  return last === first ? 0 : (better + (same - 1) / 2 - first) / (last - first);
}
const fromRank = (r: number) => Math.round(FLOOR + (MAX_POINTS - FLOOR) * (1 - r));
const fromError = (e: number, floor: number) => Math.max(floor, e >= 1 ? 0 : Math.round(MAX_POINTS * (1 - e) ** 1.4));

/** Distanza tra due numeri: in rapporto per le grandezze, in differenza per anni e simili. Lo zero non rompe niente. */
export function gap(scale: 'log' | 'linear', given: number, truth: number): number {
  if (scale === 'linear') return Math.abs(given - truth);
  return given > 0 && truth > 0 ? Math.abs(Math.log(given / truth)) : Infinity;
}

/** Da 0 a 100. È la stessa funzione per il punteggio, per le risposte migliori e per il massimo possibile. */
export function pointsFor(q: Question, gesture: Gesture, answer: { id: string } | { value: number }): number {
  if (q.type === 'estimate') return 'value' in answer ? fromError(gap(q.scale, answer.value, q.value) / q.tolerance, 0) : 0;
  if (!('id' in answer)) return 0;
  const { id } = answer;
  const mine = (q.items as Item[]).find((i) => i.id === id);
  if (!mine) throw new Error(`Risposta sconosciuta: ${id}`);
  if (q.type === 'survey') { const band = (mine as { band: number }).band; return 20 * (gesture === 'coro' ? band : 6 - band); }
  if (q.type === 'category') { const s = gesture === 'coro' ? -1 : 1; return fromRank(rank(q.items.map((i) => s * i.weight), s * (mine as { weight: number }).weight)); }
  if (q.type === 'timeline') { const s = gesture === 'antico' ? 1 : -1; return fromRank(rank(q.items.map((i) => s * i.year), s * (mine as { year: number }).year)); }
  if (q.choices) {
    // Solo lo scarto assoluto conta, come promesso dal testo.
    return fromRank(rank(q.items.map(i => Math.abs(i.value - q.target)), Math.abs((mine as {value:number}).value - q.target)));
  }
  const best = Math.min(...q.items.map((i) => gap(q.scale, i.value, q.target)));
  return fromError((gap(q.scale, (mine as { value: number }).value, q.target) - best) / q.tolerance, FLOOR);
}

/** Il massimo che questa domanda può dare: in una scena senza risposte rarissime non si arriva a 100. */
export const maxPoints = (q: Question, gesture: Gesture): number =>
  q.type === 'estimate' ? MAX_POINTS : Math.max(...q.items.map((i) => pointsFor(q, gesture, { id: i.id })));

/** Le risposte da mostrare dopo la propria: la migliore e una a metà strada, mai quella già data. */
export function alternatives(q: Question, gesture: Gesture, skip?: string): Item[] {
  if (q.type === 'estimate') return [];
  const sorted = (q.items as Item[]).filter((i) => i.id !== skip)
    .map((i) => ({ i, p: pointsFor(q, gesture, { id: i.id }) })).sort((a, b) => b.p - a.p);
  if (q.choices) return sorted.map(x => x.i);
  const first = sorted[0];
  if (!first) return [];
  const second = q.type === 'target' ? sorted[1] : sorted.find((x) => x.p < first.p) ?? sorted[1];
  return [first.i, ...(second ? [second.i] : [])];
}

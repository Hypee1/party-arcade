import type { Entity, ResolvedPrompt } from '../questions/types';

/**
 * Posizione di una risposta tra tutte quelle valide: 0 = la prima della classifica, 1 = l'ultima.
 * Chi è a pari merito prende la posizione media del gruppo.
 */
export function standing(answers: readonly Entity[], id: string, by: (e: Entity) => number): number {
  const me = answers.find((e) => e.id === id);
  if (!me) throw new Error(`Risposta sconosciuta: ${id}`);
  const v = by(me);
  const rank = (x: number) => answers.filter((e) => by(e) < x).length + (answers.filter((e) => by(e) === x).length - 1) / 2;
  const values = answers.map(by);
  const first = rank(Math.min(...values));
  const last = rank(Math.max(...values));
  return last === first ? 0.5 : (rank(v) - first) / (last - first);
}

export const rarity = (p: ResolvedPrompt, id: string): number => standing(p.answers, id, (e) => -e.popularity);

export const TIERS = {
  miss: { label: 'Miss', points: 0 },
  plankton: { label: 'Plankton', points: 10 },
  clever: { label: 'Too Clever', points: 15 },
  schooler: { label: 'Schooler', points: 30 },
  rare: { label: 'Rare', points: 60 },
  deep: { label: 'Deep Cut', points: 85 },
  krillion: { label: 'One in a Krillion', points: 100 },
} as const;
export type Tier = keyof typeof TIERS;

export function tierOf(p: ResolvedPrompt, id: string): Tier {
  if (p.tooClever?.includes(id)) return 'clever';
  const r = rarity(p, id);
  if (r < 0.2) return 'plankton';
  if (r < 0.45) return 'schooler';
  if (r < 0.7) return 'rare';
  if (r < 0.92) return 'deep';
  // "Una su un krilione" deve restare rara: se in fondo sono in tanti, vale Deep Cut.
  const me = p.answers.find((e) => e.id === id)!;
  const crowd = p.answers.filter((e) => e.popularity <= me.popularity).length / p.answers.length;
  return crowd > 0.3 ? 'deep' : 'krillion';
}

export type HopMode = 'sky' | 'abyss' | 'past' | 'future';

export function hopPoints(p: ResolvedPrompt, id: string, mode: HopMode): number {
  const r = mode === 'sky' ? 1 - rarity(p, id)
    : mode === 'abyss' ? rarity(p, id)
    : mode === 'past' ? 1 - standing(p.answers, id, (e) => e.year!)
    : standing(p.answers, id, (e) => e.year!);
  return Math.round(10 + 90 * r);
}

/** Le migliori risposte possibili, da mostrare a fine run. */
export function bestAnswers(p: ResolvedPrompt, points: (id: string) => number, count = 3): Entity[] {
  return [...p.answers].sort((a, b) => points(b.id) - points(a.id)).slice(0, count);
}

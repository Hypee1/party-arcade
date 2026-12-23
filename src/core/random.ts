export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const pick = <T,>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

/** Pesca una voce mai vista; finite quelle, ricomincia evitando solo l'ultima. */
export function drawFresh<T>(items: readonly T[], idOf: (t: T) => string, used: readonly string[], rng: Rng): { item: T; used: string[] } {
  if (!items.length) throw new Error('Niente da pescare');
  const fresh = items.filter((x) => !used.includes(idOf(x)));
  if (fresh.length) {
    const item = pick(fresh, rng);
    return { item, used: [...used, idOf(item)] };
  }
  const others = items.filter((x) => idOf(x) !== used.at(-1));
  const item = pick(others.length ? others : items, rng);
  const ids = new Set(items.map(idOf));
  return { item, used: [...used.filter((id) => !ids.has(id)), idOf(item)] };
}

import { shuffle, type Rng } from '../random';
import type { Entity, EntityKind, PackId, Prompt, PromptQuery, QuestionProvider, ResolvedPrompt, Where } from './types';
import { normalize } from '../matcher/normalize';

const valueOf = (e: Entity, field: string) => (field === 'year' ? e.year : e.numbers?.[field]);

export function matches(e: Entity, w: Where): boolean {
  return (w.tags ?? []).every((t) => e.tags.includes(t))
    && !(w.not ?? []).some((t) => e.tags.includes(t))
    && (!w.initial || w.initial.toLowerCase().includes(letters(e.name)[0]!))
    && (!w.final || letters(e.name).at(-1) === w.final.toLowerCase())
    && (!w.maxLen || letters(e.name).length <= w.maxLen)
    && Object.entries(w.min ?? {}).every(([f, v]) => (valueOf(e, f) ?? -Infinity) >= v)
    && Object.entries(w.max ?? {}).every(([f, v]) => (valueOf(e, f) ?? Infinity) <= v);
}

/** Solo lettere e cifre, articolo compreso: "L'Aquila" inizia per L, "Il Cairo" per I. */
const letters = (name: string) => name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

/**
 * Prima si alternano i pacchetti, poi dentro al pacchetto i generi (Pokémon, anime, personaggi...),
 * infine si preferisce ciò che non è mai uscito. Senza questo ordine, finiti i pacchetti piccoli
 * resterebbe solo quello più grande.
 */
export function choosePrompts(all: readonly Prompt[], q: PromptQuery, rng: Rng): Prompt[] {
  const seen = new Map(q.recentIds.map((id, i) => [id, i]));
  const byPack = new Map<PackId, Prompt[]>();
  let size = 0;
  for (const p of shuffle(all, rng)) {
    if (!q.packs.includes(p.pack) || (q.fits && !q.fits(p))) continue;
    byPack.set(p.pack, [...(byPack.get(p.pack) ?? []), p]);
    size++;
  }
  const out: Prompt[] = [];
  const taken = new Map<PackId, number>();
  const order = shuffle([...byPack.keys()], rng);
  const cap = Math.ceil(q.count / 3);
  while (out.length < q.count && out.length < size) {
    const open = order.filter((id) => byPack.get(id)!.length);
    // Un pacchetto finito si riposa finché gli altri hanno novità, ma nessuno occupa più di un terzo della partita.
    const fresh = open.filter((id) => (taken.get(id) ?? 0) < cap && byPack.get(id)!.some((p) => !seen.has(p.id)));
    const id = (fresh.length ? fresh : open).reduce((a, b) => ((taken.get(b) ?? 0) < (taken.get(a) ?? 0) ? b : a));
    const pool = byPack.get(id)!;
    const chosen = fromPool(pool, seen, rng);
    pool.splice(pool.indexOf(chosen), 1);
    taken.set(id, (taken.get(id) ?? 0) + 1);
    out.push(chosen);
  }
  return shuffle(out, rng);
}

function fromPool(pool: readonly Prompt[], seen: ReadonlyMap<string, number>, rng: Rng): Prompt {
  const fresh = pool.filter((p) => !seen.has(p.id));
  // Tutte viste: torna quella uscita più tempo fa.
  if (!fresh.length) return pool.reduce((a, b) => (seen.get(b.id)! > seen.get(a.id)! ? b : a));
  const kinds = new Map<EntityKind, Prompt[]>();
  for (const p of fresh) kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), p]);
  // La radice tiene a bada i generi con cento domande senza bruciare subito quelli con cinque.
  const weights = [...kinds.values()].map((list) => ({ list, w: Math.sqrt(list.length) }));
  let roll = rng() * weights.reduce((s, x) => s + x.w, 0);
  for (const { list, w } of weights) { roll -= w; if (roll < 0) return list[0]!; }
  return fresh[0]!;
}

export function createLocalProvider(rng: Rng): QuestionProvider {
  const load = () => Promise.all([import('../../data/entities.json'), import('../../data/prompts.json')])
    .then(([e, p]) => ({ entities: e.default as unknown as Record<EntityKind, Entity[]>, prompts: p.default as Prompt[] }));
  let cache: ReturnType<typeof load> | undefined;
  const data = () => (cache ??= load());
  return {
    async getPrompts(q) {
      const { entities, prompts } = await data();
      return choosePrompts(prompts, q, rng).map((p): ResolvedPrompt => ({ ...p, answers: entities[p.kind].filter((e) => matches(e, p.where)) }));
    },
    async lexicon(kind) {
      return (await data()).entities[kind];
    },
  };
}

/** Risposte che il giocatore ha segnalato come giuste: la volta dopo valgono. */
export const disputeKey = (promptId: string, input: string) => `${promptId}|${normalize(input)}`;

import type { Entity } from '../questions/types.ts';
import { editDistance } from './distance.ts';
import { digitsOf, normalize } from './normalize.ts';

export type MatchResult =
  | { status: 'exact' | 'fuzzy'; id: string }
  /** Vicino a più voci diverse: si chiede di essere più precisi, senza penalità. */
  | { status: 'ambiguous'; ids: string[] }
  /** Esiste nel database ma non risponde a questa domanda. */
  | { status: 'known-invalid'; id: string }
  | { status: 'none' };

export interface AnswerMatcher {
  match(input: string, validIds: ReadonlySet<string>): MatchResult;
}

/** Quanti errori di battitura si perdonano, in base alla lunghezza. */
export function allowedTypos(length: number): number {
  if (length <= 4) return 0;
  if (length <= 8) return 1;
  if (length <= 14) return 2;
  return 3;
}

type Lexeme = Pick<Entity, 'id' | 'name' | 'aliases'>;

/**
 * Il lessico deve contenere TUTTE le entità conosciute, non solo le risposte giuste:
 * è così che "Iraq" non viene scambiato per un refuso di "Iran".
 */
export function createMatcher(lexicon: readonly Lexeme[]): AnswerMatcher {
  const index = new Map<string, string[]>();
  for (const e of lexicon) {
    for (const key of new Set([e.name, ...e.aliases].map(normalize))) {
      if (key) index.set(key, [...(index.get(key) ?? []), e.id]);
    }
  }

  const resolve = (ids: string[], valid: ReadonlySet<string>, status: 'exact' | 'fuzzy'): MatchResult => {
    const ok = ids.filter((id) => valid.has(id));
    // Stesso nome per più entità: se una sola è valida qui, è quella.
    if (status === 'exact' && ok.length >= 1) return { status, id: ok[0]! };
    // Nome preciso ma fuori tema ("Nami" sta in due elenchi): inutile chiedere di riscriverlo.
    if (ids.length > 1 && status === 'fuzzy') return { status: 'ambiguous', ids };
    return ok.length ? { status, id: ok[0]! } : { status: 'known-invalid', id: ids[0]! };
  };

  return {
    match(input, validIds) {
      const query = normalize(input);
      if (!query) return { status: 'none' };
      const exact = index.get(query);
      if (exact) return resolve(exact, validIds, 'exact');

      const digits = digitsOf(query);
      let best = Infinity;
      let ids = new Set<string>();
      for (const [key, owners] of index) {
        const limit = allowedTypos(Math.min(key.length, query.length));
        if (limit === 0 || Math.abs(key.length - query.length) > limit || digitsOf(key) !== digits) continue;
        const d = editDistance(query, key);
        if (d > limit || d > best) continue;
        if (d < best) { best = d; ids = new Set(); }
        owners.forEach((id) => ids.add(id));
      }
      return ids.size ? resolve([...ids], validIds, 'fuzzy') : { status: 'none' };
    },
  };
}

import { useMemo } from 'react';
import { createLocalProvider, disputeKey } from '../questions/local';
import { PACKS, type Entity, type EntityKind, type PackId, type Prompt, type ResolvedPrompt } from '../questions/types';
import type { Rng } from '../random';
import type { GameStorage } from '../storage/storage';

export type Question = { prompt: ResolvedPrompt; lexicon: Entity[] };

/** Pesca domande tenendo a mente quelle già viste in questo gioco. */
export function usePrompts(storage: GameStorage, rng: Rng) {
  const provider = useMemo(() => createLocalProvider(rng), [rng]);
  return useMemo(() => ({
    /** Se i pacchetti scelti non bastano, completa con gli altri: meglio che ripetere o restare a secco. */
    async draw(packs: readonly PackId[], count: number, fits: (p: Prompt) => boolean = () => true): Promise<Question[]> {
      const recent = storage.get<string[]>('recent', []);
      const prompts = await provider.getPrompts({ packs, count, recentIds: recent, fits });
      if (prompts.length < count) {
        const others = PACKS.map((p) => p.id).filter((p) => !packs.includes(p));
        prompts.push(...await provider.getPrompts({ packs: others, count: count - prompts.length, recentIds: recent, fits }));
      }
      const ids = prompts.map((p) => p.id);
      storage.set('recent', [...ids, ...recent.filter((x) => !ids.includes(x))].slice(0, 1000));
      return Promise.all(prompts.map(async (prompt) => ({ prompt, lexicon: await provider.lexicon(prompt.kind) })));
    },
    lexicon: (kind: EntityKind) => provider.lexicon(kind),
    isAccepted: (promptId: string, input: string) => storage.get<string[]>('disputes', []).includes(disputeKey(promptId, input)),
    accept(promptId: string, input: string) {
      const key = disputeKey(promptId, input);
      storage.set('disputes', [...new Set([...storage.get<string[]>('disputes', []), key])]);
    },
  }), [provider, storage]);
}

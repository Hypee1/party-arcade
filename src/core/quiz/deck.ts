import { adaptEstimates, adaptPrompts, LEGACY_SOURCES, versionOf, type Entities, type OldEstimate } from './legacy.ts';
import { sayNumber } from './numbers.ts';
import type { Prompt } from '../questions/types.ts';
import type { Deck, Item, Question } from './types.ts';

/** Il mazzo per tutti è piccolo e arriva con il gioco. I pacchetti pesano: si leggono solo se servono. */
let small: Promise<Deck> | undefined;
export const loadDeck = (): Promise<Deck> => (small ??= import('../../data/quiz/mazzo.json').then((m) => m.default as unknown as Deck));

export function joinDecks(main: Deck, entities: Entities, prompts: readonly Prompt[], estimates: readonly OldEstimate[]): Deck {
  const old = [...adaptPrompts(prompts, entities, sayNumber), ...adaptEstimates(estimates, entities, sayNumber)];
  return { version: `${main.version}0${versionOf(old)}`, sources: [...main.sources, ...LEGACY_SOURCES], questions: [...main.questions, ...old] };
}
const loadEntities = () => import('../../data/entities.json').then((m) => m.default as unknown as Entities);
let full: Promise<Deck> | undefined;
export const loadFullDeck = (): Promise<Deck> => (full ??= Promise.all([loadDeck(), loadEntities(), import('../../data/prompts.json'), import('../../data/estimates.json')])
  .then(([main, entities, p, e]) => joinDecks(main, entities, p.default as Prompt[], e.default as OldEstimate[])));

/** Tutte le voci dello stesso genere: serve a dire "esiste, ma qui non vale" invece di "non la conosco". */
export async function lexiconOf(q: Question): Promise<Pick<Item, 'id' | 'name' | 'aliases'>[]> {
  if (!('lexicon' in q) || !q.lexicon) return [];
  return (await loadEntities())[q.lexicon as keyof Entities] ?? [];
}

export type EntityKind =
  | 'country' | 'capital' | 'city' | 'usstate' | 'element' | 'pokemon' | 'movie' | 'game' | 'console' | 'athlete'
  | 'team' | 'person' | 'album' | 'opera' | 'anime' | 'mountain' | 'character' | 'premier' | 'pope' | 'nobel' | 'language'
  | 'region' | 'book' | 'myth';

export interface Entity {
  id: string;
  kind: EntityKind;
  name: string;
  aliases: string[];
  /** 0-100, quanto viene in mente facilmente. La rarità si calcola per domanda, non qui. */
  popularity: number;
  year?: number;
  numbers?: Record<string, number>;
  tags: string[];
}

export interface Where {
  tags?: string[];
  not?: string[];
  /** Una o più lettere tra cui scegliere: "dfe" vuol dire D, E o F. */
  initial?: string;
  final?: string;
  /** Lunghezza massima del nome, spazi esclusi. */
  maxLen?: number;
  min?: Record<string, number>;
  max?: Record<string, number>;
}

export const PACKS = [
  { id: 'geografia', label: 'Geografia' }, { id: 'cinema', label: 'Cinema' }, { id: 'sport', label: 'Sport' },
  { id: 'gaming', label: 'Gaming' }, { id: 'anime', label: 'Anime e Pokémon' }, { id: 'cultura', label: 'Cultura' },
] as const;
export type PackId = (typeof PACKS)[number]['id'];

export interface Prompt {
  id: string;
  pack: PackId;
  text: string;
  kind: EntityKind;
  where: Where;
  /** Come si dice l'anno in frase: abilita i target per anno di Jetish. */
  yearPhrase?: string;
  /** Tutte le risposte hanno un anno: va bene per Past e Future. */
  years?: boolean;
  /** L'elenco non può essere completo: una risposta non riconosciuta potrebbe essere giusta. */
  open?: boolean;
  /** Le risposte "furbe" che scelgono tutti: si segnano a mano. */
  tooClever?: string[];
}

export interface ResolvedPrompt extends Prompt {
  answers: Entity[];
}

export interface PromptQuery {
  packs: readonly PackId[];
  count: number;
  /** Dalla vista più di recente alla più vecchia: si evitano finché ce ne sono altre. */
  recentIds: readonly string[];
  /** Filtro del gioco: per esempio solo domande con una data. */
  fits?: (p: Prompt) => boolean;
}

export interface Verdict {
  accepted: boolean;
  entityId?: string;
  reason?: string;
}

/** Oggi dati locali, domani RAWG, Wikidata o un giudice AI: i giochi vedono solo questa interfaccia. */
export interface QuestionProvider {
  getPrompts(q: PromptQuery): Promise<ResolvedPrompt[]>;
  /** Tutte le voci dello stesso tipo: servono al matcher per riconoscere le risposte fuori tema. */
  lexicon(kind: EntityKind): Promise<Entity[]>;
  judge?(prompt: ResolvedPrompt, input: string): Promise<Verdict>;
}

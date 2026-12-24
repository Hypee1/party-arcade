/** Cosa deve fare chi gioca. È scritto per esteso in ogni turno. */
export type Gesture = 'coro' | 'fuori' | 'antico' | 'recente' | 'bersaglio' | 'stima';

export const THEMES = {
  casa: 'Casa', cibo: 'Cibo', amici: 'Amici', lavoro: 'Lavoro e scuola', viaggi: 'Viaggi', natura: 'Natura e spazio',
  spettacolo: 'Musica, film e TV', sport: 'Sport', tecnologia: 'Tecnologia', citta: 'In giro per la città', storia: 'Storia e soldi', oggetti: 'Oggetti',
} as const;
export type ThemeId = keyof typeof THEMES;

/** Pacchetti specialistici: entrano solo se qualcuno li accende. Una domanda che ne tocca due li vuole accesi entrambi. */
export const PACKS = {
  geografia: 'Geografia', cinema: 'Saghe e film', registi: 'Registi', sport: 'Albi d\'oro dello sport', cultura: 'Storia e cultura',
  musica: 'Discografie', videogiochi: 'Videogiochi', anime: 'Anime e manga', pokemon: 'Pokémon', lettere: 'Giochi di lettere',
} as const;
export type PackId = keyof typeof PACKS;

export type Band = 1 | 2 | 3 | 4 | 5;

export interface Source {
  id: string; url: string; publisher: string;
  /** Che cosa è stato letto in quella pagina. */
  read: string;
  /** A quando si riferisce il dato, e il giorno in cui è stato controllato. */
  dataDate: string; checked: string;
  /** "pagina" aperta e letta, "ricerca" letta solo nell'estratto di un motore, "calcolo" fatto qui, "archivio" elenco delle versioni vecchie, non riletto voce per voce. */
  how: 'pagina' | 'ricerca' | 'calcolo' | 'archivio';
  transform?: string; license?: string;
  /** Da questo giorno il dato va ricontrollato e la domanda si ferma. */
  expires?: string;
}

/** Una risposta possibile. Quale numero porta con sé dipende dal tipo di domanda. */
interface Named { id: string; name: string; aliases?: string[]; why?: string }
export interface Concept extends Named { band: Band }
export interface Member extends Named { weight: number }
export interface Dated extends Named { year: number }
export interface Measured extends Named { value: number }
export type Item = Concept | Member | Dated | Measured;

/** Una voce che esiste ma qui non vale, con il motivo da dire a chi gioca. */
export interface Outside { name: string; aliases?: string[]; why: string }
/** Una risposta troppo vaga: si chiede quale delle due. */
export interface Vague { terms: string[]; options: string[] }

interface Base {
  choices?: boolean;
  id: string; v: number; text: string;
  /** Il gesto mentale: due domande della stessa famiglia non stanno nella stessa partita. */
  family: string;
  theme: ThemeId;
  /** Vuoto per il mazzo generalista. */
  packs: PackId[];
  modes: Gesture[];
  difficulty: 1 | 2 | 3;
  /** Quando una risposta è valida, detto a chi gioca. */
  rule: string;
  status: 'approvata' | 'bozza';
  origin: 'editoriale' | 'fonte' | 'storico';
  /** Curiosità da mostrare a fine turno. */
  gem?: string;
  outside?: Outside[];
  sources: string[];
}
export interface Survey extends Base { type: 'survey'; items: Concept[]; vague?: Vague[] }
export interface Category extends Base { type: 'category'; items: Member[]; lexicon?: string }
export interface Timeline extends Base { type: 'timeline'; event: string; scope: string; items: Dated[]; lexicon?: string }
export interface Target extends Base { type: 'target'; target: number; metric: string; unit: string; scale: 'log' | 'linear'; tolerance: number; items: Measured[]; lexicon?: string }
export interface Estimate extends Base { type: 'estimate'; value: number; unit: string; scale: 'log' | 'linear'; tolerance: number; note: string }
export type Question = Survey | Category | Timeline | Target | Estimate;

export interface Deck { version: string; sources: Source[]; questions: Question[] }

export interface Profile {
  /** Temi generalisti da non vedere. */
  exclude: ThemeId[];
  /** Pacchetti specialistici accesi. */
  packs: PackId[];
  /** Solo pacchetti, niente domande per tutti: è "Da intenditori". */
  onlyPacks?: boolean;
}
export const EVERYONE: Profile = { exclude: [], packs: [] };
export const isStandard = (p: Profile): boolean => !p.exclude.length && !p.packs.length;

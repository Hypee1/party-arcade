import { dealOptions } from './choices.ts';
import { shuffle, type Rng } from '../random.ts';
import { seeded } from './rng.ts';
import { allowed, expiredOn, GESTURES } from './rules.ts';
import type { Deck, Gesture, Profile, Question, ThemeId } from './types.ts';

export const RUN_LENGTH = 7;
/** Una domanda vista non torna per almeno queste altre, finché ce ne sono. */
export const DISTANCE = 35;

export type QuizMode = 'mix' | 'coro' | 'fuori' | 'intenditori' | 'soffio' | 'riavvolgi';
/** Ogni posto della partita dice quali gesti accetta. */
export type Slot = readonly Gesture[];

const C: Slot = ['coro'], F: Slot = ['fuori'], S: Slot = ['stima'], B: Slot = ['bersaglio'], T: Slot = ['antico', 'recente'];
/** Quattro scene, una linea del tempo, una stima e un bersaglio: mai due volte di fila lo stesso gesto. */
const MIXES: Slot[][] = [[C, F, S, C, B, T, F], [F, C, T, C, S, F, B], [C, S, F, T, C, B, F], [F, T, C, B, F, S, C]];

export function slotsFor(mode: QuizMode, count: number, rng: Rng): Slot[] {
  if (mode === 'mix') return MIXES[Math.floor(rng() * MIXES.length)]!.slice(0, count);
  const one: Slot = mode === 'coro' ? C : mode === 'riavvolgi' ? T : F;
  return Array.from({ length: count }, (_, i) => (mode === 'soffio' ? (i % 2 ? S : B) : one));
}

export interface Seen { id: string; family: string }
export interface Picked { question: Question; gesture: Gesture }
export interface Draw {
  rounds: Picked[];
  /** Ne servivano di più: si propone una partita corta o di cambiare filtri. */
  short: boolean;
  /** Che cosa si è allentato per riempire la partita. Mai le esclusioni. */
  relaxed: ('distanza' | 'temi' | 'famiglie')[];
}
export interface Request {
  mode: QuizMode; profile: Profile; seed: string; day: string; count?: number;
  /** Dalla più recente alla più vecchia, di tutti i giochi. */
  recent?: readonly Seen[];
  /** Forza un verso solo: "il più antico" o "il più recente". */
  only?: Gesture;
  /** Domande già uscite in questa partita (senza fine). */
  skip?: readonly Seen[];
}

interface Limits { recentOk: boolean; perTheme: number; themes: number; perFamily: number; expert: number }

export function draw(deck: Pick<Deck, 'questions' | 'sources'>, r: Request): Draw {
  const rng = seeded(r.seed);
  const expired = expiredOn(deck.sources, r.day);
  const skipped = new Set(r.skip?.map((s) => s.id));
  const recent = (r.recent ?? []).slice(0, DISTANCE);
  const place = new Map(recent.map((s, i) => [s.id, i]));
  const seenFamily = new Set(recent.map((s) => s.family));
  let slots = slotsFor(r.mode, r.count ?? RUN_LENGTH, rng);
  if (r.only) slots = slots.map((s) => (s.includes(r.only!) ? [r.only!] : s));
  // Prima si filtra, poi si mescola: qui dentro non può più entrare niente di escluso.
  const order = shuffle(deck.questions.filter((q) => !skipped.has(q.id)), rng);
  const pools = new Map<Slot, Question[]>();
  for (const s of slots) if (!pools.has(s)) pools.set(s, order.filter((q) => s.some((g) => allowed(q, r.profile, g, expired))));
  const want = slots.length;
  slots = slots.filter((s) => pools.get(s)!.length);

  // Un pacchetto specialistico è quasi tutto dello stesso tema: lì il limite è sulle famiglie, non sui temi.
  const only = r.profile.onlyPacks === true;
  // Accendere un pacchetto aggiunge, non sostituisce: i pacchetti sono grandi e da soli coprirebbero tutto il resto.
  const expert = only ? 99 : Math.floor(want / 2);
  const perTheme = only ? 99 : 2, themes = only ? 1 : 5;
  const steps: { limits: Limits; relaxed: Draw['relaxed'] }[] = [
    { limits: { recentOk: false, perTheme, themes, perFamily: 1, expert }, relaxed: [] },
    { limits: { recentOk: true, perTheme, themes, perFamily: 1, expert }, relaxed: ['distanza'] },
    { limits: { recentOk: true, perTheme: 99, themes: 1, perFamily: 1, expert: 99 }, relaxed: ['distanza', 'temi'] },
    ...(r.profile.packs.length ? [{ limits: { recentOk: true, perTheme: 99, themes: 1, perFamily: 3, expert: 99 }, relaxed: ['distanza', 'temi', 'famiglie'] as Draw['relaxed'] }] : []),
  ];
  const cost = (q: Question) => (place.has(q.id) ? 1000 - place.get(q.id)! : seenFamily.has(q.family) ? 1 : 0);
  for (let n = slots.length; n > 0; n--) {
    for (const { limits, relaxed } of steps) {
      const found = search(slots.slice(0, n), pools, limits, place, cost);
      if (found) return { rounds: dealOptions(found.map((question, i) => ({ question, gesture: gestureFor(question, slots[i]!, r.profile, expired, rng) }))), short: n < want, relaxed };
    }
  }
  return { rounds: [], short: true, relaxed: [] };
}

function gestureFor(q: Question, slot: Slot, p: Profile, expired: ReadonlySet<string>, rng: Rng): Gesture {
  const ok = slot.filter((g) => GESTURES[q.type].includes(g) && allowed(q, p, g, expired));
  return ok[Math.floor(rng() * ok.length)]!;
}

/** Prova, e se resta a secco torna indietro. Con un tetto ai tentativi: su un telefono vecchio non deve piantarsi. */
function search(slots: readonly Slot[], pools: ReadonlyMap<Slot, Question[]>, lim: Limits, place: ReadonlyMap<string, number>, cost: (q: Question) => number): Question[] | null {
  const sorted = new Map([...pools].map(([s, list]) => [s, list.filter((q) => lim.recentOk || !place.has(q.id)).map((q, i) => ({ q, i, c: cost(q) })).sort((a, b) => a.c - b.c || a.i - b.i).map((x) => x.q)]));
  const chosen: Question[] = [];
  const ids = new Set<string>();
  const families = new Map<string, number>();
  const themes = new Map<ThemeId, number>();
  let budget = 3000, expert = 0;
  const go = (k: number): boolean => {
    if (k === slots.length) return themes.size >= Math.min(lim.themes, slots.length);
    // Non bastano più i posti per arrivare ai temi richiesti.
    if (themes.size + slots.length - k < Math.min(lim.themes, slots.length)) return false;
    for (const q of sorted.get(slots[k]!)!) {
      if (--budget < 0) return false;
      if (ids.has(q.id) || (families.get(q.family) ?? 0) >= lim.perFamily || (themes.get(q.theme) ?? 0) >= lim.perTheme || (q.packs.length && expert >= lim.expert)) continue;
      chosen.push(q); ids.add(q.id);
      families.set(q.family, (families.get(q.family) ?? 0) + 1);
      themes.set(q.theme, (themes.get(q.theme) ?? 0) + 1);
      if (q.packs.length) expert++;
      if (go(k + 1)) return true;
      if (q.packs.length) expert--;
      chosen.pop(); ids.delete(q.id);
      families.set(q.family, families.get(q.family)! - 1);
      if (themes.get(q.theme) === 1) themes.delete(q.theme); else themes.set(q.theme, themes.get(q.theme)! - 1);
    }
    return false;
  };
  return go(0) ? chosen : null;
}

/** Il giorno in Italia, anche se il telefono è altrove: la sfida cambia per tutti nello stesso momento. */
export const romeDay = (t: number): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
export const dailySeed = (day: string, version: string): string => `giorno|${day}|${version}`;

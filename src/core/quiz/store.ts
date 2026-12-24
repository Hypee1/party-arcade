import { normalize } from '../matcher/normalize.ts';
import { storageFor } from '../storage/storage.ts';
import type { Pace } from './challenge.ts';
import type { Run } from './run.ts';
import type { Seen } from './select.ts';
import { EVERYONE, PACKS, THEMES, type PackId, type Profile, type ThemeId } from './types.ts';

/** Tutto ciò che i quiz ricordano sta qui, una volta sola per tutti i giochi. */
const store = storageFor('quiz');

export function loadProfile(): Profile {
  const p = store.get<Partial<Profile>>('profile', EVERYONE);
  return { exclude: (p.exclude ?? []).filter((t): t is ThemeId => t in THEMES), packs: (p.packs ?? []).filter((x): x is PackId => x in PACKS) };
}
export const saveProfile = (p: Profile): void => store.set('profile', p);

export const DEFAULT_EXPERT: PackId[] = ['geografia', 'cinema', 'sport', 'cultura'];
export const loadExpert = (): PackId[] => store.get<PackId[]>('expert', DEFAULT_EXPERT).filter((x) => x in PACKS);
export const saveExpert = (p: PackId[]): void => store.set('expert', p);

const OLD_SCOPES = ['krillion', 'wonderhop', 'jetish'];
const FROM_OLD: Record<string, PackId[]> = { geografia: ['geografia', 'lettere'], cinema: ['cinema', 'registi'], sport: ['sport'], gaming: ['videogiochi', 'pokemon'], anime: ['anime', 'pokemon'], cultura: ['cultura', 'musica'] };
/**
 * Le scelte fatte con la 0.6.0. Non si sa se "tutto acceso" fosse voluto o solo il valore iniziale, quindi non si
 * riattiva niente da solo: diventa un profilo che chi gioca può richiamare.
 */
export function previousPacks(): PackId[] | null {
  const saved = OLD_SCOPES.map((s) => storageFor(s).get<unknown>('packs', null)).filter((p): p is string[] => Array.isArray(p));
  return saved.length ? [...new Set(saved.flat().flatMap((p) => FROM_OLD[p] ?? []))] : null;
}

const MEMORY = 200;
export const loadRecent = (): Seen[] => store.get<Seen[]>('recent', []);
/** Si chiama quando la domanda è sullo schermo, non quando viene estratta: uscire subito non ne consuma altre sei. */
export function remember(s: Seen): void {
  store.set('recent', [{ id: s.id, family: s.family }, ...loadRecent().filter((x) => x.id !== s.id)].slice(0, MEMORY));
}

export interface Session { game: string; run: Run }
export function loadSession(): Session | null {
  const s = store.get<Session | null>('session', null);
  return s && s.run?.format === 1 && s.run.phase !== 'end' ? s : null;
}
export const saveSession = (s: Session): void => (s.run.phase === 'end' ? store.remove('session') : store.set('session', s));
export const dropSession = (): void => store.remove('session');

export interface Daily { day: string; result: number; score: number; max: number }
export const loadDaily = (day: string): Daily | null => { const d = store.get<Daily | null>('daily', null); return d?.day === day ? d : null; };
export const saveDaily = (d: Daily): void => store.set('daily', d);

export const loadPace = (): Pace => { const p = store.get<Pace>('pace', 'normale'); return ['normale', 'svelto', 'relax'].includes(p) ? p : 'normale'; };
export const savePace = (p: Pace): void => store.set('pace', p);
export const soundOn = (): boolean => store.get('sound', false);
export const setSound = (on: boolean): void => store.set('sound', on);

/** Una segnalazione resta sul telefono finché chi gioca non la copia e la manda. Non cambia né punti né mazzo. */
export interface Report { question: string; text: string; input: string; deck: string; at: number }
export const loadReports = (): Report[] => store.get<Report[]>('reports', []);
export function addReport(r: Report): void {
  store.set('reports', [r, ...loadReports().filter((x) => x.question !== r.question || normalize(x.input) !== normalize(r.input))].slice(0, 100));
}
export const clearReports = (): void => store.remove('reports');

const vouchKey = (id: string, input: string) => `${id}|${normalize(input)}`;
/** Risposte che questo telefono ha già accettato, comprese quelle della 0.6.0. Valgono come promemoria, mai per i record. */
export const wasVouched = (id: string, input: string): boolean =>
  store.get<string[]>('vouched', []).includes(vouchKey(id, input))
  || OLD_SCOPES.some((s) => storageFor(s).get<string[]>('disputes', []).includes(vouchKey(id.replace(/^st-/, '').replace(/-(anni|population|area|z|height|year)$/, ''), input)));
export const vouch = (id: string, input: string): void => store.set('vouched', [...new Set([vouchKey(id, input), ...store.get<string[]>('vouched', [])])].slice(0, 300));

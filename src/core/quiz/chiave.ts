import { storageFor } from '../storage/storage.ts';

/** La chiave la incolla chi gioca e resta solo su questo telefono: mai nel codice, nel sito o nei link. */
export interface Saved { key: string; model: string }
const store = storageFor('gemini');
export const loadKey = (): Saved | null => {
  const s = store.get<Saved | null>('chiave', null);
  return s && typeof s.key === 'string' && typeof s.model === 'string' ? s : null;
};
export const hasKey = (): boolean => loadKey() !== null;
export const saveKey = (s: Saved): void => store.set('chiave', s);
export const dropKey = (): void => store.remove('chiave');

export const DAILY = 60;
/** Conta le chiamate del giorno e resta anche se si riapre l'app: è il freno alla spesa. */
export function spend(day: string): boolean {
  const u = store.get<{ day: string; n: number }>('uso', { day, n: 0 });
  const n = u.day === day ? u.n : 0;
  if (n >= DAILY) return false;
  store.set('uso', { day, n: n + 1 });
  return true;
}

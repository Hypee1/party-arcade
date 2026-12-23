import { storageFor } from './storage';

export interface GameResult {
  gameId: string;
  mode: string;
  score: number;
  endedAt: number;
  /** Per i giochi che si vincono o si perdono: alimenta la serie di vittorie. */
  won?: boolean;
  details?: Record<string, unknown>;
}
export interface ModeStats { plays: number; best: number; total: number; streak: number; bestStreak: number; wins: number }
export interface Stats { modes: Record<string, ModeStats>; days: string[]; recent: GameResult[] }

export const EMPTY: Stats = { modes: {}, days: [], recent: [] };
export const dayOf = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const before = (day: string) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y!, m! - 1, d! - 1, 12).getTime()); };

export function addResult(s: Stats, r: GameResult): Stats {
  const key = `${r.gameId}/${r.mode}`;
  const m = s.modes[key] ?? { plays: 0, best: 0, total: 0, streak: 0, bestStreak: 0, wins: 0 };
  const streak = r.won ? m.streak + 1 : 0;
  const day = dayOf(r.endedAt);
  return {
    modes: { ...s.modes, [key]: {
      plays: m.plays + 1, best: Math.max(m.best, r.score), total: m.total + r.score,
      streak, bestStreak: Math.max(m.bestStreak, streak), wins: m.wins + (r.won ? 1 : 0),
    } },
    days: s.days.includes(day) ? s.days : [...s.days, day].slice(-400),
    recent: [r, ...s.recent].slice(0, 100),
  };
}

/** Giorni di fila con almeno una partita. Resta viva finché oggi non è finito. */
export function dayStreak(days: readonly string[], now: number): { current: number; best: number } {
  const set = new Set(days);
  const run = (day: string) => { let n = 0; for (let d = day; set.has(d); d = before(d)) n++; return n; };
  const today = dayOf(now);
  return { current: run(set.has(today) ? today : before(today)), best: Math.max(0, ...days.map(run)) };
}

const store = storageFor('stats');
export function getStats(): Stats {
  const saved = store.get<Stats | null>('all', null);
  if (saved) return saved;
  // Chi giocava alla 0.2 ha solo lo storico: si riparte da quello.
  return storageFor('history').get<GameResult[]>('results', []).reduceRight(addResult, EMPTY);
}
export const recordResult = (r: GameResult): void => store.set('all', addResult(getStats(), r));
export const bestOf = (gameId: string, mode: string): number => getStats().modes[`${gameId}/${mode}`]?.best ?? 0;

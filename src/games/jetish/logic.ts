import { pick, shuffle, type Rng } from '../../core/random';
import type { Entity, Prompt, ResolvedPrompt } from '../../core/questions/types';

export const ROUNDS = 7;
export const DIRECT_ROUNDS = 2;
export const SECONDS = 30;
export const GRACE = 3;
export const MAX_POINTS = 125;
export const METERS_PER_POINT = 10;
export const METERS_PER_SECOND = 4;
export const EVEREST = 8849;

export interface Estimate { id: string; text: string; value: number; unit: string; tolerance?: number }

interface Metric { field: string; phrase: string; unit: string; scale: 'log' | 'linear'; tolerance?: number }
const METRICS: Partial<Record<Entity['kind'], Metric[]>> = {
  country: [
    { field: 'population', phrase: 'con circa {t} abitanti', unit: 'abitanti', scale: 'log' },
    { field: 'area', phrase: 'grande circa {t} km²', unit: 'km²', scale: 'log' },
  ],
  city: [{ field: 'population', phrase: 'con circa {t} abitanti', unit: 'abitanti', scale: 'log' }],
  usstate: [{ field: 'population', phrase: 'con circa {t} abitanti', unit: 'abitanti', scale: 'log' }],
  element: [{ field: 'z', phrase: 'con numero atomico vicino a {t}', unit: 'numero atomico', scale: 'linear', tolerance: 25 }],
  mountain: [{ field: 'height', phrase: 'alta circa {t} metri', unit: 'metri', scale: 'linear', tolerance: 350 }],
};

export type Round =
  | { type: 'target'; prompt: ResolvedPrompt; field: string; text: string; unit: string; target: number; scale: 'log' | 'linear'; tolerance: number }
  | { type: 'direct'; estimate: Estimate; text: string; unit: string; target: number; scale: 'log' | 'linear'; tolerance: number };

export const valueOf = (e: Entity, field: string): number => (field === 'year' ? e.year! : e.numbers![field]!);

/** "Con più di 10 milioni di abitanti, con circa 40 milioni" non si può sentire: niente metrica già usata nella domanda. */
const metricsFor = (p: Prompt): Metric[] => allMetrics(p).filter((m) => p.where.min?.[m.field] === undefined && p.where.max?.[m.field] === undefined);
const allMetrics = (p: Prompt): Metric[] => [
  ...(p.kind === 'city' && !p.where.tags?.includes('capoluogo') ? [] : (METRICS[p.kind] ?? [])),
  ...(p.yearPhrase ? [{ field: 'year', phrase: p.yearPhrase, unit: 'anno', scale: 'linear' as const }] : []),
];
export const canFly = (p: Prompt): boolean => metricsFor(p).length > 0;

export function roundNice(n: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  // Mai zero: il Vaticano (0,44 km²) diventava un bersaglio "0 km²".
  return Math.max(1, Math.round(n / step) * step);
}

export function formatNumber(n: number, unit: string): string {
  if (unit === 'anno') return n < 0 ? `${-n} a.C.` : String(n);
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('it', { maximumFractionDigits: 2 })} miliardi di`;
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('it', { maximumFractionDigits: 1 })} milioni di`;
  return n.toLocaleString('it', { maximumFractionDigits: 1, useGrouping: 'always' as never });
}
export function withUnit(n: number, unit: string): string {
  const f = formatNumber(n, unit);
  if (unit === 'anno') return f;
  return unit === 'numero atomico' ? `numero atomico ${f}` : `${f} ${unit}`;
}

export function makeTarget(p: ResolvedPrompt, rng: Rng): Round {
  const m = pick(metricsFor(p), rng);
  const values = p.answers.map((e) => valueOf(e, m.field));
  // Si parte da un valore reale, così esiste sempre una risposta vicina.
  const base = pick(values, rng);
  const target = m.scale === 'log' ? roundNice(base * Math.exp((rng() - 0.5) * 0.3)) : base;
  const span = Math.max(...values) - Math.min(...values);
  const tolerance = m.scale === 'log' ? Math.log(6) : (m.tolerance ?? Math.max(6, span / 3));
  const shown = formatNumber(target, m.unit);
  return {
    type: 'target', prompt: p, field: m.field, unit: m.unit, target, scale: m.scale, tolerance,
    text: `${p.text}${p.text.includes(',') ? ',' : ''} ${m.phrase.replace('{t}', shown)}`,
  };
}

export function makeDirect(e: Estimate): Round {
  const year = e.unit === 'anno';
  return { type: 'direct', estimate: e, text: e.text, unit: e.unit, target: e.value, scale: year ? 'linear' : 'log', tolerance: e.tolerance ?? (year ? 60 : Math.log(4)) };
}

/** Stime ricavate dai dati: centinaia, così quelle scritte a mano non si consumano. Solo voci abbastanza note. */
export function quickEstimates(entities: readonly Entity[]): Estimate[] {
  const film = 'in che anno è uscito al cinema?';
  return entities.filter((e) => e.popularity >= 55).flatMap((e): Estimate[] => {
    const ask = (field: string, text: string, unit: string, tolerance?: number): Estimate =>
      ({ id: `${e.id}-${field}`, text: `${e.name}: ${text}`, value: valueOf(e, field), unit, ...(tolerance && { tolerance }) });
    if (e.kind === 'country') return [ask('population', 'quanti abitanti ha?', 'abitanti'), ...(e.numbers!.area! >= 1 ? [ask('area', 'quanto è grande?', 'km²')] : [])];
    if (e.kind === 'movie') return [ask('year', film, 'anno', 25)];
    if (e.kind === 'game') return [ask('year', 'in che anno è uscito?', 'anno', 20)];
    if (e.kind === 'console') return [ask('year', 'in che anno è uscita?', 'anno', 20)];
    if (e.kind === 'album') return [ask('year', 'in che anno è uscito questo disco?', 'anno', 20)];
    return [];
  });
}

export function makeFlight(prompts: ResolvedPrompt[], estimates: Estimate[], rng: Rng): { rounds: Round[]; golden: number } {
  const targets = prompts.map((p) => makeTarget(p, rng));
  const [first, ...rest] = targets;
  // Il decollo è sempre un round a target, le stime dirette capitano dopo.
  return { rounds: [first!, ...shuffle([...rest, ...estimates.map(makeDirect)], rng)], golden: Math.floor(rng() * (targets.length + estimates.length)) };
}

const gap = (r: Round, v: number) => (r.scale === 'log' ? (v > 0 ? Math.abs(Math.log(v / r.target)) : Infinity) : Math.abs(v - r.target));

/** 125 alla risposta migliore possibile, poi si scende con lo scarto. */
export function pointsFor(r: Round, value: number): number {
  const best = r.type === 'target' ? Math.min(...r.prompt.answers.map((e) => gap(r, valueOf(e, r.field)))) : 0;
  const err = Math.max(0, gap(r, value) - best) / r.tolerance;
  return err >= 1 ? 0 : Math.round(MAX_POINTS * (1 - err) ** 1.4);
}

export const closest = (r: Extract<Round, { type: 'target' }>, count = 3): Entity[] =>
  [...r.prompt.answers].sort((a, b) => gap(r, valueOf(a, r.field)) - gap(r, valueOf(b, r.field))).slice(0, count);

export const timeLoss = (seconds: number): number => Math.max(0, Math.floor(Math.min(seconds, SECONDS)) - GRACE) * METERS_PER_SECOND;

export function climb(altitude: number, points: number, golden: boolean, seconds: number): { altitude: number; gained: number; lost: number } {
  const gained = points * (golden ? 2 : 1) * METERS_PER_POINT;
  const lost = Math.min(altitude + gained, timeLoss(seconds));
  return { altitude: altitude + gained - lost, gained, lost };
}

/** "15 mln", "1,5 milioni", "42.195", "7,5": accetta i modi normali di scrivere un numero in italiano. */
export function parseNumber(raw: string): number | null {
  const m = /^(\d[\d. ]*(?:,\d+)?)\s*(mila|k|mln|milion[ei]|m|mld|miliard[oi])?$/i.exec(raw.trim());
  if (!m) return null;
  let digits = m[1]!.replace(/ /g, '');
  // Il punto separa le migliaia solo se i gruppi sono da tre cifre; sennò è un decimale.
  digits = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(digits) ? digits.replace(/\./g, '') : digits;
  const n = Number(digits.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const s = m[2]?.toLowerCase() ?? '';
  return n * (s === 'mila' || s === 'k' ? 1e3 : s.startsWith('miliard') || s === 'mld' ? 1e9 : s ? 1e6 : 1);
}

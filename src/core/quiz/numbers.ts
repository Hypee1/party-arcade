import { spokenAnswer } from './match.ts';

/** Quanto vale un'unità scritta a mano rispetto a quella chiesta. */
const UNITS: Record<string, Record<string, number>> = {
  metri: { m: 1, metro: 1, metri: 1, km: 1000, chilometri: 1000, chilometro: 1000, cm: 0.01, centimetri: 0.01 },
  km: { km: 1, chilometri: 1, chilometro: 1, m: 0.001, metri: 0.001 },
  cm: { cm: 1, centimetri: 1, centimetro: 1, m: 100, metri: 100, metro: 100 },
  secondi: { secondo: 1, secondi: 1, s: 1, sec: 1, minuto: 60, minuti: 60, min: 60, ora: 3600, ore: 3600, h: 3600 },
  minuti: { min: 1, minuti: 1, minuto: 1, ore: 60, ora: 60, h: 60 },
  giorni: { giorni: 1, giorno: 1, anni: 365.25, anno: 365.25, mesi: 30.44 },
};
const SCALE: Record<string, number> = { mila: 1e3, k: 1e3, mln: 1e6, milioni: 1e6, milione: 1e6, mld: 1e9, miliardi: 1e9, miliardo: 1e9 };

export type NumberReading =
  | { status: 'ok'; value: number }
  /** "3.5" o "1,234": in italiano si leggono in un modo solo, ma chi scrive spesso intende l'altro. */
  | { status: 'unsure'; options: number[] }
  | { status: 'bad' };

export function readNumber(raw: string, unit: string): NumberReading {
  const text = spokenAnswer(raw).toLowerCase().normalize('NFKC').replace(/[.!?]+$/, '').replace(/[\u00a0\u202f']/g, ' ').trim();
  if (unit === 'anno') {
    const y = /^(?:nel |il )?(\d{1,4})\s*(a\.? ?c\.?|d\.? ?c\.?)?$/.exec(text);
    if (!y) return { status: 'bad' };
    return { status: 'ok', value: Number(y[1]) * (y[2]?.startsWith('a') ? -1 : 1) };
  }
  const compound = /^(\d+)\s*(?:m|metr[oi])\s*e?\s*(\d{1,2})\s*(?:cm|centimetr[oi])?$/.exec(text);
  if (compound && (unit === 'metri' || unit === 'cm')) {
    const cm = Number(compound[1]) * 100 + Number(compound[2]);
    return { status: 'ok', value: unit === 'cm' ? cm : cm / 100 };
  }
  const m = /^(?:circa |quasi )?(\d[\d., ]*)\s*(mila|k(?![a-z])|mln|milion[ei]|mld|miliard[oi])?\s*(?:di\s+)?([\p{L}°/²]+)?$/u.exec(text);
  if (!m) return { status: 'bad' };
  const digits = m[1]!.trim().replace(/ (?=\d{3}(\D|$))/g, '').replace(/[.,]$/, '');
  if (digits.includes(' ')) return { status: 'bad' };
  const told = m[3];
  const factor = told ? UNITS[unit]?.[told] ?? (told === unit.toLowerCase() || (told.length >= 4 && told.replace(/[oa]$/, '') === unit.toLowerCase().replace(/[ie]$/, '')) ? 1 : undefined) : 1;
  if (factor === undefined) return { status: 'bad' };
  const k = (m[2] ? SCALE[m[2]]! : 1) * factor;
  const ok = (value: number): NumberReading => (Number.isFinite(value) ? { status: 'ok', value: round(value * k) } : { status: 'bad' });
  const thousands = (sep: string) => new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(digits);
  if (/^\d+$/.test(digits)) return ok(Number(digits));
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(digits)) return ok(Number(digits.replace(/\./g, '').replace(',', '.')));
  // Con "42.195 km" il punto può indicare sia migliaia sia decimali sulla tastiera.
  if (thousands('.') && digits.split('.').length === 2 && (factor > 1 || m[2])) {
    const options = [...new Set([Number(digits), Number(digits.replace('.', ''))].map((n) => round(n * k)))];
    if (options.length > 1) return { status: 'unsure', options };
  }
  if (thousands('.')) return ok(Number(digits.replace(/\./g, '')));
  // Con l'unità o con "milioni" accanto la virgola si capisce da sola: "42,195 km", "1,234 milioni".
  if (thousands(',') && digits.split(',').length > 2) return ok(Number(digits.replace(/,/g, '')));
  if (thousands(',') && !m[2] && !(told && factor !== 1)) return { status: 'unsure', options: [Number(digits.replace(',', '.')), Number(digits.replace(/,/g, ''))].filter(Number.isFinite) };
  if (/^\d+,\d+$/.test(digits)) return ok(Number(digits.replace(',', '.')));
  if (/^\d+\.\d+$/.test(digits)) return m[2] || (told && factor !== 1) ? ok(Number(digits)) : { status: 'unsure', options: [Number(digits), Number(digits.replace('.', ''))] };
  return { status: 'bad' };
}
const round = (n: number) => Math.round(n * 1e6) / 1e6;

const DAY_OF_YEAR = 'giorno dell\'anno';
export function sayNumber(n: number, unit: string): string {
  if (unit === 'anno') return n < 0 ? `${-n} a.C.` : String(n);
  const abs = Math.abs(n);
  const f = (x: number, d: number) => x.toLocaleString('it', { maximumFractionDigits: d, useGrouping: 'always' as never });
  const big = abs >= 1e9 ? `${f(n / 1e9, 2)} miliardi` : abs >= 1e6 ? `${f(n / 1e6, 1)} milioni` : null;
  if (unit === DAY_OF_YEAR) return `${n}º giorno dell'anno`;
  if (unit === 'numero atomico') return `numero atomico ${f(n, 0)}`;
  return big ? `${big} di ${unit}` : `${f(n, Number.isInteger(n) ? 0 : 4)} ${unit}`;
}
/** Scarto con il segno: "+13 giorni", "3 anni prima". */
export function sayGap(given: number, truth: number, unit: string): string {
  const d = given - truth;
  if (d === 0) return 'Nessuno. Centro!';
  if (unit === 'anno') return `${Math.abs(d)} ${Math.abs(d) === 1 ? 'anno' : 'anni'} ${d < 0 ? 'prima' : 'dopo'}`;
  if (unit === DAY_OF_YEAR) return `${Math.abs(d)} ${Math.abs(d) === 1 ? 'giorno' : 'giorni'} ${d < 0 ? 'prima' : 'dopo'}`;
  return `${d > 0 ? '+' : '−'}${sayNumber(Math.abs(d), unit)}`;
}

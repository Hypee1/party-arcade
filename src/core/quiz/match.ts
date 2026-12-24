import { editDistance } from '../matcher/distance.ts';
import { createMatcher } from '../matcher/match.ts';
import { normalize } from '../matcher/normalize.ts';
import type { Item, Question, Survey } from './types.ts';

export type Reading =
  /** `how` dice se è stata scritta così o se abbiamo dovuto interpretarla: nel secondo caso lo si mostra. */
  | { status: 'valid'; id: string; how: 'exact' | 'alias' | 'fixed' }
  | { status: 'ambiguous'; options: string[] }
  | { status: 'outside'; name: string; why: string }
  | { status: 'unknown' };

const STOP = new Set(('il lo la i gli le l un uno una di del dello della dei degli delle d da dal dalla dai dalle a al allo alla ai agli alle in nel nello nella nei nelle con col su sul sullo sulla sui sulle per tra fra e ed o '
  + 'mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra si mi ti ci vi sto sta stai stanno che cosa qualcosa po poco un\' tipo magari forse').split(' '));
const NEGATION = new Set(['non', 'senza', 'niente', 'nessuno', 'nessuna', 'mai']);

/** Toglie singolare e plurale, genere e coniugazione: "si sta vestendo" e "si veste" diventano la stessa cosa. */
export function stem(word: string): string {
  if (word.length < 4 || /\d/.test(word)) return word;
  let w = word.replace(/[aeiou]+$/, '');
  if (w.length >= 6 && /(and|end)$/.test(w)) w = w.slice(0, -3);
  if (w.length >= 6 && /(ars|ers|irs)$/.test(w)) w = w.slice(0, -1);
  if (w.length >= 5 && /(ar|er|ir)$/.test(w)) w = w.slice(0, -2);
  if (/[cg]h$/.test(w)) w = w.slice(0, -1);
  w = w.replace(/i$/, '');
  return w.length >= 2 ? w : word;
}
// Tolgo solo incipit di risposta. Non ritaglio un nome da una frase qualsiasi.
export function spokenAnswer(raw: string): string {
  const clean = raw.trim().replace(/^(?:(?:beh|boh|allora|mah|secondo me|per me|io (?:dico|direi|scelgo|penso|credo)|dico|mi viene in mente|la mia risposta [èe]|direi|penso|credo|forse|rispondo|potrebbe essere|mi sa che)(?:[,:.!?]\s*|\s+)){1,3}(?:(?:che |di )?(?:sia|[eè])\s+)?/iu, '').trim();
  return clean || raw.trim();
}
const words = (text: string): string[] => normalize(text).split(' ').filter(Boolean);
export const stems = (text: string): string[] => {
  const all = words(text);
  const kept = all.filter((w) => !STOP.has(w));
  return (kept.length ? kept : all).map(stem);
};
const keyOf = (s: readonly string[]) => [...new Set(s)].sort().join(' ');

interface Entry { id: string; kind: 'item' | 'out' | 'vague'; text: string; set: Set<string>; negated: boolean }
interface Index { exact: Map<string, Entry>; entries: Entry[]; vocabulary: Map<string, Set<string>> }
const indexes = new WeakMap<Question, Index>();

function indexOf(q: Survey): Index {
  const old = indexes.get(q);
  if (old) return old;
  const index: Index = { exact: new Map(), entries: [], vocabulary: new Map() };
  const add = (text: string, id: string, kind: Entry['kind']) => {
    const s = stems(text);
    const e = { id, kind, text: normalize(text), set: new Set(s), negated: words(text).some((w) => NEGATION.has(w)) };
    if (!index.exact.has(normalize(text))) index.exact.set(normalize(text), e);
    index.entries.push(e);
    for (const w of words(text)) if (w.length >= 5 && !STOP.has(w)) index.vocabulary.set(w, (index.vocabulary.get(w) ?? new Set()).add(`${kind}${id}`));
  };
  q.items.forEach((c) => [c.name, ...(c.aliases ?? [])].forEach((t) => add(t, c.id, 'item')));
  q.outside?.forEach((o) => [o.name, ...(o.aliases ?? [])].forEach((t) => add(t, o.name, 'out')));
  q.vague?.forEach((v, i) => v.terms.forEach((t) => add(t, String(i), 'vague')));
  indexes.set(q, index);
  return index;
}

/** Una scena accetta frasi: "la busta di patatine" vale "patatine" perché ne contiene le parole. */
function readSurvey(q: Survey, input: string): Reading {
  const index = indexOf(q);
  const query = normalize(input);
  if (!query) return { status: 'unknown' };
  const result = (e: Entry, how: 'exact' | 'alias' | 'fixed'): Reading => {
    if (e.kind === 'out') { const o = q.outside!.find((x) => x.name === e.id)!; return { status: 'outside', name: o.name, why: o.why }; }
    if (e.kind === 'vague') return { status: 'ambiguous', options: q.vague![Number(e.id)]!.options };
    const name = q.items.find((c) => c.id === e.id)!.name;
    return { status: 'valid', id: e.id, how: normalize(name) === query ? 'exact' : how };
  };
  const exact = index.exact.get(query);
  if (exact) return result(exact, 'alias');

  // Una radice uguale non basta: "porta" può essere un verbo, "letto" un oggetto.
  if (q.id === 'mezzanotte-aprire' && /\b(?:porto|porti|porta|portare|portando|portano) (?:il|la|i|lo|le|gli|un|una)\b/.test(query)) return {status:'unknown'};
  const content = words(input).filter((w) => !STOP.has(w));
  const search = (list: string[], how: 'alias' | 'fixed'): Reading | null => {
    const mine = new Set(list);
    const negated = words(input).some((w) => NEGATION.has(w));
    // Vince chi spiega più parole. Una negazione cambia il senso: vale solo se c'è anche nella risposta prevista.
    // In una frase lunga una parola sola deve esserci tale e quale: "ignora le regole" non è "regolo un attrezzo".
    const whole = new Set(words(input));
    const hits = index.entries.filter((e) => e.negated === negated && e.set.size > 0 && [...e.set].every((s) => mine.has(s)) && (e.set.size > 1 || mine.size < 5 || whole.has(e.text)));
    if (!hits.length) return null;
    const most = Math.max(...hits.map((e) => e.set.size));
    const best = hits.filter((e) => e.set.size === most);
    const ids = [...new Set(best.map((e) => `${e.kind}|${e.id}`))];
    if (ids.length === 1) {
      const first = best[0]!;
      if (first.kind === 'item' && most === 1 && mine.size > 1) {
        const word = [...first.set][0]!;
        // Nelle frasi lunghe una parola isolata può essere una coincidenza.
        // Prima di assegnare punti si chiede conferma, senza presentarla come certa.
        if (mine.size > 4 || (word === 'port' && /\b(?:porto|porti|porta|portare|portando|portano) (?:il|la|i|lo|le|gli|un|una)\b/.test(query))) return null;
        const literal = content.some((w) => stem(w) === word && best.some((e) => words(e.text).includes(w)));
        if (!literal || mine.size >= 3 || (word === 'port' && mine.size > 1)) return { status: 'ambiguous', options: [first.id] };
      }
      return result(first, how);
    }
    const items = [...new Set(best.filter((e) => e.kind === 'item').map((e) => e.id))];
    if (items.length === 1 && !best.some((e) => e.kind === 'out')) return result(best.find((e) => e.kind === 'item')!, how);
    return items.length > 1 ? { status: 'ambiguous', options: items.slice(0, 4) } : result(best[0]!, how);
  };
  const direct = search(stems(input), 'alias');
  if (direct) return direct;

  // Refusi: si corregge parola per parola, solo quelle lunghe e solo se c'è una candidata sola.
  let fixed = false;
  const repaired = words(input).filter((w) => !STOP.has(w)).map((w) => {
    if (w.length < 5 || index.vocabulary.has(w)) return w;
    const near = [...index.vocabulary.keys()].filter((v) => Math.abs(v.length - w.length) <= 1 && editDistance(v, w) === 1);
    if (new Set(near.map(stem)).size !== 1) return w;
    fixed = true;
    return near[0]!;
  });
  return (fixed && search(repaired.map(stem), 'fixed')) || { status: 'unknown' };
}

type Lexeme = { id: string; name: string; aliases?: string[] };
const OUT = 'fuori:';
const matchers = new WeakMap<Question, { size: number; match: ReturnType<typeof createMatcher> }>();

/** Elenchi chiusi: nomi propri, quindi si confronta il nome intero, refusi compresi. */
function readName(q: Exclude<Question, Survey | { type: 'estimate' }>, input: string, lexicon: readonly Lexeme[]): Reading {
  const items: readonly Item[] = q.items;
  let m = matchers.get(q);
  if (!m || m.size !== lexicon.length) {
    const known = new Set(items.map((i) => i.id));
    const all = [...items, ...(q.outside ?? []).map((o) => ({ id: OUT + o.name, name: o.name, aliases: o.aliases })), ...lexicon.filter((e) => !known.has(e.id))];
    m = { size: lexicon.length, match: createMatcher(all.map((x) => ({ id: x.id, name: x.name, aliases: x.aliases ?? [] }))) };
    matchers.set(q, m);
  }
  const valid = new Set(items.map((i) => i.id));
  const r = m.match.match(input, valid);
  if (r.status === 'none') return { status: 'unknown' };
  if (r.status === 'ambiguous') {
    const options = r.ids.filter((id) => valid.has(id));
    return options.length ? { status: 'ambiguous', options: options.slice(0, 4) } : { status: 'unknown' };
  }
  if (r.status === 'known-invalid') {
    const o = q.outside?.find((x) => OUT + x.name === r.id);
    return { status: 'outside', name: o?.name ?? lexicon.find((e) => e.id === r.id)?.name ?? input, why: o?.why ?? q.rule };
  }
  const name = items.find((i) => i.id === r.id)!.name;
  return { status: 'valid', id: r.id, how: normalize(name) === normalize(input) ? 'exact' : r.status === 'fuzzy' ? 'fixed' : 'alias' };
}

export function readAnswer(q: Exclude<Question, { type: 'estimate' }>, input: string, lexicon: readonly Lexeme[] = []): Reading {
  const one = (text: string): Reading => q.type === 'survey' ? readSurvey(q, text) : readName(q, text, lexicon);
  const original = normalize(input);
  if (!original) return { status: 'unknown' };
  if (q.type === 'survey' && indexOf(q).exact.has(original)) return one(input);
  const clean = spokenAnswer(input);
  const result = one(clean);
  // Un nome composto o un modo di dire nel mazzo ha la precedenza su una congiunzione.
  if (result.status === 'valid' && (result.how === 'exact' ||
      q.items.find((i) => i.id === result.id)?.aliases?.some((a) => normalize(a) === normalize(clean)))) return result;
  const parts = clean.split(/\s+(?:o|oppure|e)\s+|\s*[/;]\s*/iu).filter(Boolean);
  if (parts.length > 1 && parts.length <= 4 && !words(clean).some((w) => NEGATION.has(w))) {
    const matches = parts.map(one);
    const ids = [...new Set(matches.flatMap((m) => m.status === 'valid' ? [m.id] : []))];
    if (ids.length > 1) return { status: 'ambiguous', options: ids };
    if (ids.length === 1 && matches.every((m) => m.status === 'valid')) return { status: 'valid', id: ids[0]!, how: 'alias' };
    if (ids.length === 1 && /\s+(?:o|oppure)\s+|[/;]/iu.test(clean)) return { status: 'ambiguous', options: ids };
  }
  return result;
}

/** Due concetti che rispondono allo stesso testo: chi gioca ne troverebbe uno a caso. */
export function overlaps(q: Survey): string[] {
  const seen = new Map<string, string>();
  const out: string[] = [];
  const add = (text: string, id: string) => {
    const k = keyOf(stems(text));
    const other = seen.get(k);
    if (other && other !== id) out.push(`"${text}" vale sia ${other} sia ${id}`);
    seen.set(k, id);
  };
  q.items.forEach((c) => [c.name, ...(c.aliases ?? [])].forEach((t) => add(t, c.id)));
  q.outside?.forEach((o) => [o.name, ...(o.aliases ?? [])].forEach((t) => add(t, `escluso ${o.name}`)));
  q.vague?.forEach((v, i) => v.terms.forEach((t) => add(t, `vago ${i + 1}`)));
  return out;
}

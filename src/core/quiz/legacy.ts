import type { Entity, EntityKind, Prompt, Where } from '../questions/types.ts';
import { hash, seeded } from './rng.ts';
import type { Category, Estimate, Measured, PackId, Question, Source, Target, ThemeId, Timeline } from './types.ts';

/** Le domande delle versioni fino alla 0.6.0, tradotte per il motore nuovo. Escono solo con il loro pacchetto acceso. */
export interface OldEstimate { id: string; pack: string; text: string; value: number; unit: string }
export type Entities = Record<EntityKind, Entity[]>;

const valueOf = (e: Entity, field: string) => (field === 'year' ? e.year : e.numbers?.[field]);
/** Solo lettere e cifre, articolo compreso: "L'Aquila" inizia per L, "Il Cairo" per I. */
const letters = (name: string) => name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
export function matches(e: Entity, w: Where): boolean {
  return (w.tags ?? []).every((t) => e.tags.includes(t))
    && !(w.not ?? []).some((t) => e.tags.includes(t))
    && (!w.initial || w.initial.toLowerCase().includes(letters(e.name)[0]!))
    && (!w.final || letters(e.name).at(-1) === w.final.toLowerCase())
    && (!w.maxLen || letters(e.name).length <= w.maxLen)
    && Object.entries(w.min ?? {}).every(([f, v]) => (valueOf(e, f) ?? -Infinity) >= v)
    && Object.entries(w.max ?? {}).every(([f, v]) => (valueOf(e, f) ?? Infinity) <= v);
}

const PACK_OF: Record<string, PackId> = { geografia: 'geografia', cinema: 'cinema', sport: 'sport', gaming: 'videogiochi', videogiochi: 'videogiochi', anime: 'anime', cultura: 'cultura', musica: 'musica' };
const THEME_OF: Record<PackId, ThemeId> = { geografia: 'viaggi', cinema: 'spettacolo', registi: 'spettacolo', sport: 'sport', cultura: 'storia', musica: 'spettacolo', videogiochi: 'tecnologia', anime: 'spettacolo', pokemon: 'tecnologia', lettere: 'oggetti' };
const DIRECTORS = new Set(['nolan', 'spielberg', 'tarantino', 'kubrick', 'scorsese', 'hitchcock', 'fellini', 'burton']);
const MUSIC = new Set(['sanremo', 'beatles', 'pink-floyd', 'queen', 'coldplay', 'taylor-swift', 'vasco', 'de-andre', 'metallica']);
/** Stessa idea di una domanda per tutti: non devono incontrarsi nella stessa partita. */
const FAMILY: Record<string, string> = {
  'olimpiadi-estive': 'olimpiadi', 'olimpiadi-invernali': 'olimpiadi', 'ospiti-mondiali': 'mondiali', qatar: 'mondiali', pixar: 'film-animazione', disney: 'film-animazione',
  dreamworks: 'film-animazione', animazione: 'film-animazione', 'animazione-90': 'film-animazione', 'animazione-10': 'film-animazione', quirinale: 'presidenti', papi: 'papi', regioni: 'regioni', sanremo: 'sanremo',
  'console-vecchie': 'console', 'anime-vecchi': 'anime', 'anime-nuovi': 'anime', mostri: 'mito', dei: 'mito', eroi: 'mito', 'nba-est': 'nba', 'nba-ovest': 'nba', champions: 'calcio-squadre', scudetto: 'calcio-squadre', 'serie-a': 'calcio-squadre',
};
export const baseOf = (id: string): string => id.split('+')[0]!;

/** Un argomento specialistico si riconosce anche dal testo: così Pokémon non rientra dalla porta dei videogiochi. */
export function packsOf(p: Prompt): PackId[] {
  const base = baseOf(p.id);
  const packs = new Set<PackId>([DIRECTORS.has(base) ? 'registi' : MUSIC.has(base) ? 'musica' : PACK_OF[p.pack]!]);
  if (p.kind === 'pokemon') packs.delete('anime');
  if (p.kind === 'pokemon' || /pok[eé]mon/i.test(p.text)) packs.add('pokemon');
  if (p.where.initial || p.where.final || p.where.maxLen) packs.add('lettere');
  return [...packs];
}

const SOURCES: Record<string, Omit<Source, 'id' | 'checked' | 'how'>> = {
  'archivio-stati': { url: 'https://github.com/mledoze/countries', publisher: 'mledoze/countries e Banca Mondiale', read: 'nomi, superfici, confini e popolazioni degli Stati', dataDate: 'versione inclusa nella 0.6.0', license: 'ODbL' },
  'archivio-comuni': { url: 'https://github.com/matteocontrini/comuni-json', publisher: 'Istat, tramite comuni-json', read: 'capoluoghi e popolazione', dataDate: 'censimento 2011', license: 'MIT' },
  'archivio-pokemon': { url: 'https://github.com/PokeAPI/pokeapi', publisher: 'PokeAPI', read: 'nomi e tipi delle prime quattro generazioni', dataDate: 'versione inclusa nella 0.6.0', license: 'BSD-3-Clause' },
  'archivio-elenchi': { url: 'https://github.com/Hypee1/party-arcade/tree/main/data-src', publisher: 'Party Arcade', read: 'elenchi compilati a mano nelle versioni precedenti, non riletti voce per voce', dataDate: 'versione 0.6.0' },
};
export const LEGACY_SOURCES: Source[] = Object.entries(SOURCES).map(([id, s]) => ({ id, ...s, checked: '2026-12-24', how: 'archivio' }));
const sourceOf = (kind: EntityKind): string => (kind === 'country' || kind === 'capital' ? 'archivio-stati' : kind === 'city' ? 'archivio-comuni' : kind === 'pokemon' ? 'archivio-pokemon' : 'archivio-elenchi');

interface Metric { field: string; metric: string; phrase: string; unit: string; scale: 'log' | 'linear'; tolerance: number }
const METRICS: Partial<Record<EntityKind, Metric[]>> = {
  country: [
    { field: 'population', metric: 'popolazione', phrase: 'con circa {t}', unit: 'abitanti', scale: 'log', tolerance: 1.8 },
    { field: 'area', metric: 'superficie', phrase: 'grande circa {t}', unit: 'km²', scale: 'log', tolerance: 1.8 },
  ],
  usstate: [{ field: 'population', metric: 'popolazione', phrase: 'con circa {t}', unit: 'abitanti', scale: 'log', tolerance: 1.8 }],
  city: [{ field: 'population', metric: 'popolazione', phrase: 'con circa {t}', unit: 'abitanti', scale: 'log', tolerance: 1.8 }],
  element: [{ field: 'z', metric: 'numero atomico', phrase: 'con {t} o vicino', unit: 'numero atomico', scale: 'linear', tolerance: 25 }],
  mountain: [{ field: 'height', metric: 'altezza', phrase: 'alta circa {t}', unit: 'metri', scale: 'linear', tolerance: 350 }],
};
function roundNice(n: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.max(1, Math.round(n / step) * step);
}
const RULE = 'Vale una voce di questo elenco. È un pacchetto specialistico.';
const OPEN = 'L\'elenco non è completo: se la tua manca, puoi segnalarla.';

export function adaptPrompts(prompts: readonly Prompt[], entities: Entities, say: (n: number, unit: string) => string): Question[] {
  return prompts.flatMap((p): Question[] => {
    const all = entities[p.kind].filter((e) => matches(e, p.where));
    const base = baseOf(p.id), auto = p.id.includes('+');
    const packs = packsOf(p);
    const common = {
      v: 1, family: FAMILY[base] ?? base, theme: THEME_OF[packs[0]!], packs, difficulty: (auto ? 3 : 2) as 2 | 3, rule: p.open ? `${RULE} ${OPEN}` : RULE,
      status: 'approvata' as const, origin: 'storico' as const, sources: [sourceOf(p.kind)], lexicon: p.kind,
    };
    const named = (e: Entity) => ({ id: e.id, name: e.name, ...(e.aliases.length && { aliases: e.aliases }) });
    // Le risposte che tutti credono furbe pesano, solo in questa domanda, come una risposta comune.
    const known = all.map((e) => e.popularity).sort((a, b) => b - a)[Math.floor(all.length * 0.2)]!;
    const weight = (e: Entity) => (p.tooClever?.includes(e.id) ? Math.max(known, e.popularity) : e.popularity);
    const out: Question[] = [{ ...common, id: `st-${p.id}`, type: 'category', text: p.text, modes: ['coro', 'fuori'], items: all.map((e) => ({ ...named(e), weight: weight(e) })) } satisfies Category];
    if (auto) return out;
    const dated = all.filter((e) => e.year !== undefined);
    if (p.yearPhrase && dated.length === all.length && new Set(dated.map((e) => e.year)).size >= 3) {
      const event = p.yearPhrase.replace(/ (?:verso il|dal) \{t\}.*$/, '');
      out.push({ ...common, id: `st-${p.id}-anni`, type: 'timeline', text: p.text, modes: ['antico', 'recente'], event, scope: p.text, items: dated.map((e) => ({ ...named(e), year: e.year! })) } satisfies Timeline);
    }
    const metrics = p.kind === 'city' && !p.where.tags?.includes('capoluogo') ? [] : (METRICS[p.kind] ?? []);
    const byYear: Metric[] = p.yearPhrase && dated.length === all.length ? [{ field: 'year', metric: 'anno', phrase: p.yearPhrase, unit: 'anno', scale: 'linear', tolerance: 30 }] : [];
    for (const m of [...metrics, ...byYear]) {
      if (p.where.min?.[m.field] !== undefined || p.where.max?.[m.field] !== undefined) continue;
      const items: Measured[] = all.map((e) => ({ ...named(e), value: valueOf(e, m.field)! })).filter((i) => Number.isFinite(i.value) && (m.scale === 'linear' || i.value > 0));
      if (new Set(items.map((i) => i.value)).size < 4) continue;
      // Il bersaglio nasce dall'id: è lo stesso su ogni telefono, e parte sempre da un valore vero.
      const rng = seeded(`${p.id}|${m.field}`);
      const from = items[Math.floor(rng() * items.length)]!.value;
      const target = m.scale === 'log' ? roundNice(from * Math.exp((rng() - 0.5) * 0.3)) : from;
      out.push({ ...common, id: `st-${p.id}-${m.field}`, type: 'target', text: `${p.text}${p.text.includes(',') ? ',' : ''} ${m.phrase.replace('{t}', say(target, m.unit))}`, modes: ['bersaglio'], target, metric: m.metric, unit: m.unit, scale: m.scale, tolerance: m.tolerance, items } satisfies Target);
    }
    return out;
  });
}

const QUICK: Partial<Record<EntityKind, { field: string; ask: string; unit: string; pack: PackId; family: string }[]>> = {
  country: [{ field: 'population', ask: 'quanti abitanti ha?', unit: 'abitanti', pack: 'geografia', family: 'stima-abitanti' }, { field: 'area', ask: 'quanto è grande?', unit: 'km²', pack: 'geografia', family: 'stima-superficie' }],
  movie: [{ field: 'year', ask: 'in che anno è uscito al cinema?', unit: 'anno', pack: 'cinema', family: 'stima-anno-film' }],
  game: [{ field: 'year', ask: 'in che anno è uscito?', unit: 'anno', pack: 'videogiochi', family: 'stima-anno-gioco' }],
  console: [{ field: 'year', ask: 'in che anno è uscita?', unit: 'anno', pack: 'videogiochi', family: 'stima-anno-gioco' }],
  album: [{ field: 'year', ask: 'in che anno è uscito questo disco?', unit: 'anno', pack: 'musica', family: 'stima-anno-disco' }],
};
export function adaptEstimates(old: readonly OldEstimate[], entities: Entities, say: (n: number, unit: string) => string): Estimate[] {
  const make = (id: string, text: string, value: number, unit: string, packs: PackId[], family: string, source: string): Estimate => ({
    id, v: 1, type: 'estimate', text, family, theme: THEME_OF[packs[0]!], packs, modes: ['stima'], difficulty: 2, rule: unit === 'anno' ? 'Scrivi un anno, per esempio 1990.' : `Scrivi un numero, in ${unit}.`,
    status: 'approvata', origin: 'storico', sources: [source], value, unit, scale: unit === 'anno' ? 'linear' : 'log', tolerance: unit === 'anno' ? 40 : 1.4, note: `Il nostro dato è ${say(value, unit)}.`,
  });
  return [
    ...old.map((e) => make(`st-${e.id}`, e.text, e.value, e.unit, [PACK_OF[e.pack]!], e.id, 'archivio-elenchi')),
    ...(Object.keys(QUICK) as EntityKind[]).flatMap((kind) => entities[kind].filter((e) => e.popularity >= 55).flatMap((e) => QUICK[kind]!.flatMap((k) => {
      const value = valueOf(e, k.field);
      if (value === undefined || value < 1) return [];
      const packs: PackId[] = [e.tags.includes('ghibli') ? 'anime' : k.pack, ...(/pok[eé]mon/i.test(e.name) ? ['pokemon' as const] : [])];
      return [make(`st-${e.id}-${k.field}`, `${e.name}: ${k.ask}`, value, k.unit, packs, k.family, sourceOf(kind))];
    }))),
  ];
}
/** Cambia se cambia una voce, un peso o un numero: una sfida con un altro elenco non vale. */
export const versionOf = (questions: readonly Question[]): string =>
  hash(questions.map((q) => `${q.id}:${q.type === 'estimate' ? q.value : q.items.map((i) => `${i.id}${'weight' in i ? i.weight : 'year' in i ? i.year : 'value' in i ? i.value : ''}`).join()}${q.type === 'target' ? q.target : ''}`).join('|')).toString(36);

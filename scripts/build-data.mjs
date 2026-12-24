import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(`data-src/${f}`, root), 'utf8');
const lines = (f) => read(f).split('\n').filter((l) => l.trim() && !l.startsWith('#'));
const up = JSON.parse(read('upstream.json'));
const all = new Map();
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function add(kind, names, pop, { year, numbers, tags = [], key } = {}) {
  const [name, ...aliases] = names.split('~');
  const digit = Number(pop);
  if (!name || !(digit >= 1 && digit <= 9)) throw new Error(`Riga non valida: ${kind} ${names} ${pop}`);
  // I personaggi di opere diverse possono chiamarsi uguale (Nami, Yamato): restano voci distinte.
  const id = `${kind}:${key ?? (kind === 'character' ? `${tags[0]}-` : '') + slug(name)}`;
  const old = all.get(id);
  if (old) {
    old.tags = [...new Set([...old.tags, ...tags])];
    old.aliases = [...new Set([...old.aliases, ...aliases])];
    if (year !== undefined) old.year ??= year;
    return;
  }
  all.set(id, { id, kind, name, aliases, popularity: digit * 10 + 5, ...(year !== undefined && { year }), ...(numbers && { numbers }), tags });
}

const EU = 'AUT BEL BGR CYP HRV DNK EST FIN FRA DEU GRC IRL ITA LVA LTU LUX MLT NLD POL PRT CZE ROU SVK SVN ESP SWE HUN'.split(' ');
const NATO = 'ALB BEL BGR CAN CZE HRV DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LTU LUX MNE MKD NLD NOR POL PRT ROU SVK SVN ESP SWE TUR GBR USA'.split(' ');
const WC22 = 'QAT ECU SEN NLD GBR IRN USA ARG SAU MEX POL FRA AUS DNK TUN ESP CRI DEU JPN BEL CAN MAR HRV BRA SRB CHE CMR PRT GHA URY KOR'.split(' ');
const WC_HOSTS = 'URY ITA FRA BRA CHE SWE CHL GBR MEX DEU ARG ESP USA JPN KOR ZAF RUS QAT CAN'.split(' ');
for (const l of lines('countries.txt')) {
  const [head, pop, capital] = l.split(';');
  const iso = head.slice(0, 3);
  const c = up.countries[iso];
  const tags = [
    { Africa: 'africa', Asia: 'asia', Europe: 'europa', Americas: 'americhe', Oceania: 'oceania' }[c.region],
    c.sub === 'South America' && 'sudamerica', c.region === 'Americas' && c.sub !== 'South America' && 'centronord',
    c.borders.length === 0 && 'senza-confini', !c.sea && 'senza-mare',
    EU.includes(iso) && 'ue', NATO.includes(iso) && 'nato', WC22.includes(iso) && 'qatar2022',
    WC_HOSTS.includes(iso) && 'ospite-mondiali',
    c.borders.includes('CHN') && 'confina-cina', c.borders.includes('RUS') && 'confina-russia',
  ].filter(Boolean);
  add('country', head.slice(4), pop, { numbers: { population: c.pop, area: c.area, borders: c.borders.length }, tags, key: iso.toLowerCase() });
  // Le capitali sono un po' meno note del loro Stato.
  add('capital', capital, Math.max(1, Number(pop) - (Number(pop) > 7 ? 0 : 1)), { tags: tags.slice(0, 1).concat(tags.includes('ue') ? 'ue' : []), key: iso.toLowerCase() });
}

const FAMOUS = new Set('Venezia Pisa Siena Verona Rimini Lecce Matera Como Perugia Bergamo Cagliari Palermo Catania Siracusa Trieste Bolzano Aosta Pescara Salerno Lucca'.split(' '));
const REGIONAL = new Set("Ancona Aosta L'Aquila Bari Bologna Cagliari Campobasso Catanzaro Firenze Genova Milano Napoli Palermo Perugia Potenza Roma Torino Trento Trieste Venezia".split(' '));
const SOUTH = new Set('Campania Puglia Basilicata Calabria Sicilia Sardegna Abruzzo Molise'.split(' '));
const NORTH = new Set(["Valle d'Aosta", 'Piemonte', 'Lombardia', 'Veneto', 'Liguria', 'Emilia-Romagna', 'Trentino-Alto Adige', 'Friuli-Venezia Giulia']);
const CITY_ALIAS = { 'Reggio di Calabria': '~Reggio Calabria', "Reggio nell'Emilia": '~Reggio Emilia', Forlì: '~Forli' };
[...up.cities].sort((a, b) => b.pop - a.pop).forEach((c, i, a) => {
  let pop = 9 - Math.floor((i / a.length) * 8.99);
  if (FAMOUS.has(c.name)) pop = Math.max(pop, 7);
  if (REGIONAL.has(c.name)) pop = Math.max(pop, 6);
  add('city', c.name + (CITY_ALIAS[c.name] ?? ''), pop, {
    numbers: { population: c.pop }, tags: ['capoluogo', slug(c.region), SOUTH.has(c.region) ? 'sud' : NORTH.has(c.region) ? 'nord' : 'centro'],
  });
});

for (const l of lines('usstates.txt')) {
  const [n, k, year, pop] = l.split(';');
  add('usstate', n, pop, { year: +year, numbers: { population: k * 1000 } });
}
lines('elements.txt').forEach((l, i) => { const [n, pop] = l.split(';'); add('element', n, pop, { numbers: { z: i + 1 } }); });

const STARS = { 9: 'Pikachu Charizard Mewtwo Bulbasaur Charmander Squirtle', 8: 'Mew Blastoise Venusaur Snorlax Gengar Eevee Dragonite Gyarados Magikarp Psyduck Meowth Jigglypuff',
  7: 'Raichu Onix Lapras Ditto Alakazam Machamp Arcanine Geodude Gastly Haunter Articuno Zapdos Moltres Charmeleon Pidgey Rattata Vaporeon Jolteon Flareon Caterpie Zubat',
  6: 'Ivysaur Wartortle Pidgeot Butterfree Ninetales Vulpix Growlithe Abra Kadabra Machop Golem Ponyta Rapidash Cubone Koffing Starmie Staryu Scyther Pinsir Dratini Aerodactyl Slowpoke Diglett Ekans Porygon Kabuto',
  5: 'Beedrill Weedle Metapod Pidgeotto Arbok Sandshrew Clefairy Wigglytuff Golbat Persian Golduck Mankey Poliwag Poliwrath Machoke Bellsprout Tentacool Graveler Slowbro Magnemite Magneton Muk Grimer Voltorb Electrode Hitmonlee Hitmonchan Weezing Chansey Kangaskhan Tauros Jynx Electabuzz Magmar Omanyte Kabutops Dragonair Oddish Marowak Rhydon' };
const add2 = (k, names) => { STARS[k] += ` ${names}`; };
add2(8, 'Lucario Lugia Rayquaza Garchomp Blaziken');
add2(7, 'Totodile Cyndaquil Chikorita Tyranitar Umbreon Espeon Celebi Togepi Ho-Oh Suicune Mudkip Torchic Treecko Gardevoir Metagross Salamence Kyogre Groudon Deoxys Darkrai Dialga Palkia Giratina Arceus Piplup Chimchar Turtwig Infernape Pichu');
add2(6, 'Typhlosion Feraligatr Meganium Ampharos Mareep Scizor Heracross Wobbuffet Entei Raikou Larvitar Marill Hoothoot Sudowoodo Steelix Crobat Unown Sceptile Swampert Absol Flygon Aggron Milotic Jirachi Latios Latias Sableye Slaking Empoleon Torterra Luxray Staraptor Munchlax Gible Snivy Bidoof Weavile Leafeon Glaceon Shaymin');
add2(5, 'Quilava Croconaw Bayleef Wooper Quagsire Houndoom Skarmory Smeargle Miltank Blissey Kingdra Hitmontop Sentret Ledyba Sneasel Teddiursa Ursaring Swinub Delibird Azumarill Combusken Grovyle Marshtomp Mightyena Zigzagoon Wingull Pelipper Ralts Breloom Wailord Wailmer Torkoal Spinda Trapinch Altaria Zangoose Seviper Castform Shuppet Banette Bagon Beldum Regirock Regice Registeel Monferno Prinplup Grotle Starly Shinx Riolu Rotom Drifloon Spiritomb Magmortar Electivire Rhyperior Togekiss Gallade Uxie Mesprit Azelf Heatran Cresselia Manaphy Buneary Pachirisu');
const TYPES = { water: 'acqua', fire: 'fuoco', grass: 'erba', poison: 'veleno', normal: 'normale', flying: 'volante', psychic: 'psico', bug: 'coleottero', ground: 'terra', rock: 'roccia', electric: 'elettro', fighting: 'lotta', ghost: 'spettro', dragon: 'drago', ice: 'ghiaccio', fairy: 'folletto', steel: 'acciaio', dark: 'buio' };
for (const p of up.pokemon) {
  const hit = Object.entries(STARS).find(([, v]) => v.split(' ').includes(p.name));
  add('pokemon', p.name.replace('♀', ' femmina').replace('♂', ' maschio') + (p.name.startsWith('Nidoran') ? '~Nidoran' : ''), hit ? hit[0] : 3, { numbers: { n: p.n }, tags: [...p.types.map((t) => TYPES[t]), ...(p.types.length > 1 ? ['doppio'] : [])] });
}

let kind = '';
let tags = [];
for (const l of [...lines('lists.txt'), ...lines('lists2.txt')]) {
  if (l.startsWith('@')) { [, kind, ...tags] = l.split(' '); continue; }
  if (l.startsWith('=')) { l.slice(3).split(', ').forEach((names) => add(kind, names.trim(), l[1], { tags })); continue; }
  const [names, year, pop, extra] = l.split(';');
  const t = [...tags, ...(extra ? extra.split(' ') : [])];
  if (kind === 'mountain') add(kind, names, pop, { numbers: { height: +year }, tags: t });
  else add(kind, names, pop, { ...(year && { year: +year }), tags: t });
}

const EAST = 'Hawks Celtics Nets Hornets Bulls Cavaliers Pistons Pacers Heat Bucks Knicks Magic 76ers Raptors Wizards'.split(' ');
for (const e of all.values()) if (e.tags.includes('nba')) e.tags.push(EAST.includes(e.name.split(' ').at(-1)) ? 'est' : 'ovest');

// Due voci dello stesso tipo e della stessa lista con lo stesso nome: il giocatore non potrebbe distinguerle.
const seenNames = new Map();
for (const e of all.values()) for (const n of [e.name, ...e.aliases]) {
  const k = `${e.kind}|${slug(n)}`;
  const other = seenNames.get(k);
  if (other && other !== e && other.tags.some((t) => e.tags.includes(t) && !['animazione', 'nba', 'nfl'].includes(t))) console.warn('nome doppio:', n, other.id, e.id);
  seenNames.set(k, e);
}

const byKind = Object.groupBy([...all.values()], (e) => e.kind);
writeFileSync(new URL('src/data/entities.json', root), `{\n${Object.entries(byKind).map(([k, v]) => `"${k}":[\n${v.map((e) => JSON.stringify(e)).join(',\n')}\n]`).join(',\n')}\n}\n`);
console.log(Object.entries(byKind).map(([k, v]) => `${k} ${v.length}`).join(', '), '| totale', all.size);

// ---- Domande ----
const MIN_ANSWERS = 8;
const entities = [...all.values()];
const valueOf = (e, f) => (f === 'year' ? e.year : e.numbers?.[f]);
const matches = (e, w) => (w.tags ?? []).every((t) => e.tags.includes(t)) && !(w.not ?? []).some((t) => e.tags.includes(t))
  && (!w.initial || w.initial.toLowerCase().includes(slug(e.name)[0])) && (!w.final || slug(e.name).at(-1) === w.final.toLowerCase())
  && (!w.maxLen || slug(e.name).replace(/-/g, '').length <= w.maxLen)
  && Object.entries(w.min ?? {}).every(([f, v]) => valueOf(e, f) >= v) && Object.entries(w.max ?? {}).every(([f, v]) => valueOf(e, f) <= v);
const prompts = [];
function prompt(p, tooClever = []) {
  const answers = entities.filter((e) => e.kind === p.kind && matches(e, p.where));
  if (answers.length < MIN_ANSWERS) throw new Error(`"${p.id}": solo ${answers.length} risposte`);
  if (p.yearPhrase && answers.some((e) => e.year === undefined)) throw new Error(`"${p.id}": manca l'anno di ${answers.find((e) => e.year === undefined).name}`);
  const clever = tooClever.map((n) => {
    const e = answers.find((x) => x.name === n);
    if (!e) throw new Error(`"${p.id}": la risposta furba "${n}" non è valida`);
    return e.id;
  });
  prompts.push({ ...p, ...(answers.every((e) => e.year !== undefined) && { years: true }), ...(clever.length && { tooClever: clever }) });
}
for (const l of lines('prompts.txt')) {
  const [id, pack, text, k, t = '', opts = ''] = l.split(';');
  const where = { tags: [], not: [] };
  t.split(' ').filter(Boolean).forEach((x) => (x[0] === '-' ? where.not.push(x.slice(1)) : where.tags.push(x)));
  const p = { id, pack, text, kind: k, where };
  let clever = [];
  for (const [, key, val] of opts.matchAll(/(anno|furba|min|max|aperta)(?:=(.*?))?(?= (?:anno|furba|min|max)=| aperta|$)/g)) {
    if (key === 'anno') p.yearPhrase = val;
    if (key === 'aperta') p.open = true;
    if (key === 'furba') clever = val.split('~');
    if (key === 'min' || key === 'max') { const [f, v] = val.split(':'); where[key] = { [f]: Number(v) }; }
  }
  if (k === 'pokemon') where.max = { n: 151 };
  for (const key of ['tags', 'not']) if (!where[key].length) delete where[key];
  prompt(p, clever);
}
// ---- Domande generate ----
// Ogni base si incrocia con dei filtri. Una combinazione resta solo se ha abbastanza risposte,
// se mescola risposte famose e rare, e se non è quasi uguale a una domanda che c'è già.
const answersOf = (kind, where) => entities.filter((e) => e.kind === kind && matches(e, where));
const setsByKind = new Map();
const remember = (kind, ids) => setsByKind.set(kind, [...(setsByKind.get(kind) ?? []), new Set(ids)]);
for (const p of prompts) remember(p.kind, answersOf(p.kind, p.where).map((e) => e.id));
const merge = (a, b) => ({ ...a, ...b, ...((a.tags || b.tags) && { tags: [...(a.tags ?? []), ...(b.tags ?? [])] }), ...((a.not || b.not) && { not: [...(a.not ?? []), ...(b.not ?? [])] }),
  ...((a.min || b.min) && { min: { ...a.min, ...b.min } }), ...((a.max || b.max) && { max: { ...a.max, ...b.max } }) });
function combine(base, facet) {
  const where = merge(base.where, facet.where);
  const answers = answersOf(base.kind, where);
  if (answers.length < MIN_ANSWERS || new Set(answers.map((e) => e.popularity)).size < 4) return;
  const ids = answers.map((e) => e.id);
  const twin = (setsByKind.get(base.kind) ?? []).some((s) => {
    const both = ids.filter((i) => s.has(i)).length;
    return both / (s.size + ids.length - both) > 0.75;
  });
  if (twin) return;
  remember(base.kind, ids);
  prompts.push({
    id: `${base.id}+${facet.id}`, pack: base.pack, text: `${base.text}${facet.comma || base.text.includes(',') ? ',' : ''} ${facet.text}`, kind: base.kind, where,
    ...(base.open && { open: true }), ...(answers.every((e) => e.year !== undefined) && { years: true }),
    ...(base.tooClever?.some((i) => ids.includes(i)) && { tooClever: base.tooClever.filter((i) => ids.includes(i)) }),
  });
}
/** Lettere iniziali: da sole se bastano, sennò unite alle vicine finché ci sono abbastanza risposte. */
function initials(base, min = 9) {
  const out = [];
  let group = '';
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (!answersOf(base.kind, merge(base.where, { initial: L })).length) continue;
    group += L;
    if (answersOf(base.kind, merge(base.where, { initial: group })).length >= min) { out.push(group); group = ''; }
    else if (group.length === 3) group = '';
  }
  return out.map((g) => ({ id: `ini-${g.toLowerCase()}`, text: `che inizia per ${[...g].join(', ').replace(/, (\w)$/, ' o $1')}`, where: { initial: g } }));
}
const finals = [...'AEINORSL'].map((L) => ({ id: `fin-${L.toLowerCase()}`, text: `che finisce per ${L}`, where: { final: L } }));
const short = [5, 6].map((n) => ({ id: `max-${n}`, text: `con un nome di massimo ${n} lettere`, where: { maxLen: n } }));
/** Epoche tagliate sui dati, a numero tondo: prima, dopo e in mezzo. */
function eras(base, phrase) {
  const ys = answersOf(base.kind, base.where).map((e) => e.year).sort((a, b) => a - b);
  if (ys.length < 16 || !phrase.includes('verso il {t}')) return [];
  const step = ys.at(-1) - ys[0] > 60 ? 10 : 5;
  const cut = (q) => Math.round(ys[Math.floor(q * (ys.length - 1))] / step) * step;
  const say = (x) => phrase.replace('verso il {t}', x);
  const [a, m, b] = [cut(0.33), cut(0.5), cut(0.67)];
  const comma = /^al/.test(phrase) || ['ghibli', 'nobel'].includes(base.id);
  const out = [
    { id: `prima-${m}`, text: say(`prima del ${m}`), where: { max: { year: m - 1 } } }, { id: `dal-${m}`, text: say(`dal ${m} in poi`), where: { min: { year: m } } },
    { id: `prima-${a}`, text: say(`prima del ${a}`), where: { max: { year: a - 1 } } }, { id: `dal-${b}`, text: say(`dal ${b} in poi`), where: { min: { year: b } } },
    { id: `tra-${a}-${b}`, text: say(`tra il ${a} e il ${b}`), where: { min: { year: a }, max: { year: b } } },
  ];
  return out.map((f) => ({ ...f, comma })).filter((f) => (f.where.min?.year ?? 1) > 0 && (f.where.max?.year ?? 1) > 0);
}
const italy = all.get('country:ita').numbers;
const more = (n, t = n / 1e6) => ({ id: `pop-${t}`, text: `con più di ${t} milioni di abitanti`, where: { min: { population: n } } });
const less = (n, t = n / 1e6) => ({ id: `popmax-${t}`, text: `con meno di ${t} milioni di abitanti`, where: { max: { population: n } } });
const COUNTRY = [
  more(5e6), more(10e6), more(20e6), more(30e6), less(3e6), less(5e6), less(10e6),
  { id: 'piu-italiani', text: 'con più abitanti dell\'Italia', where: { min: { population: italy.population + 1 } } },
  { id: 'piu-italia', text: 'più grande dell\'Italia', where: { min: { area: italy.area + 1 } } },
  { id: 'meno-italia', text: 'più piccolo dell\'Italia', where: { max: { area: italy.area - 1 } } },
  { id: 'meno-sicilia', text: 'più piccolo della Sicilia', where: { max: { area: 25700 } } },
  { id: 'confini-5', text: 'che confina con almeno 5 Stati', where: { min: { borders: 5 } } }, { id: 'confini-7', text: 'che confina con almeno 7 Stati', where: { min: { borders: 7 } } },
  { id: 'confini-1', text: 'che confina con un solo Stato', where: { min: { borders: 1 }, max: { borders: 1 } } },
  { id: 'confini-2', text: 'che confina con due Stati soli', where: { min: { borders: 2 }, max: { borders: 2 } } },
  { id: 'mare', text: 'affacciato sul mare', where: { not: ['senza-mare'] } }, { id: 'no-mare', text: 'senza sbocco sul mare', where: { tags: ['senza-mare'] } },
];
const byId = (id) => { const p = prompts.find((x) => x.id === id); if (!p) throw new Error(`Base sconosciuta: ${id}`); return p; };
const cross = (base, facets) => facets.forEach((f) => combine(base, f));

for (const id of ['stati', 'africa', 'asia', 'europa', 'americhe', 'ue', 'nato', 'qatar']) cross(byId(id), COUNTRY);
for (const id of ['stati', 'africa', 'asia', 'europa', 'capitali-europa', 'capitali-africa', 'capitali-asia', 'capoluoghi', 'capoluoghi-nord', 'capoluoghi-sud', 'usa']) cross(byId(id), [...initials(byId(id)), ...finals, ...short]);
cross({ id: 'capitali', pack: 'geografia', text: 'Una capitale', kind: 'capital', where: {} }, [...initials({ kind: 'capital', where: {} }), ...finals, ...short]);
cross(byId('usa'), [more(5e6), more(8e6), less(2e6), less(4e6)]);
cross(byId('elementi'), [...initials(byId('elementi')), ...finals, ...short,
  { id: 'primi-20', text: 'con numero atomico fino a 20', where: { max: { z: 20 } } }, { id: 'primi-50', text: 'con numero atomico tra 21 e 50', where: { min: { z: 21 }, max: { z: 50 } } }, { id: 'pesanti', text: 'con numero atomico oltre 80', where: { min: { z: 81 } } }]);
const GEN = [['prima', 1, 151], ['seconda', 152, 251], ['terza', 252, 386], ['quarta', 387, 493]];
for (const [name, from, to] of GEN) {
  const base = { id: `gen-${name}`, pack: 'anime', text: `Un Pokémon della ${name} generazione`, kind: 'pokemon', where: { min: { n: from }, max: { n: to } } };
  if (from > 1) combine({ ...base, text: base.text }, { id: 'tutti', text: '', where: {} });
  cross(base, [...initials(base), ...finals.slice(0, 5), ...short, { id: 'doppio', text: 'con due tipi', where: { tags: ['doppio'] } }]);
  if (from > 1) cross(base, Object.values(TYPES).map((t) => ({ id: t, text: `di tipo ${t[0].toUpperCase()}${t.slice(1)}`, where: { tags: [t] } })));
}
for (const t of ['drago', 'spettro', 'ghiaccio', 'lotta', 'elettro', 'roccia', 'acciaio', 'buio']) {
  combine({ id: 'gen-tutte', pack: 'anime', text: 'Un Pokémon delle prime quattro generazioni', kind: 'pokemon', where: {} }, { id: t, text: `di tipo ${t[0].toUpperCase()}${t.slice(1)}`, where: { tags: [t] } });
}
for (const id of ['smash', 'lol', 'nfl', 'nba', 'onepiece', 'naruto', 'mito']) cross(byId(id), initials(byId(id)));
for (const p of [...prompts].filter((x) => x.yearPhrase)) cross(p, eras(p, p.id === 'presidenti-usa' ? 'entrato in carica verso il {t}' : p.yearPhrase));
prompts.forEach((p) => { p.text = p.text.trim(); });

if (new Set(prompts.map((p) => p.id)).size !== prompts.length) throw new Error('Id di domanda ripetuto');
writeFileSync(new URL('src/data/prompts.json', root), `[\n${prompts.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
const packs = Object.groupBy(prompts, (p) => p.pack);
console.log('domande', prompts.length, Object.entries(packs).map(([k, v]) => `${k} ${v.length}`).join(', '), '| con anno', prompts.filter((p) => p.yearPhrase).length);

// ---- Stime dirette (Jetish) e giochi (Gamedle) ----
const estimates = lines('estimates.txt').map((l) => {
  const [id, pack, text, value, unit] = l.split(';');
  if (!/^[a-z0-9-]+$/.test(id) || !pack || !text?.endsWith('?') || !(Number(value) > 0) || !unit) throw new Error(`Stima non valida: ${l}`);
  return { id: `stima-${id}`, pack, text, value: Number(value), unit };
});
if (new Set(estimates.map((e) => e.id)).size !== estimates.length) throw new Error('Id di stima ripetuto');
writeFileSync(new URL('src/data/estimates.json', root), `[\n${estimates.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
const games = lines('gamedle.txt').map((l) => {
  const [names, year, genres, platforms, developer, score, hints, emoji] = l.split(';');
  const [name, ...aliases] = names.split('~');
  const h = hints.split('|');
  const e = [...new Intl.Segmenter('it', { granularity: 'grapheme' }).segment(emoji)].map((x) => x.segment);
  if (h.length !== 6 || e.length !== 4 || !(score >= 1 && score <= 4)) throw new Error(`Gioco non valido: ${name} (${h.length} indizi, ${e.length} emoji)`);
  return { id: slug(name), name, aliases, year: +year, genres: genres.split('+'), platforms: platforms.split('+'), developer, score: +score, hints: h, emoji: e };
});
writeFileSync(new URL('src/data/gamedle.json', root), `[\n${games.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
console.log('stime', estimates.length, '| gamedle', games.length);

// ---- Party game ----
const party = {};
let deck = '';
for (const l of lines('party.txt')) {
  if (l.startsWith('@')) { deck = l.slice(2); party[deck] = []; continue; }
  const parts = l.split('|');
  const want = deck === 'sintonia' || deck === 'falso' ? 2 : 1;
  if (parts.length !== want || parts.some((x) => !x.trim())) throw new Error(`${deck}: riga non valida: ${l}`);
  party[deck].push(want === 1 ? l : parts);
}
for (const [k, v] of Object.entries(party)) {
  const keys = v.map((x) => (Array.isArray(x) ? x[0] : x));
  if (new Set(keys).size !== keys.length) throw new Error(`${k}: voce ripetuta`);
  writeFileSync(new URL(`src/data/party/${k}.json`, root), `[\n${v.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);
}
console.log('party', Object.entries(party).map(([k, v]) => `${k} ${v.length}`).join(', '));

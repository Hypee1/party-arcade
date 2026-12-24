// Fa giocare il selettore vero. Semi fissi: lo stesso mazzo dà sempre gli stessi numeri.
//   npm run quiz:simula            1.000 mix standard, 10 partite di fila per profilo, vecchie preferenze, una partita intera
//   npm run quiz:simula -- --json  gli stessi numeri da leggere con un programma
import { draw } from '../../src/core/quiz/select.ts';
import { EVERYONE, PACKS, THEMES } from '../../src/core/quiz/types.ts';
import { alternatives, maxPoints } from '../../src/core/quiz/score.ts';
import { sayNumber } from '../../src/core/quiz/numbers.ts';
import { full, main, pct, table } from './carica.mjs';

const N = 1000, day = main.sources[0].checked;
const niche = (q) => q.packs.length > 0;
const deal = (seed, profile = EVERYONE, recent = [], mode = 'mix') => draw(full, { mode, seed, profile, day, recent });

// ---- 1.000 partite standard, senza cronologia, come nella misura di prima ----
const games = Array.from({ length: N }, (_, i) => deal(`dopo-${i}`).rounds);
const turns = games.flat();
const per = (f) => games.filter(f).length;
const themesIn = (g) => new Set(g.map((r) => r.question.theme)).size;
const standard = {
  partite: N, turni: turns.length, corte: per((g) => g.length < 7),
  specialistici: turns.filter((r) => niche(r.question)).length, lettere: turns.filter((r) => /(inizia|finisce) (per|con)/i.test(r.question.text)).length,
  automatici: turns.filter((r) => r.question.origin === 'storico').length,
  famigliaRipetuta: per((g) => new Set(g.map((r) => r.question.family)).size < g.length),
  menoDi5Temi: per((g) => themesIn(g) < 5), piuDi2PerTema: per((g) => table(g, (r) => r.question.theme)[0][1] > 2),
  stessoGestoDiFila: per((g) => g.some((r, i) => i && r.gesture === g[i - 1].gesture)),
  temiPerPartita: table(games, themesIn), temi: table(turns, (r) => r.question.theme), tipi: table(turns, (r) => r.question.type), gesti: table(turns, (r) => r.gesture),
  domandeDiverseUscite: new Set(turns.map((r) => r.question.id)).size,
};
const seen = table(turns, (r) => r.question.id);
standard.piuVista = seen[0]; standard.menoVista = seen.at(-1);

// ---- Dieci partite di fila con la memoria accesa, cento volte per ogni profilo ----
const all = Object.keys(THEMES);
const profiles = {
  'per tutti': EVERYONE,
  'senza sport': { exclude: ['sport'], packs: [] },
  'senza sport, storia e tecnologia': { exclude: ['sport', 'storia', 'tecnologia'], packs: [] },
  'solo casa, cibo e amici': { exclude: all.filter((t) => !['casa', 'cibo', 'amici'].includes(t)), packs: [] },
  'per tutti più cinema e geografia': { exclude: [], packs: ['cinema', 'geografia'] },
  'per tutti con ogni pacchetto acceso': { exclude: [], packs: Object.keys(PACKS) },
};
const modes = [['mix', EVERYONE], ['coro', EVERYONE], ['fuori', EVERYONE], ['soffio', EVERYONE], ['riavvolgi', EVERYONE], ['intenditori', { exclude: [], packs: ['geografia', 'cinema', 'sport', 'cultura'], onlyPacks: true }], ['intenditori', { exclude: [], packs: ['pokemon'], onlyPacks: true }]];
function sequence(profile, mode) {
  const out = { partite: 0, turni: 0, esclusi: 0, corte: 0, famigliaRipetuta: 0, meno5Temi: 0, tornateEntro35: 0, specialistici: 0, allentato: 0 };
  for (let k = 0; k < 100; k++) {
    let recent = [];
    for (let i = 0; i < 10; i++) {
      const d = deal(`fila-${mode}-${k}-${i}`, profile, recent, mode), g = d.rounds;
      const last = new Set(recent.slice(0, 35).map((s) => s.id));
      out.partite++; out.turni += g.length;
      out.corte += d.short ? 1 : 0; out.allentato += d.relaxed.length ? 1 : 0;
      out.esclusi += g.filter(({ question: q }) => (!niche(q) && (profile.exclude.includes(q.theme) || profile.onlyPacks)) || q.packs.some((p) => !profile.packs.includes(p))).length;
      out.famigliaRipetuta += new Set(g.map((r) => r.question.family)).size < g.length ? 1 : 0;
      out.meno5Temi += themesIn(g) < 5 ? 1 : 0;
      out.tornateEntro35 += g.filter((r) => last.has(r.question.id)).length;
      out.specialistici += g.filter((r) => niche(r.question)).length;
      recent = [...g.map((r) => ({ id: r.question.id, family: r.question.family })).reverse(), ...recent];
    }
  }
  return out;
}
const byProfile = Object.fromEntries(Object.entries(profiles).map(([k, p]) => [k, sequence(p, 'mix')]));
const byMode = Object.fromEntries(modes.slice(1).map(([m, p]) => [m === 'intenditori' ? `intenditori (${p.packs.join(', ')})` : m, sequence(p, m)]));

const sample = deal('dopo-0').rounds.map(({ question: q, gesture }) => ({ gesto: gesture, domanda: q.text, massimo: maxPoints(q, gesture), migliore: q.type === 'estimate' ? sayNumber(q.value, q.unit) : alternatives(q, gesture)[0].name }));
if (process.argv.includes('--json')) { console.log(JSON.stringify({ mazzo: main.version, standard, byProfile, byMode, sample }, null, 1)); process.exit(0); }
console.log(`Mazzo ${main.version}\n\n${N} mix standard (${standard.turni} turni)`);
for (const [k, v] of Object.entries(standard).slice(2)) console.log(`  ${k}: ${Array.isArray(v?.[0]) ? v.map(([a, n]) => `${a} ${n}`).join(', ') : v}`);
console.log(`  quota specialistici ${pct(standard.specialistici, standard.turni)}, automatici ${pct(standard.automatici, standard.turni)}`);
console.log('\n100 serie da 10 partite con memoria');
console.table({ ...byProfile, ...byMode });
console.log('Una partita (seme dopo-0)');
sample.forEach((r, i) => console.log(`  ${i + 1}. [${r.gesto}] ${r.domanda}  →  ${r.migliore}, ${r.massimo}`));
const broken = standard.specialistici + standard.famigliaRipetuta + standard.menoDi5Temi + standard.corte + standard.stessoGestoDiFila + Object.values({ ...byProfile, ...byMode }).reduce((a, x) => a + x.esclusi, 0);
console.log(broken ? `Violazioni: ${broken}` : 'Nessuna violazione.');
process.exit(broken ? 1 : 0);

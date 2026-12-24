// Rifà la fotografia della 0.6.0: prende selettore e domande da Git, non dalla cartella, quindi funziona anche dopo la revisione.
//   node scripts/quiz/prima.mjs [riferimento]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REF = process.argv[2] ?? 'c375de3';
const show = (p) => execFileSync('git', ['show', `${REF}:${p}`], { encoding: 'utf8', maxBuffer: 5e7, cwd: new URL('../../', import.meta.url).pathname });
const dir = mkdtempSync(join(tmpdir(), 'prima-'));
try {
  writeFileSync(join(dir, 'random.ts'), show('src/core/random.ts'));
  // Serve solo la funzione che sceglie: il resto del file parla con il browser.
  const local = show('src/core/questions/local.ts');
  const body = local.slice(local.indexOf('/**\n * Prima si alternano'), local.indexOf('export function createLocalProvider'));
  writeFileSync(join(dir, 'scelta.ts'), `import { shuffle } from './random.ts';\ntype Rng = () => number; type Prompt = any; type PromptQuery = any; type PackId = string; type EntityKind = string;\n${body}`);
  const { choosePrompts } = await import(pathToFileURL(join(dir, 'scelta.ts')));
  const { seeded } = await import('../../src/core/quiz/rng.ts');
  const prompts = JSON.parse(show('src/data/prompts.json'));
  const lines = show('data-src/prompts.txt').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  const letters = (p) => p.where.initial || p.where.final || p.where.maxLen;
  const poke = (p) => /pok[eé]mon/i.test(p.text);
  const base = (p) => p.id.split('+')[0];
  const niche = (p) => ['anime', 'gaming'].includes(p.pack) || poke(p);
  const count = (list, f) => list.filter(f).length;
  const table = (list, f) => Object.entries(Object.groupBy(list, f)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]);
  const packs = ['geografia', 'cinema', 'sport', 'gaming', 'anime', 'cultura'];
  console.log(JSON.stringify({
    riferimento: REF, righeEditoriali: lines.length, voci: prompts.length, automatiche: count(prompts, (p) => p.id.includes('+')),
    basi: new Set(prompts.map(base)).size, pacchetti: table(prompts, (p) => p.pack), pokemon: count(prompts, poke), lettere: count(prompts, letters), lettereEPokemon: count(prompts, (p) => letters(p) && poke(p)),
  }, null, 1));
  const N = 1000, COUNT = 7;
  const played = [];
  let withNiche = 0, withLetters = 0, sameBase = 0, sameTheme3 = 0;
  for (let i = 0; i < N; i++) {
    const run = choosePrompts(prompts, { packs, count: COUNT, recentIds: [] }, seeded(`prima-${i}`));
    played.push(...run);
    if (run.some(niche)) withNiche++;
    if (run.some(letters)) withLetters++;
    if (new Set(run.map(base)).size < run.length) sameBase++;
  }
  const pct = (n, d) => `${(100 * n / d).toFixed(1)}%`;
  console.log(JSON.stringify({
    partite: N, turni: played.length, automatiche: pct(count(played, (p) => p.id.includes('+')), played.length), specialistiche: pct(count(played, niche), played.length), lettere: pct(count(played, letters), played.length),
    partiteConSpecialistiche: pct(withNiche, N), partiteConLettere: pct(withLetters, N), partiteConStessaBase: pct(sameBase, N), sceneQuotidiane: 0,
    pacchetti: table(played, (p) => p.pack), esempio: choosePrompts(prompts, { packs, count: COUNT, recentIds: [] }, seeded('prima-0')).map((p) => p.text),
  }, null, 1));
} finally { rmSync(dir, { recursive: true, force: true }); }

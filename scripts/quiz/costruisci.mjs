// Compila il mazzo in una cartella temporanea, lo controlla e solo se è tutto a posto lo promuove.
//   node scripts/quiz/costruisci.mjs               compila e promuove
//   node scripts/quiz/costruisci.mjs --prova       compila e dice che cosa non va, senza toccare il mazzo
//   node scripts/quiz/costruisci.mjs --ripristina  rimette il mazzo precedente
import { copyFileSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compile } from './compila.ts';

const root = new URL('../../', import.meta.url);
const at = (p) => new URL(p, root).pathname;
const LIVE = at('src/data/quiz/mazzo.json'), OLD = at('data-src/archivio/mazzo-precedente.json');
const version = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).version : null);
mkdirSync(at('src/data/quiz'), { recursive: true });
mkdirSync(at('data-src/archivio'), { recursive: true });

if (process.argv.includes('--ripristina')) {
  if (!existsSync(OLD)) throw new Error('Non c\'è un mazzo precedente');
  const now = readFileSync(LIVE);
  copyFileSync(OLD, LIVE);
  writeFileSync(OLD, now);
  console.log('quiz: rimesso il mazzo', version(LIVE), '| quello di prima resta da parte');
  process.exit(0);
}

const text = (name) => ({ name, text: readFileSync(at(`data-src/quiz/${name}`), 'utf8') });
const checked = /controllata il (\d{4}-\d{2}-\d{2})/.exec(text('fatti.txt').text)[1];
const { deck, rejected } = compile([text('scene.txt'), text('fatti.txt')], checked);
const line = (x) => JSON.stringify(x);
const out = `{"version":${line(deck.version)},"sources":[\n${deck.sources.map(line).join(',\n')}\n],"questions":[\n${deck.questions.map(line).join(',\n')}\n]}\n`;
const dir = mkdtempSync(join(tmpdir(), 'mazzo-'));
try {
  const candidate = join(dir, 'mazzo.json');
  writeFileSync(candidate, out);
  for (const r of rejected) console.log(`✗ ${r.id}\n   ${r.why.join('\n   ')}`);
  const count = Object.groupBy(deck.questions, (q) => q.type);
  console.log(`quiz: ${deck.questions.length} approvate, ${rejected.length} fuori |`, Object.entries(count).map(([k, v]) => `${k} ${v.length}`).join(', '), `| temi ${new Set(deck.questions.map((q) => q.theme)).size}, famiglie ${new Set(deck.questions.map((q) => q.family)).size} | mazzo ${deck.version}`);
  if (process.argv.includes('--prova')) process.exit(rejected.length ? 1 : 0);
  // Una domanda bocciata ferma tutto: meglio il mazzo di ieri che uno con un buco di cui nessuno si è accorto.
  if (rejected.length) { console.error('Mazzo non promosso: correggi le domande qui sopra o toglile.'); process.exit(1); }
  JSON.parse(readFileSync(candidate, 'utf8'));
  if (version(LIVE) !== deck.version) {
    if (existsSync(LIVE)) copyFileSync(LIVE, OLD);
    copyFileSync(candidate, `${LIVE}.nuovo`);
    renameSync(`${LIVE}.nuovo`, LIVE);
  }
} finally { rmSync(dir, { recursive: true, force: true }); }

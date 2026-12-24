// A · Redazione: chiede a Gemini qualche scena e la salva come bozza. Si lancia a mano, mai dalla build.
//   npm run quiz:genera -- casa 3             serve GEMINI_API_KEY e GEMINI_MODEL nell'ambiente
//   npm run quiz:genera -- casa 1 --simula    senza rete e senza chiave, per provare il giro
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { THEMES } from '../../src/core/quiz/types.ts';
import { judge, readDrafts } from './compila.ts';
import { AUTHOR, PROMPT_VERSION, authorAsk, gemini, readScenes, sceneToText, simulated } from './gemini.ts';

const root = new URL('../../', import.meta.url);
const args = process.argv.slice(2), fake = args.includes('--simula');
const [theme, n = '2'] = args.filter((a) => !a.startsWith('--'));
const count = Math.min(5, Math.max(1, Number(n) || 2));
if (!(theme in THEMES)) { console.error(`Scegli un tema: ${Object.keys(THEMES).join(', ')}`); process.exit(1); }
const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = process.env;
if (!fake && (!key || !model)) { console.error('Mancano GEMINI_API_KEY e GEMINI_MODEL. Per provare senza: aggiungi --simula'); process.exit(1); }

const scenes = readFileSync(new URL('data-src/quiz/scene.txt', root), 'utf8');
const all = readDrafts(scenes, 'scene.txt').map((d) => d.question);
let call = simulated;
if (!fake) { const g = gemini(key, model); await g.check(); call = g.call; }
// Parte solo questo: tema, vincoli, due testi già pubblici e i nomi dei gesti già usati.
const found = readScenes(await call(authorAsk(theme, count, all.slice(0, 2).map((q) => q.text), all.filter((q) => q.theme === theme).map((q) => q.family))));

const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const name = `${fake ? 'simulata' : 'gemini'}-${theme}-${stamp}.txt`;
const text = `// Bozza non giocabile. Origine: ${fake ? 'simulatore' : `Gemini, modello ${model}`}. Istruzione ${PROMPT_VERSION} (${AUTHOR.length} caratteri). ${new Date().toISOString()}\n// I voti sono a zero apposta: li mette chi rilegge. Per approvarla spostala in data-src/quiz/scene.txt\n\n${found.map((s) => sceneToText(s, theme)).join('\n')}`;
mkdirSync(new URL('data-src/bozze/', root), { recursive: true });
writeFileSync(new URL(`data-src/bozze/${name}`, root), text);
const taken = new Set(all.map((q) => q.id)), texts = new Set(all.map((q) => q.text.toLowerCase()));
for (const d of readDrafts(text, name)) {
  const why = judge(d, new Map()).filter((w) => !w.startsWith('voto editoriale'));
  if (taken.has(d.question.id) || texts.has(d.question.text.toLowerCase())) why.push('esiste già nel mazzo');
  console.log(`${why.length ? '✗' : '✓'} ${d.question.id}: ${d.question.text}${why.map((w) => `\n   ${w}`).join('')}`);
}
console.log(`Salvata in data-src/bozze/${name}. Adesso rileggila tu, poi se vuoi: npm run quiz:revisiona -- data-src/bozze/${name}${fake ? ' --simula' : ''}`);

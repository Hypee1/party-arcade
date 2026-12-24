// B · Revisione: una richiesta nuova, che vede solo la domanda. Non approva niente: scrive un parere accanto alla bozza.
//   npm run quiz:revisiona -- data-src/bozze/<file>.txt [--simula]
import { readFileSync, writeFileSync } from 'node:fs';
import { readDrafts, readSources } from './compila.ts';
import { gemini, readReview, reviewAsk, simulated, votesOf } from './gemini.ts';

const args = process.argv.slice(2), fake = args.includes('--simula'), file = args.find((a) => !a.startsWith('--'));
if (!file?.endsWith('.txt')) { console.error('Uso: npm run quiz:revisiona -- data-src/bozze/<file>.txt [--simula]'); process.exit(1); }
const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = process.env;
if (!fake && (!key || !model)) { console.error('Mancano GEMINI_API_KEY e GEMINI_MODEL. Per provare senza: aggiungi --simula'); process.exit(1); }
let call = simulated;
if (!fake) { const g = gemini(key, model); await g.check(); call = g.call; }

const text = readFileSync(file, 'utf8');
const facts = readFileSync(new URL('../../data-src/quiz/fatti.txt', import.meta.url), 'utf8');
const sources = new Map(readSources(facts, '').map((s) => [s.id, s]));
const out = [];
for (const { question: q } of readDrafts(text, file)) {
  // I numeri che il revisore può usare sono quelli già letti alla fonte, mai quelli che ricorda lui.
  const known = q.type === 'survey' ? [] : q.sources.map((id) => ({ fonte: sources.get(id)?.publisher ?? id, letto: sources.get(id)?.read ?? '', dati: q.type === 'estimate' ? [{ valore: q.value, unita: q.unit }] : q.items.map((i) => ({ nome: i.name, valore: i.year ?? i.value })) }));
  try {
    const r = readReview(await call(reviewAsk(q, known)));
    out.push({ id: q.id, voti: votesOf(r), ...r });
    console.log(`${q.id}: ${r.decision}, voti ${votesOf(r)}${[...r.reasons, ...r.missing.map((m) => `manca: ${m}`), ...r.unverified.map((m) => `da verificare: ${m}`)].map((x) => `\n   ${x}`).join('')}`);
  } catch (e) { console.log(`${q.id}: niente parere (${e.message}). La bozza resta com'è.`); }
}
const to = file.replace(/\.txt$/, '.revisione.json');
writeFileSync(to, `${JSON.stringify({ origine: fake ? 'simulatore' : `Gemini, modello ${model}`, nota: 'Parere di un modello, non una fonte e non un\'approvazione.', pareri: out }, null, 1)}\n`);
console.log(`Parere in ${to}`);

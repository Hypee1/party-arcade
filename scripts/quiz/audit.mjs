// Fotografia del catalogo e delle fonti. Esce con errore se una domanda è difettosa o una fonte è scaduta.
//   npm run quiz:audit                 senza rete
//   npm run quiz:audit -- --rete       prova anche ad aprire ogni indirizzo (non controlla che il numero sia ancora quello)
import { defects, expiredOn, wordsIn } from '../../src/core/quiz/rules.ts';
import { romeDay } from '../../src/core/quiz/select.ts';
import { GESTURES } from '../../src/core/quiz/rules.ts';
import { count, full, main, pct, table } from './carica.mjs';

const day = romeDay(Date.now());
const q = main.questions, sources = new Map(full.sources.map((s) => [s.id, s]));
const show = (name, rows) => console.log(`${name}: ${rows.map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(`Mazzo ${main.version}: ${q.length} domande per tutti, ${new Set(q.map((x) => x.family)).size} famiglie. Con i pacchetti: ${full.questions.length}`);
show('tipi', table(q, (x) => x.type));
show('temi', table(q, (x) => x.theme));
show('gesti', [...new Set(Object.values(GESTURES).flat())].map((g) => [g, count(q, (x) => x.modes.includes(g))]));
const facts = q.filter((x) => x.type !== 'survey');
console.log(`fonti: ${count(facts, (x) => x.sources.length > 0)} domande con un dato su ${facts.length} hanno una fonte (${pct(count(facts, (x) => x.sources.length), facts.length)}). Le ${q.length - facts.length} scene sono giudizi di chi scrive e non ne hanno.`);
show('fonti lette come', table(main.sources, (s) => s.how));
console.log(`parole: in media ${(q.reduce((a, x) => a + wordsIn(x.text), 0) / q.length).toFixed(1)}, al massimo ${Math.max(...q.map((x) => wordsIn(x.text)))}`);

const bad = full.questions.map((x) => [x.id, defects(x, sources)]).filter(([, d]) => d.length);
for (const [id, d] of bad) console.log(`✗ ${id}: ${d.join('; ')}`);
const late = expiredOn(main.sources, day);
for (const id of late) console.log(`✗ fonte scaduta: ${id}. Domande ferme: ${q.filter((x) => x.sources.includes(id)).map((x) => x.id).join(', ')}`);
const soon = main.sources.filter((s) => s.expires && !late.has(s.id)).sort((a, b) => a.expires.localeCompare(b.expires));
if (soon.length) console.log(`da ricontrollare: ${soon.slice(0, 5).map((s) => `${s.id} entro il ${s.expires}`).join(', ')}`);
if (process.argv.includes('--rete')) {
  for (const s of main.sources.filter((x) => x.how === 'pagina')) {
    const r = await fetch(s.url, { method: 'GET', headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) }).then((x) => x.status, (e) => e.name);
    if (r !== 200) console.log(`? ${s.id}: ${r}`);
  }
}
console.log(bad.length || late.size ? `Problemi: ${bad.length + late.size}` : 'Nessun difetto.');
process.exit(bad.length || late.size ? 1 : 0);

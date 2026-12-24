import { useState } from 'react';
import { loadReports, addReport } from '../../core/quiz/store';
import { itemOf, type Turn } from '../../core/quiz/run';
import { alternatives, BAND_NAMES, pointsFor, rank } from '../../core/quiz/score';
import { sayGap, sayNumber } from '../../core/quiz/numbers';
import type { Picked } from '../../core/quiz/select';
import type { Band, Item, Question, Source } from '../../core/quiz/types';
import { Level } from '../../core/ui/Vinyl';

const HOW: Record<Source['how'], string> = { pagina: 'controllata il', ricerca: 'letta in un motore di ricerca il', calcolo: 'calcolo fatto il', archivio: 'archivio della versione vecchia, visto il' };
const day = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('it', { day: 'numeric', month: 'long', year: 'numeric' });

/** Quanto è comune una risposta, da 1 a 5. Per gli elenchi si guarda il posto in classifica, solo dentro questa domanda. */
export function popularity(q: Question, i: Item): Band | null {
  if ('band' in i) return i.band;
  return q.type === 'category' && 'weight' in i ? Math.round(5 - 4 * rank(q.items.map((x) => -x.weight), -i.weight)) as Band : null;
}
const factOf = (q: Question, i: Item): string | null => ('year' in i ? sayNumber(i.year, 'anno') : 'value' in i && q.type === 'target' ? sayNumber(i.value, q.unit) : null);
const reasonOf = (q: Question, i: Item): string => {
  const p = popularity(q, i);
  return i.why ?? factOf(q, i) ?? (p ? `${BAND_NAMES[p]}.` : '');
};

function YearLine({ q, mine, best }: { q: Extract<Question, { type: 'timeline' }>; mine?: Item; best: Item }) {
  const years = q.items.map((i) => i.year), from = Math.min(...years), to = Math.max(...years);
  const at = (i: Item) => (100 * ((i as { year: number }).year - from)) / (to - from);
  const say = (n: number) => sayNumber(n, 'anno');
  return (
    <div className="mt-4">
      <div className="relative mx-2 h-5" aria-hidden="true">
        <span className="absolute inset-x-0 top-2 h-1 rounded-full bg-night/25" />
        {years.map((y, i) => <span key={i} className="absolute top-1 h-3 w-px bg-night/40" style={{ left: `${(100 * (y - from)) / (to - from)}%` }} />)}
        <span className="absolute top-0 size-5 -translate-x-1/2 rotate-45 border-2 border-night bg-hot" style={{ left: `${at(best)}%` }} />
        {mine && <span className="absolute top-0 size-5 -translate-x-1/2 rounded-full border-2 border-night bg-night" style={{ left: `${at(mine)}%` }} />}
      </div>
      <p className="mt-1 flex justify-between font-semibold tabular-nums"><span>{say(from)}</span><span>{say(to)}</span></p>
      <p className="text-dim">{mine && <>● la tua, {say((mine as { year: number }).year)} </>}◆ l'estremo cercato, {say((best as { year: number }).year)}</p>
    </div>
  );
}

const Row = ({ k, v, strong = false }: { k: string; v: string; strong?: boolean }) => (
  <div className="flex items-baseline justify-between gap-4 py-1.5"><dt className="text-dim">{k}</dt><dd className={`text-right tabular-nums ${strong ? 'text-lg font-bold' : 'font-semibold'}`}>{v}</dd></div>
);

export function Ticket({ picked: { question: q, gesture }, turn: t, sources, deck }: { picked: Picked; turn: Turn; sources: readonly Source[]; deck: string }) {
  const mine = t.itemId ? itemOf(q, t.itemId) : undefined;
  const others = alternatives(q, gesture, t.itemId);
  const best = mine && t.points === t.max ? mine : others[0];
  const [sent, setSent] = useState(() => loadReports().some((r) => r.question === q.id && r.input === t.input));
  const level = mine && popularity(q, mine);
  const title = mine ? mine.name : t.value !== undefined && q.type === 'estimate' ? sayNumber(t.value, q.unit) : t.outcome === 'neutral' ? t.input : t.outcome === 'timeout' ? 'Tempo scaduto' : 'Passo';
  const why = mine ? reasonOf(q, mine) : t.outcome === 'neutral' ? 'Non è nel mazzo e ne hai garantito tu: vale una via di mezzo, e la partita non fa record.' : t.outcome === 'timeout' ? 'Capita. Ecco che cosa funzionava.' : t.outcome === 'pass' ? 'Nessun problema. Ecco che cosa funzionava.' : '';
  return (
    <article className="ticket text-night" aria-live="polite">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {t.read && t.input && <p className="text-dim">Hai scritto «{t.input}», ho letto</p>}
          <h2 className="font-display text-2xl leading-tight font-black break-words">{title}</h2>
        </div>
        <p className="shrink-0 text-right"><span className="block font-display text-4xl leading-none font-black tabular-nums">{t.points}</span><span className="text-dim">su {t.max}</span></p>
      </header>
      {why && <p className="mt-2 text-lg leading-snug">{why}</p>}
      {level && (
        <p className="mt-3 flex items-center gap-3"><Level value={level} /><span><span className="block font-semibold">{BAND_NAMES[level]}</span><span className="text-dim">Popolarità stimata</span></span></p>
      )}
      {q.type === 'timeline' && best && <YearLine q={q} mine={mine} best={best} />}
      {q.type === 'target' && (
        <dl className="mt-3 divide-y divide-night/15">
          {mine && <Row k={`${mine.name}, ${q.metric}`} v={sayNumber((mine as { value: number }).value, q.unit)} strong />}
          <Row k="Bersaglio" v={sayNumber(q.target, q.unit)} />
          {mine && <Row k="Scarto" v={sayGap((mine as { value: number }).value, q.target, q.unit)} strong />}
        </dl>
      )}
      {q.type === 'estimate' && (
        <>
          <dl className="mt-3 divide-y divide-night/15">
            <Row k="Valore vero" v={sayNumber(q.value, q.unit)} strong />
            {t.value !== undefined && <Row k="Scarto" v={sayGap(t.value, q.value, q.unit)} strong />}
          </dl>
          <p className="mt-2 text-lg leading-snug">{q.note}</p>
        </>
      )}
      <hr className="perforation" />
      {others.length > 0 && (
        <>
          <h3 className="font-bold">{t.points === t.max ? 'Potevi dire anche' : 'Funzionavano anche'}</h3>
          <ul className="mt-1 divide-y divide-night/15">
            {others.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0"><span className="font-bold break-words">{i.name}</span> <span className="block leading-snug text-dim">{reasonOf(q, i)}</span></span>
                <span className="shrink-0 font-bold tabular-nums">{pointsFor(q, gesture, { id: i.id })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {q.gem && <p className="mt-3 rounded-xl bg-hot/45 p-3 leading-snug"><b>Chicca.</b> {q.gem}</p>}
      <details className="mt-3 text-dim">
        <summary className="min-h-11 py-2 font-semibold">{q.sources.length ? 'Fonte e regola' : 'Come si valuta'}</summary>
        <p>{q.rule}</p>
        {q.type === 'timeline' && <p className="mt-2">Conta: {q.scope}.</p>}
        {q.type === 'survey' && <p className="mt-2">Le fasce sono una stima di chi ha scritto la domanda, non un sondaggio.</p>}
        <ul className="mt-2 space-y-2">
          {q.sources.slice(0, 4).map((id) => sources.find((s) => s.id === id)).filter((s) => s !== undefined).map((s) => (
            <li key={s.id}><a className="font-semibold underline" href={s.url} target="_blank" rel="noreferrer">{s.publisher}</a>: {s.read}. Dato: {s.dataDate}; {HOW[s.how]} {day(s.checked)}.{s.license && ` ${s.license}.`}</li>
          ))}
        </ul>
        {q.sources.length > 4 && <p className="mt-2">E altre {q.sources.length - 4} pagine, elencate nel mazzo.</p>}
        {sent ? <p role="status" className="mt-3 font-semibold text-night">Segnata. La trovi in Statistiche, da copiare e mandare.</p> : (
          <button type="button" className="mt-3 min-h-11 rounded-xl border-2 border-night px-4 font-semibold text-night" onClick={() => { addReport({ question: q.id, text: q.text, input: t.input, deck, at: Date.now() }); setSent(true); }}>Non sono d'accordo: segnala</button>
        )}
      </details>
    </article>
  );
}

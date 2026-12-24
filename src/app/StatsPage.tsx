import { BackBar } from '../core/party/party';
import { dayStreak, getStats } from '../core/storage/stats';
import { Button, Screen } from '../core/ui/ui';
import { recordLabel } from '../core/quiz/run';
import { clearReports, loadReports } from '../core/quiz/store';
import { GAMES, RETIRED } from '../games/registry';
import { useState } from 'react';
import { Mascot } from './Mascot';


/** Nei quiz il record è una percentuale del massimo. Senza fine si contano i punti. */
const percent = (mode: string) => (mode.includes('senza-fine') ? '' : '%');

function Reports() {
  const [list, setList] = useState(loadReports);
  const [copied, setCopied] = useState(false);
  if (!list.length) return null;
  const text = list.map((r) => `${r.text}\n  risposta: ${r.input || '(nessuna)'} [${r.question}, mazzo ${r.deck}]`).join('\n');
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-bold">Le tue segnalazioni</h2>
      <p className="mt-1 text-dust">Sono solo su questo telefono. Copiale e mandale a chi cura le domande: da sole non cambiano niente.</p>
      <ul className="mt-2 divide-y divide-ash">{list.slice(0, 20).map((r) => <li key={r.question + r.input} className="py-2.5"><span className="block leading-snug text-dust">{r.text}</span><span className="font-semibold break-words">{r.input || 'Domanda contestata'}</span></li>)}</ul>
      <div className="mt-3 space-y-2">
        <Button tone="quiet" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true), () => {}); }}>{copied ? 'Copiate' : 'Copia tutte'}</Button>
        <Button tone="ghost" onClick={() => { clearReports(); setList([]); }}>Cancella l'elenco</Button>
      </div>
    </section>
  );
}

export function StatsPage({ onExit }: { onExit: () => void }) {
  const stats = getStats();
  const streak = dayStreak(stats.days, Date.now());
  const plays = Object.values(stats.modes).reduce((s, m) => s + m.plays, 0);
  const tiles = [
    { label: 'Partite', value: plays }, { label: 'Giorni di fila', value: streak.current }, { label: 'Serie migliore', value: streak.best },
  ];
  const games = GAMES.map((g) => ({ g, modes: (g.section === 'quiz' ? Object.keys(stats.modes).filter((k) => k.startsWith(`${g.id}/`)).map((k) => k.slice(g.id.length + 1)).map((m) => [m, recordLabel(m)] as const) : Object.entries(g.modes)).flatMap(([id, label]) => { const m = stats.modes[`${g.id}/${id}`]; return m ? [{ id, label, m }] : []; }) })).filter((x) => x.modes.length);
  const old = RETIRED.flatMap((g) => Object.entries(g.modes).flatMap(([id, label]) => { const m = stats.modes[`${g.id}/${id}`]; return m ? [{ key: `${g.id}/${id}`, label: g.title === label ? label : `${g.title}, ${label.toLowerCase()}`, unit: g.unit, m }] : []; }));
  return (
    <div className="bg-night text-cream">
      <Screen top={<BackBar onExit={onExit} />}>
        <h1 className="font-display text-3xl font-black">Statistiche</h1>
        <dl className="mt-5 grid grid-cols-3 gap-2">
          {tiles.map((t) => <div key={t.label} className="flex flex-col-reverse justify-end rounded-2xl bg-coal p-3"><dt className="text-dust">{t.label}</dt><dd className="font-display text-3xl font-black">{t.value.toLocaleString('it')}</dd></div>)}
        </dl>
        {!games.length && !old.length && <p className="mt-6 text-lg text-dust">Ancora niente. Gioca una partita e qui compaiono record e serie.</p>}
        {games.map(({ g, modes }) => (
          <section key={g.id} className="mt-7">
            <h2 className="flex items-center gap-3 font-display text-lg font-bold"><span className="rounded-xl p-1.5" style={{ background: g.theme.hot }}><Mascot id={g.id} className="size-8" /></span>{g.title}</h2>
            <ul className="mt-2 divide-y divide-ash">
              {modes.map(({ id, label, m }) => (
                <li key={id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span><span className="block font-semibold">{label}</span><span className="text-dust">{m.plays} {m.plays === 1 ? 'partita' : 'partite'}{g.section === 'quiz' && `, media ${Math.round(m.total / m.plays).toLocaleString('it')}${percent(id)}`}</span></span>
                  {g.section !== 'party' && id !== 'amichevole' && id !== 'intenditori-amichevole' && <span className="text-right">{g.id === 'gamedle'
                    ? <><span className="block text-xl font-bold tabular-nums">{m.streak} di fila</span><span className="text-dust">migliore {m.bestStreak}, vinte {m.wins}</span></>
                    : <><span className="block text-xl font-bold tabular-nums">{m.best.toLocaleString('it')}{percent(id)}</span><span className="text-dust">record</span></>}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {old.length > 0 && (
          <section className="mt-8">
            <h2 className="font-display text-lg font-bold">Record storici</h2>
            <p className="mt-1 text-dust">Fatti con le regole di prima. Restano qui, ma non si confrontano con quelli nuovi.</p>
            <ul className="mt-2 divide-y divide-ash">
              {old.map(({ key, label, unit, m }) => <li key={key} className="flex items-baseline justify-between gap-3 py-2.5"><span><span className="block font-semibold">{label}</span><span className="text-dust">{m.plays} {m.plays === 1 ? 'partita' : 'partite'}</span></span><span className="text-xl font-bold tabular-nums">{m.best.toLocaleString('it')}{unit}</span></li>)}
            </ul>
          </section>
        )}
        <Reports />
        <p className="mt-8 text-dust">Resta tutto su questo telefono. Se disinstalli l'app, si perde.</p>
        <details className="mt-6 text-dust">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Da dove vengono i dati</summary>
          <p>Stati: progetto countries di mledoze (licenza ODbL). Popolazioni: Banca Mondiale. Comuni: Istat, censimento 2011. Pokémon: PokeAPI. Le domande per tutti hanno la fonte sul biglietto, con la data del controllo: in gran parte Wikipedia in italiano (CC BY-SA 4.0), poi BCE, NASA, Unione europea, Banca Mondiale. I pacchetti per appassionati vengono dagli elenchi delle versioni precedenti, compilati a mano e non riletti voce per voce.</p>
          <p className="mt-2">Titoli, personaggi e marchi appartengono ai rispettivi proprietari. Questo è un progetto amatoriale.</p>
        </details>
      </Screen>
    </div>
  );
}

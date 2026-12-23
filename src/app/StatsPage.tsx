import { BackBar } from '../core/party/party';
import { dayStreak, getStats } from '../core/storage/stats';
import { Screen } from '../core/ui/ui';
import { GAMES } from '../games/registry';
import { Mascot } from './Mascot';

const UNIT: Record<string, string> = { krillion: ' m', jetish: ' m' };

export function StatsPage({ onExit }: { onExit: () => void }) {
  const stats = getStats();
  const streak = dayStreak(stats.days, Date.now());
  const plays = Object.values(stats.modes).reduce((s, m) => s + m.plays, 0);
  const tiles = [
    { label: 'Partite', value: plays }, { label: 'Giorni di fila', value: streak.current }, { label: 'Serie migliore', value: streak.best },
  ];
  const games = GAMES.map((g) => ({ g, modes: Object.entries(g.modes).flatMap(([id, label]) => { const m = stats.modes[`${g.id}/${id}`]; return m ? [{ id, label, m }] : []; }) })).filter((x) => x.modes.length);
  return (
    <div className="bg-night text-cream">
      <Screen top={<BackBar onExit={onExit} />}>
        <h1 className="font-display text-3xl font-black">Statistiche</h1>
        <dl className="mt-5 grid grid-cols-3 gap-2">
          {tiles.map((t) => <div key={t.label} className="flex flex-col-reverse justify-end rounded-2xl bg-coal p-3"><dt className="text-sm text-dust">{t.label}</dt><dd className="font-display text-3xl font-black">{t.value.toLocaleString('it')}</dd></div>)}
        </dl>
        {!games.length && <p className="mt-6 text-lg text-dust">Ancora niente. Gioca una partita e qui compaiono record e serie.</p>}
        {games.map(({ g, modes }) => (
          <section key={g.id} className="mt-7">
            <h2 className="flex items-center gap-3 font-display text-lg font-bold"><span className="rounded-xl p-1.5" style={{ background: g.theme.hot }}><Mascot id={g.id} className="size-8" /></span>{g.title}</h2>
            <ul className="mt-2 divide-y divide-ash">
              {modes.map(({ id, label, m }) => (
                <li key={id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span><span className="block font-semibold">{label}</span><span className="text-sm text-dust">{m.plays} {m.plays === 1 ? 'partita' : 'partite'}{g.section === 'solo' && `, media ${Math.round(m.total / m.plays).toLocaleString('it')}`}</span></span>
                  {g.section === 'solo' && <span className="text-right">{g.id === 'gamedle'
                    ? <><span className="block text-xl font-bold tabular-nums">{m.streak} di fila</span><span className="text-sm text-dust">migliore {m.bestStreak}, vinte {m.wins}</span></>
                    : <><span className="block text-xl font-bold tabular-nums">{m.best.toLocaleString('it')}{UNIT[g.id]}</span><span className="text-sm text-dust">record</span></>}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-8 text-sm text-dust">Resta tutto su questo telefono. Se disinstalli l'app, si perde.</p>
        <details className="mt-6 text-sm text-dust">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Da dove vengono i dati</summary>
          <p>Stati: progetto countries di mledoze (licenza ODbL). Popolazioni: Banca Mondiale. Comuni: Istat, censimento 2011. Pokémon: PokeAPI. Il resto è compilato a mano: se trovi un errore, segnalalo.</p>
          <p className="mt-2">Titoli, personaggi e marchi appartengono ai rispettivi proprietari. Questo è un progetto amatoriale.</p>
        </details>
      </Screen>
    </div>
  );
}

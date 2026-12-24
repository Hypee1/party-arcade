import { useState } from 'react';
import { romeDay } from '../core/quiz/select';
import { loadDaily, loadProfile, loadSession, saveProfile } from '../core/quiz/store';
import { dayStreak, getStats } from '../core/storage/stats';
import { storageFor } from '../core/storage/storage';
import { Segmented } from '../core/ui/ui';
import { Vinyl } from '../core/ui/Vinyl';
import { FilterSheet, profileLabel } from '../games/quiz/Filters';
import { GAMES } from '../games/registry';
import type { GameModule } from '../games/types';
import { InstallCard } from './InstallCard';
import { Mascot } from './Mascot';

const store = storageFor('home');
type Side = 'solo' | 'gruppo';
const GROUPS = [{ id: 'tutti', label: 'Tutti', n: 0 }, { id: 'due', label: 'In 2', n: 2 }, { id: 'tre', label: 'In 3 o più', n: 3 }, { id: 'tanti', label: 'Più di 10', n: 11 }];
const halfDone = (g: GameModule) => g.section === 'party' && storageFor(g.id).get<unknown>('session', null) !== null;

function Tile({ g, wide = false }: { g: GameModule; wide?: boolean }) {
  return (
    <a href={`#${g.id}`} className={`flex flex-col rounded-3xl p-4 transition-transform active:scale-[0.97] ${wide ? 'col-span-2 min-h-40' : 'min-h-48'}`} style={{ background: g.theme.hot, color: g.theme.ember }}>
      <Mascot id={g.id} className="h-16 self-start" />
      <span className="mt-auto pt-3 font-display text-[clamp(1rem,4.6vw,1.3rem)] leading-tight font-black">{g.title}</span>
      <span className="mt-1 leading-snug font-medium">{g.tagline}</span>
      {g.players && <span className="mt-2 font-bold">{g.players.min}-{g.players.max} persone{halfDone(g) && ', una a metà'}</span>}
    </a>
  );
}
const GRID = 'grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4';

function Hero() {
  const session = loadSession();
  const today = loadDaily(romeDay(Date.now()));
  const game = session && GAMES.find((g) => g.id === session.game);
  const [title, body, action, href] = session && game
    ? [game.title, 'Ti aspetta dove l\'hai lasciata, con lo stesso tempo.', `Riprendi · ${session.run.index + 1} di ${session.run.rounds.length}`, `#${game.id}/riprendi`]
    : today ? ['Sfida del giorno: fatta', `${today.score} punti su ${today.max}. Domani ce n'è un'altra, intanto il mix è libero.`, 'Gioca un mix', '#mix']
    : ['Sfida del giorno', '7 round, circa 5 minuti. Le stesse domande per tutti.', 'Gioca ora', '#mix/oggi'];
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#ffd467] p-5 text-[#201c24] md:p-8">
      <Vinyl mood={today && !session ? 'felice' : 'calmo'} spin color="#ff7753" className="absolute -top-4 -right-8 h-40 md:h-64" />
      <h2 className="max-w-[62%] font-display text-[clamp(1.4rem,6.8vw,2.4rem)] leading-tight font-black">{title}</h2>
      <p className="mt-2 max-w-[62%] text-lg leading-snug font-medium">{body}</p>
      <a href={href} className="mt-5 grid min-h-14 place-items-center rounded-2xl bg-[#201c24] px-5 text-lg font-bold text-[#fff4d8] transition-transform active:scale-[0.98] md:max-w-xs">{action}</a>
    </section>
  );
}

export function Home() {
  const [side, setSide] = useState<Side>(() => store.get<Side>('lato', 'solo'));
  const [people, setPeople] = useState('tutti');
  const [profile, setProfile] = useState(loadProfile);
  const [filters, setFilters] = useState(false);
  const streak = dayStreak(getStats().days, Date.now()).current;
  const n = GROUPS.find((x) => x.id === people)!.n;
  const party = GAMES.filter((g) => g.section === 'party' && (!n || (g.players!.min <= n && n <= g.players!.max)));
  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-4 pt-[calc(1rem+var(--sat))] pb-[calc(2rem+var(--sab))] md:max-w-3xl xl:max-w-6xl">
      <header className="flex items-center justify-between gap-3 px-1">
        <h1 className="font-display text-[clamp(1.35rem,6.6vw,2rem)] leading-none font-black tracking-tight">Party Arcade</h1>
        <a href="#statistiche" className="grid min-h-11 place-items-center rounded-2xl bg-coal px-4 font-semibold">{streak > 1 ? `${streak} giorni di fila` : 'Statistiche'}</a>
      </header>
      <div className="my-4 md:max-w-md">
        <Segmented label="Come giochi" value={side} onChange={(v) => { setSide(v); store.set('lato', v); }} options={[{ value: 'solo', label: 'Da solo' }, { value: 'gruppo', label: 'Con gli amici' }]} />
      </div>

      {side === 'solo' ? (
        <>
          <Hero />
          <div className="mt-7 mb-3 flex items-center justify-between gap-3 px-1">
            <h2 className="font-display text-xl font-bold">Quiz</h2>
            <button type="button" onClick={() => setFilters(true)} className="min-h-11 rounded-2xl bg-coal px-4 text-left font-semibold">{profileLabel(profile)}</button>
          </div>
          <div className={GRID}>
            {GAMES.filter((g) => g.section === 'quiz').map((g) => <Tile key={g.id} g={g} wide={g.id === 'mix'} />)}
            <a href="#fuori-coro/intenditori" className="flex min-h-48 flex-col rounded-3xl bg-coal p-4 transition-transform active:scale-[0.97]">
              <Mascot id="intenditori" className="h-16 self-start" />
              <span className="mt-auto pt-3 font-display text-[clamp(1rem,4.6vw,1.3rem)] leading-tight font-black">Da intenditori</span>
              <span className="mt-1 leading-snug font-medium text-dust">Stati, film, campioni e pacchetti da appassionati.</span>
            </a>
            {GAMES.filter((g) => g.section === 'tema').map((g) => <Tile key={g.id} g={g} />)}
          </div>
        </>
      ) : (
        <>
          <div role="radiogroup" aria-label="Quanti siete" className="mb-4 flex flex-wrap gap-2">
            {GROUPS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={x.id === people} onClick={() => setPeople(x.id)} className={`min-h-11 rounded-full px-4 font-semibold ${x.id === people ? 'bg-cream text-night' : 'bg-coal text-dust'}`}>{x.label}</button>)}
          </div>
          <div className={GRID}>{party.map((g) => <Tile key={g.id} g={g} />)}</div>
        </>
      )}
      <InstallCard />
      {filters && <FilterSheet value={profile} onChange={(p) => { setProfile(p); saveProfile(p); }} onClose={() => setFilters(false)} />}
    </main>
  );
}

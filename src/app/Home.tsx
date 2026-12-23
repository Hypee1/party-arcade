import { dayStreak, getStats } from '../core/storage/stats';
import { GAMES } from '../games/registry';
import type { GameModule } from '../games/types';
import { InstallCard } from './InstallCard';
import { Mascot } from './Mascot';

function Tile({ g }: { g: GameModule }) {
  return (
    <a href={`#${g.id}`} className="flex min-h-52 flex-col rounded-3xl p-4 transition-transform active:scale-[0.97]" style={{ background: g.theme.hot, color: g.theme.ember }}>
      <Mascot id={g.id} className="h-20 self-start" />
      <span className="mt-auto pt-3 font-display text-[clamp(0.95rem,4.6vw,1.3rem)] leading-tight font-black">{g.title}</span>
      <span className="mt-1 text-sm leading-snug font-medium">{g.tagline}</span>
      {g.players && <span className="mt-2 text-sm font-bold">{g.players.min}-{g.players.max} persone</span>}
    </a>
  );
}

export function Home() {
  const stats = getStats();
  const streak = dayStreak(stats.days, Date.now()).current;
  const [first, ...party] = GAMES.filter((g) => g.section === 'party');
  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-4 pt-[calc(1.5rem+var(--sat))] pb-[calc(2rem+var(--sab))]">
      <header className="flex items-end justify-between gap-3 px-1">
        <h1 className="font-display text-[clamp(2rem,10.5vw,3.2rem)] leading-[0.95] font-black tracking-tight">Party<br />Arcade</h1>
        <a href="#statistiche" className="grid min-h-12 place-items-center rounded-2xl bg-coal px-4 py-2 text-center font-semibold">{streak > 1 ? `${streak} giorni di fila` : 'Statistiche'}</a>
      </header>
      <InstallCard />

      <h2 className="mt-9 mb-3 px-1 font-display text-xl font-bold">Con gli amici</h2>
      {first && (
        <a href={`#${first.id}`} className="mb-3 flex items-center gap-4 rounded-3xl p-5 transition-transform active:scale-[0.98]" style={{ background: first.theme.hot, color: first.theme.ember }}>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[clamp(1.15rem,5.7vw,1.6rem)] leading-tight font-black">{first.title}</span>
            <span className="mt-1.5 block leading-snug font-medium">{first.tagline}</span>
            <span className="mt-2 block text-sm font-bold">{first.players!.min}-{first.players!.max} persone</span>
          </span>
          <Mascot id={first.id} className="w-28 shrink-0" />
        </a>
      )}
      <div className="grid grid-cols-2 gap-3">{party.map((g) => <Tile key={g.id} g={g} />)}</div>

      <h2 className="mt-10 mb-3 px-1 font-display text-xl font-bold">Da solo, senza limiti</h2>
      <div className="grid grid-cols-2 gap-3">{GAMES.filter((g) => g.section === 'solo').map((g) => <Tile key={g.id} g={g} />)}</div>
    </main>
  );
}

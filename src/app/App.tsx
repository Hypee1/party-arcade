import { lazy, Suspense, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from 'react';
import { recordResult } from '../core/storage/stats';
import { storageFor } from '../core/storage/storage';
import { useAwake } from '../core/ui/useAwake';
import { GAMES } from '../games/registry';
import type { GameProps, Theme } from '../games/types';
import { Home } from './Home';
import { currentId, go, subscribe } from './nav';
import { StatsPage } from './StatsPage';

const goHome = () => go('');
const screens = new Map(GAMES.map((g) => [g.id, { game: g, View: lazy(g.load) as ComponentType<GameProps> }]));
const ready = new Map<string, ComponentType<GameProps>>();

/** Scarica i giochi mentre si guarda la Home: così si aprono senza un attimo di vuoto. */
export async function preloadGames(): Promise<void> {
  await Promise.all(GAMES.map(async (g) => { ready.set(g.id, (await g.load()).default); }));
  await Promise.all([import('../data/entities.json'), import('../data/prompts.json')]);
}

export const themeVars = (t: Theme): CSSProperties =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [`--color-${k}`, v])) as CSSProperties;

function Game({ id, ...props }: GameProps & { id: string }) {
  // Si sceglie una volta sola: cambiare componente a gioco aperto lo farebbe ripartire.
  const [View] = useState(() => ready.get(id) ?? screens.get(id)!.View);
  return <View {...props} />;
}

let homeScroll = 0;
addEventListener('scroll', () => { if (!currentId()) homeScroll = scrollY; }, { passive: true });

export function App() {
  const id = useSyncExternalStore(subscribe, currentId);
  const screen = screens.get(id);
  const storage = useMemo(() => storageFor(id), [id]);
  const night = screen?.game.theme.night ?? '';
  useAwake(screen !== undefined);
  useLayoutEffect(() => {
    // Il colore del gioco arriva fin sotto l'orologio e dietro i bordi dello schermo.
    document.documentElement.style.backgroundColor = night;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night || '#17120f');
  }, [night]);
  useLayoutEffect(() => { scrollTo(0, id ? 0 : homeScroll); }, [id]);
  if (id === 'statistiche') return <StatsPage onExit={goHome} />;
  if (!screen) return <Home />;
  return (
    <div style={themeVars(screen.game.theme)} className="min-h-[var(--app-h,100dvh)] bg-night text-cream">
      <Suspense fallback={null}>
        <Game key={id} id={id} title={screen.game.title} storage={storage} rng={Math.random} onFinish={recordResult} onExit={goHome} />
      </Suspense>
    </div>
  );
}

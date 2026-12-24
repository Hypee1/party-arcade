import type { ComponentType } from 'react';
import type { GameResult } from '../core/storage/stats';
import type { GameStorage } from '../core/storage/storage';

export interface GameProps {
  id: string;
  title: string;
  storage: GameStorage;
  rng: () => number;
  onFinish: (r: GameResult) => void;
  onExit: () => void;
  /** Il resto dell'indirizzo: "oggi", un codice sfida, la rotta vecchia da cui si arriva. */
  arg?: string;
}

/** Colori del gioco: sovrascrivono le variabili del tema, i componenti condivisi si adattano da soli. */
export interface Theme { night: string; coal: string; ash: string; dust: string; hot: string; ember: string }

export interface GameModule {
  id: string;
  /** quiz: domande nuove. tema: per appassionati, resta nel catalogo. */
  section: 'party' | 'quiz' | 'tema';
  title: string;
  tagline: string;
  players?: { min: number; max: number };
  /** Le modalità dei quiz hanno nomi loro, da `recordLabel`. */
  modes: Record<string, string>;
  theme: Theme;
  load: () => Promise<{ default: ComponentType<GameProps> }>;
}

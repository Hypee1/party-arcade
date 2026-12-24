import { useState, type ReactNode } from 'react';
import type { GameStorage } from '../storage/storage';
import { colorOf, Face } from '../ui/Face';
import { Button, Dialog, Screen } from '../ui/ui';
import { cleanNames, loadRoster, PlayerList, rosterError, saveRoster } from './roster';

export function BackBar({ onExit }: { onExit: () => void }) {
  return <div className="mx-auto flex w-full max-w-lg px-3 pt-2"><button type="button" onClick={onExit} className="min-h-11 px-2 font-semibold text-dust">Tutti i giochi</button></div>;
}

/** Barra in alto durante la partita, con conferma prima di uscire. */
export function GameBar({ right, onLeave, note }: { right?: ReactNode; onLeave: () => void; note: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <div className="mx-auto flex w-full max-w-lg items-center justify-between px-3 pt-2">
        <button type="button" className="min-h-11 px-2 font-semibold opacity-75" onClick={() => setAsking(true)}>Esci</button>
        <span className="px-2 font-semibold tabular-nums opacity-75">{right}</span>
      </div>
      {asking && <Dialog title="Uscire dalla partita?" body={note} confirm="Esci" cancel="Continua a giocare" onConfirm={onLeave} onCancel={() => setAsking(false)} />}
    </>
  );
}
export const SAVED_NOTE = 'Resta salvata: la riprendi dalla schermata iniziale del gioco.';

export function PartySetup({ title, rules, min, max, canResume, onResume, onStart, onExit, children }: {
  title: string; rules: string[]; min: number; max: number; canResume: boolean; onResume: () => void;
  onStart: (players: string[]) => void; onExit: () => void; children?: ReactNode;
}) {
  const [players, setPlayers] = useState(() => {
    const r = loadRoster();
    return r.length < min ? [...r, ...Array<string>(min - r.length).fill('')] : r;
  });
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const start = (sure = false) => {
    const e = rosterError(players, min, max);
    setError(e);
    if (e) return;
    // Una partita a metà non si butta via senza dirlo.
    if (canResume && !sure) setAsking(true);
    else onStart(cleanNames(players));
  };
  return (
    <Screen
      top={<BackBar onExit={onExit} />}
      footer={<>{error && <p role="alert" className="font-semibold text-hot">{error}</p>}<Button onClick={() => start()}>Inizia</Button></>}
    >
      <h1 className="font-display text-3xl leading-tight font-black">{title}</h1>
      {canResume && <div className="mt-5"><Button tone="cream" onClick={onResume}>Riprendi la partita interrotta</Button></div>}
      <ul className="mt-4 space-y-2 text-dust">{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      {children}
      <PlayerList players={players} min={min} max={max} onChange={(p) => { setPlayers(p); saveRoster(p); setError(null); }} />
      {asking && <Dialog title="C'è una partita a metà" body="Se ne inizi un'altra, quella si perde." confirm="Inizia la nuova" cancel="Riprendi quella" onConfirm={() => start(true)} onCancel={() => { setAsking(false); onResume(); }} />}
    </Screen>
  );
}

/** Dopo l'ultimo turno segreto il telefono torna in mezzo, così il risultato lo vedono tutti insieme. */
export function Table({ title, note, action, top, onOpen }: { title: string; note: string; action: string; top: ReactNode; onOpen: () => void }) {
  return (
    <Screen center top={top} footer={<Button onClick={onOpen}>{action}</Button>}>
      <p className="text-lg text-dust">{note}</p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-black break-words">{title}</h1>
    </Screen>
  );
}

/** Schermata colorata che separa un giocatore dall'altro. */
export function Pass({ name, index, note, action, top, onOpen }: { name: string; index: number; note: string; action: string; top: ReactNode; onOpen: () => void }) {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return (
    <div style={{ backgroundColor: colorOf(index) }} className="text-night">
      <Screen center top={top} footer={<Button tone="cream" onClick={onOpen}>Sono {name}, {action}</Button>}>
        <div className="text-center">
          <Face index={index} color="#00000022" size={132} className="mx-auto" />
          <p className="mt-6 text-xl font-semibold">Passa il telefono a</p>
          <h1 className="font-display leading-tight font-black break-words" style={{ fontSize: `min(3.25rem, ${Math.min(13, 98 / longest)}vw)` }}>{name}</h1>
          <p className="mt-3 font-medium">{note}</p>
        </div>
      </Screen>
    </div>
  );
}

export function Scoreboard({ players, scores, points, note, sly }: {
  players: string[]; scores: number[]; points?: number[]; note?: (i: number) => ReactNode; sly?: number[];
}) {
  const ranking = players.map((n, i) => ({ n, i })).sort((x, y) => scores[y.i]! - scores[x.i]!);
  return (
    <section className="mt-8">
      <h2 className="mb-2 font-display text-lg font-bold">Punti</h2>
      <ol className="divide-y divide-ash">
        {ranking.map(({ n, i }) => (
          <li key={i} className="flex items-center gap-3 py-2">
            <Face index={i} size={36} sly={sly?.includes(i)} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{n}</span>
              {note && <span className="block text-sm text-dust">{note(i)}</span>}
            </span>
            {points && points[i] !== 0 && <span className="font-semibold text-hot">{points[i]! > 0 ? '+' : '−'}{Math.abs(points[i]!)}</span>}
            <span className="w-9 text-right text-xl font-bold tabular-nums">{scores[i]! < 0 ? `−${-scores[i]!}` : scores[i]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Stato di partita salvato a ogni mossa, così una chiusura per sbaglio non la butta via. */
export function useSession<S>(storage: GameStorage, safe: (s: S) => S = (s) => s) {
  const [saved, setSaved] = useState<S | null>(() => storage.get<S | null>('session', null));
  const [state, setState] = useState<S | null>(null);
  const save = (s: S | null) => { setState(s); if (s) storage.set('session', s); else { storage.remove('session'); setSaved(null); } };
  return { state, save, canResume: saved !== null, resume: () => { if (saved) save(safe(saved)); } };
}

export const addPoints = (scores: number[], points: number[]): number[] => scores.map((s, i) => s + points[i]!);
export const listNames = (names: string[]): string => new Intl.ListFormat('it', { type: 'conjunction' }).format(names);

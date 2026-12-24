import { useState, type FormEvent, type ReactNode } from 'react';
import mazzo from '../../data/quiz/mazzo.json';
import { GameBar, listNames, Pass, PartySetup, SAVED_NOTE, Scoreboard, Table, useSession } from '../../core/party/party';
import { DeckInfo, useDeck } from '../../core/party/deck';
import type { Deck, Survey } from '../../core/quiz/types';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { reduce, safe, start, type Action, type State } from './logic';

const SCENES = (mazzo as unknown as Deck).questions.filter((q): q is Survey => q.type === 'survey');

export default function Tavolo({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const cards = useDeck(storage, SCENES, (q) => q.id, rng);
  if (!s) {
    return <PartySetup title={title} min={3} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, cards.draw()))}
      rules={['Esce una scena. A turno ognuno scrive in segreto la prima cosa che gli viene in mente.', 'Poi si scopre tutto: prendi un punto per ogni altra persona che ha scritto la stessa cosa.', 'Conta solo questo tavolo. Se due risposte dicono la stessa cosa con parole diverse, le unite voi.']}>
      <DeckInfo {...cards} what="scene" />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Giro ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  if (s.phase === 'pass') return <Pass key={s.turn} name={s.players[s.turn]!} index={s.turn} note="Gli altri non devono guardare." action="fammi vedere" top={top} onOpen={() => send({ type: 'open' })} />;
  if (s.phase === 'answer') return <Ask key={s.turn} s={s} top={top} send={send} />;
  if (s.phase === 'table') return <Table title={s.question.text} note="Telefono al centro. La scena era:" action="Scopri le risposte" top={top} onOpen={() => send({ type: 'reveal' })} />;
  if (s.phase === 'groups') return <Groups s={s} top={top} send={send} />;
  const best = Math.max(...s.points);
  return (
    <Screen top={top} footer={<><Button onClick={() => send({ type: 'next', question: cards.draw() })}>Altra scena</Button>
      <Button tone="ghost" onClick={() => { onFinish({ gameId: 'tavolo', mode: 'classica', score: Math.max(...s.scores), endedAt: Date.now() }); save(null); }}>Finisci la partita</Button></>}>
      <p className="text-lg text-dust">{s.question.text}</p>
      <div className="pop mt-4 rounded-3xl bg-hot p-6 text-ember">
        <h1 className="font-display text-3xl leading-tight font-black break-words">{best ? s.groups[0]!.label : 'Ognuno per conto suo'}</h1>
        <p className="mt-2 text-lg font-bold">{best ? `L'avete detto in ${s.groups.filter((g) => g.who.length === best + 1).length > 1 ? `${best + 1}, a pari merito con altri` : best + 1} su ${s.players.length}.` : 'Nessuno ha scritto la stessa cosa. Zero punti a tutti.'}</p>
      </div>
      <Scoreboard players={s.players} scores={s.scores} points={s.points} />
    </Screen>
  );
}

function Ask({ s, top, send }: { s: State; top: ReactNode; send: (a: Action) => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) send({ type: 'answer', text }); };
  return (
    <form onSubmit={submit}>
      <Screen top={top} footer={<Button type="submit" disabled={!text.trim()}>Conferma e nascondi</Button>}>
        <p className="font-semibold text-hot">Scrivi quello che scriveranno anche gli altri</p>
        <h1 className="mt-1 text-[clamp(1.5rem,7.5vw,2.25rem)] leading-tight font-bold">{s.question.text}</h1>
        <input autoFocus className="field mt-6 min-h-14! text-xl! font-bold" aria-label="La tua risposta segreta" placeholder="La prima che ti viene" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
      </Screen>
    </form>
  );
}

function Groups({ s, top, send }: { s: State; top: ReactNode; send: (a: Action) => void }) {
  const [held, setHeld] = useState<number | null>(null);
  const tap = (i: number) => {
    if (held === null) return setHeld(i);
    setHeld(null);
    if (held !== i) send({ type: 'merge', a: held, b: i });
  };
  return (
    <Screen top={top} footer={<Button onClick={() => send({ type: 'count' })}>Conta i punti</Button>}>
      <h1 className="text-2xl leading-tight font-bold">{s.question.text}</h1>
      <p role="status" className="mt-3 min-h-12 text-dust">{held === null ? 'Due risposte vogliono dire la stessa cosa? Tocca prima una, poi l\'altra.' : `Ora tocca quella da unire a «${s.groups[held]!.label}».`}</p>
      <ul className="mt-3 space-y-3">
        {s.groups.map((g, i) => (
          <li key={g.who.join()} className="flex items-stretch gap-2">
            <button type="button" aria-pressed={held === i} onClick={() => tap(i)} className={`flex min-h-16 flex-1 items-center gap-4 rounded-2xl px-4 py-3 text-left ${held === i ? 'bg-cream text-night' : 'bg-coal'}`}>
              <span className="font-display text-3xl font-black tabular-nums">{g.who.length}</span>
              <span className="min-w-0"><span className="block text-lg leading-snug font-bold break-words">{g.label}</span><span className="block leading-snug opacity-75">{listNames(g.who.map((w) => s.players[w]!))}</span></span>
            </button>
            {g.who.length > 1 && <button type="button" onClick={() => { setHeld(null); send({ type: 'split', group: i }); }} className="rounded-2xl bg-ash px-3 font-semibold">Separa</button>}
          </li>
        ))}
      </ul>
    </Screen>
  );
}

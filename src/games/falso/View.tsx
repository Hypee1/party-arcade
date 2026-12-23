import { useState, type FormEvent } from 'react';
import raw from '../../data/party/falso.json';
import { GameBar, listNames, Pass, PartySetup, SAVED_NOTE, Scoreboard, Table, useSession } from '../../core/party/party';
import { DeckInfo, useDeck } from '../../core/party/deck';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { makeOrder, reduce, safe, start, textOf, writeError, type Action, type Entry, type State } from './logic';

const deck = raw as Entry[];

export default function Falso({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const cards = useDeck(storage, deck, (x) => x[0], rng);
  const { draw } = cards;
  if (!s) {
    return <PartySetup title={title} min={3} max={10} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw(), makeOrder(p.length, rng)))}
      rules={['Esce una parola assurda ma vera, italiana, dialettale o straniera. Ognuno inventa una definizione credibile.', 'Poi si vota: quella vera è mescolata alle vostre.', '2 punti se trovi quella vera, 1 per ogni persona che freghi. Vietato cercarla sul telefono.']}><DeckInfo {...cards} what="parole" /></PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Giro ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  const name = s.players[s.turn]!;
  if (s.phase === 'pass' || s.phase === 'votePass') {
    const writing = s.phase === 'pass';
    return <Pass key={`${s.phase}${s.turn}`} name={name} index={s.turn} top={top} onOpen={() => send({ type: 'open' })} action={writing ? 'scrivo io' : 'voto io'} note={writing ? 'Gli altri non devono guardare.' : `Qual è la vera definizione di ${s.word}?`} />;
  }
  if (s.phase === 'write') return <Write key={s.turn} s={s} top={top} send={send} />;
  if (s.phase === 'vote') {
    return (
      <Screen key={s.turn} top={top}>
        <p className="text-dust">{name}, quale è quella vera?</p>
        <h1 className="mb-5 font-display text-4xl leading-tight font-black break-words">{s.word}</h1>
        <ul className="space-y-2">
          {s.order.filter((o) => o !== s.turn).map((o) => <li key={o}><button type="button" onClick={() => send({ type: 'vote', option: o })} className="min-h-14 w-full rounded-2xl bg-coal px-4 py-3 text-left text-lg leading-snug font-semibold break-words active:bg-hot active:text-ember">{textOf(s, o)}</button></li>)}
        </ul>
        <p className="mt-4 text-sm text-dust">La tua non c'è: non puoi votarti.</p>
      </Screen>
    );
  }
  if (s.phase === 'table') return <Table title={s.word} note="Telefono al centro. La parola era:" action="Scopri quella vera" top={top} onOpen={() => send({ type: 'reveal' })} />;
  const votersOf = (o: number) => s.players.filter((_, i) => s.votes[i] === o);
  return (
    <Screen top={top} footer={<><Button onClick={() => send({ type: 'next', entry: draw(), order: makeOrder(s.players.length, rng) })}>Altra parola</Button>
      <Button tone="ghost" onClick={() => { onFinish({ gameId: 'falso', mode: 'classica', score: Math.max(...s.scores), endedAt: Date.now() }); save(null); }}>Finisci la partita</Button></>}>
      <h1 className="font-display text-4xl leading-tight font-black break-words">{s.word}</h1>
      <div className="pop mt-4 rounded-3xl bg-hot p-5 text-ember">
        <p className="text-xl leading-snug font-bold">{s.truth}</p>
        <p className="mt-2 font-semibold">{votersOf(-1).length ? `Trovata da ${listNames(votersOf(-1))}` : 'Non l\'ha trovata nessuno'}</p>
      </div>
      <ul className="mt-3 space-y-2">
        {s.order.filter((o) => o !== -1).map((o) => (
          <li key={o} className="rounded-2xl bg-coal px-4 py-3">
            <p className="font-semibold break-words">{s.fakes[o]}</p>
            <p className="text-sm text-dust">Scritta da {s.players[o]}. {votersOf(o).length ? `${votersOf(o).length > 1 ? 'Ci sono cascati' : 'Ci è cascato'} ${listNames(votersOf(o))}` : 'Nessuno ci è cascato'}</p>
          </li>
        ))}
      </ul>
      <Scoreboard players={s.players} scores={s.scores} points={s.points} />
    </Screen>
  );
}

function Write({ s, top, send }: { s: State; top: React.ReactNode; send: (a: Action) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => { e.preventDefault(); const err = writeError(s, text); if (err) setError(err); else send({ type: 'write', text }); };
  return (
    <form onSubmit={submit}>
      <Screen top={top} footer={<Button type="submit">Conferma e nascondi</Button>}>
        <p className="text-dust">Cosa potrebbe voler dire</p>
        <h1 className="font-display text-4xl leading-tight font-black break-words">{s.word}</h1>
        <textarea autoFocus aria-label="La tua definizione" rows={3} maxLength={110} className="field mt-6 resize-none text-xl!" placeholder="Scrivila come sul dizionario" value={text} onChange={(e) => { setText(e.target.value); setError(null); }} />
        <p role="alert" className="mt-2 min-h-6 font-semibold text-hot">{error}</p>
      </Screen>
    </form>
  );
}

import { useState } from 'react';
import deck from '../../data/party/quanti.json';
import { GameBar, Pass, PartySetup, SAVED_NOTE, Scoreboard, Table, useSession } from '../../core/party/party';
import { asCards, CustomCards, DeckInfo, useDeck } from '../../core/party/deck';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { count, reduce, safe, start, type Action, type State } from './logic';

export default function Quanti({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const cards = useDeck(storage, deck, (x) => x, rng);
  const { draw } = cards;
  if (!s) {
    return <PartySetup title={title} min={3} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw()))}
      rules={['Ognuno risponde sì o no in segreto e scommette su quanti hanno detto sì, contando anche sé stesso.', 'Numero esatto 3 punti, sbagliato di uno 1 punto.', 'Si vede solo il totale: i nomi non li sa nemmeno l\'app. Se però dite tutti sì, vi siete scoperti da soli.']}>
      <DeckInfo {...cards} what="domande" />
      <CustomCards title="Aggiungi domande vostre" labels={['Hai mai...?']} {...asCards(cards)} />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Giro ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  const n = count(s);

  if (s.phase === 'pass') return <Pass key={s.turn} name={s.players[s.turn]!} index={s.turn} note="Gli altri non devono guardare." action="fammi vedere" top={top} onOpen={() => send({ type: 'open' })} />;
  if (s.phase === 'answer') return <Ask key={s.turn} s={s} top={top} send={send} />;
  if (s.phase === 'table') return <Table title={s.question} note="Telefono al centro. La domanda era:" action="Scopri quanti" top={top} onOpen={() => send({ type: 'reveal' })} />;
  return (
    <Screen top={top} footer={<><Button onClick={() => send({ type: 'next', question: draw() })}>Altra domanda</Button>
      <Button tone="ghost" onClick={() => { onFinish({ gameId: 'quanti', mode: 'classica', score: Math.max(...s.scores), endedAt: Date.now() }); save(null); }}>Finisci la partita</Button></>}>
      <p className="text-dust">{s.question}</p>
      <div className="pop mt-4 rounded-3xl bg-hot p-6 text-ember">
        <p className="font-display text-8xl leading-none font-black">{n}</p>
        <p className="mt-2 text-xl font-bold">{n === 0 ? 'Nessuno. O qualcuno mente.' : n === s.players.length ? 'Tutti. Che bella gente.' : n === 1 ? 'Uno solo. Chi sarà?' : `su ${s.players.length} hanno detto sì`}</p>
      </div>
      <Scoreboard players={s.players} scores={s.scores} points={s.points} note={(i) => `Aveva detto ${s.guesses[i]}`} />
    </Screen>
  );
}

function Ask({ s, top, send }: { s: State; top: React.ReactNode; send: (a: Action) => void }) {
  const [yes, setYes] = useState<boolean | null>(null);
  const [guess, setGuess] = useState<number | null>(null);
  return (
    <Screen top={top} footer={<Button disabled={yes === null || guess === null} onClick={() => send({ type: 'answer', yes: yes!, guess: guess! })}>Conferma e nascondi</Button>}>
      <h1 className="font-display text-[clamp(1.5rem,7.5vw,2.25rem)] leading-tight font-bold">{s.question}</h1>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {[true, false].map((v) => <button key={String(v)} type="button" aria-pressed={yes === v} onClick={() => setYes(v)} className={`min-h-20 rounded-2xl font-display text-3xl font-black ${yes === v ? 'bg-hot text-ember' : 'bg-coal'}`}>{v ? 'Sì' : 'No'}</button>)}
      </div>
      <h2 className="mt-8 mb-3 text-lg font-bold">In quanti diranno sì, te compreso?</h2>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: s.players.length + 1 }, (_, i) => <button key={i} type="button" aria-pressed={guess === i} onClick={() => setGuess(i)} className={`min-h-13 rounded-xl text-xl font-bold ${guess === i ? 'bg-cream text-night' : 'bg-coal'}`}>{i}</button>)}
      </div>
    </Screen>
  );
}

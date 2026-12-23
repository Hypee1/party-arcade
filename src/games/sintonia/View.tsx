import { useState } from 'react';
import raw from '../../data/party/sintonia.json';
import { GameBar, Pass, PartySetup, SAVED_NOTE, useSession } from '../../core/party/party';
import { CustomCards, DeckInfo, useDeck } from '../../core/party/deck';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { BANDS, guideOf, makeTarget, pointsFor, reduce, roundsFor, safe, start, verdict, type Action, type Scale, type State } from './logic';

const deck = raw as Scale[];

/** Ventaglio da 0 (sinistra) a 100 (destra). */
function Dial({ target, guess }: { target?: number; guess?: number }) {
  const point = (v: number, r: number) => { const a = Math.PI * (1 - v / 100); return `${150 + r * Math.cos(a)} ${150 - r * Math.sin(a)}`; };
  const slice = (from: number, to: number) => `M150 150L${point(Math.max(0, from), 140)}A140 140 0 0 1 ${point(Math.min(100, to), 140)}Z`;
  const shades = ['#4fdcee', '#2a98a8', '#1c626e'];
  return (
    <svg viewBox="0 0 300 160" className="w-full" aria-hidden="true">
      <path d={slice(0, 100)} fill="var(--color-ash)" />
      {target !== undefined && [...BANDS].reverse().map((b, i) => <path key={b.points} className="pop" style={{ transformOrigin: '50% 95%' }} d={slice(target - b.within, target + b.within)} fill={shades[2 - i]} />)}
      {target !== undefined && <text x="0" y="0" transform={`translate(${point(target, 118)})`} textAnchor="middle" dominantBaseline="middle" fontWeight="800" fontSize="17" fill="var(--color-ember)">4</text>}
      {guess !== undefined && <path d={`M150 150L${point(guess, 132)}`} stroke="#ff5436" strokeWidth="6" strokeLinecap="round" />}
      <circle cx="150" cy="150" r="14" fill="#ff5436" />
    </svg>
  );
}
const Poles = ({ scale }: { scale: Scale }) => <div className="mt-3 flex justify-between gap-6 text-lg leading-tight font-bold"><span>{scale[0]}</span><span className="text-right">{scale[1]}</span></div>;

export default function Sintonia({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const cards = useDeck(storage, deck, (x) => x.join('|'), rng);
  const { draw } = cards;
  if (!s) {
    return <PartySetup title={title} min={2} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw(), makeTarget(rng)))}
      rules={['A turno uno fa la guida: vede un punto segreto su una scala, per esempio tra Freddo e Caldo.', 'Dà un solo indizio a voce, tipo "caffè dimenticato". Gli altri discutono e spostano la lancetta.', 'Si gioca tutti insieme: più ci andate vicino, più punti fate.']}>
      <DeckInfo {...cards} what="scale" />
      <CustomCards title="Aggiungi scale vostre" labels={['Estremo a sinistra', 'Estremo a destra']} max={32} cards={cards.custom} onChange={(c) => cards.setCustom(c as Scale[])} />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const rounds = roundsFor(s.players.length);
  const top = <GameBar right={`${s.roundNo} di ${rounds}`} onLeave={onExit} note={SAVED_NOTE} />;
  const guide = guideOf(s);
  const next = () => {
    if (s.roundNo >= rounds) onFinish({ gameId: 'sintonia', mode: 'cooperativa', score: Math.round((100 * s.total) / (rounds * 4)), endedAt: Date.now() });
    send({ type: 'next', scale: s.roundNo >= rounds ? s.scale : draw(), target: makeTarget(rng) });
  };

  if (s.phase === 'pass') return <Pass key={s.roundNo} name={s.players[guide]!} index={guide} top={top} note="Stavolta fai da guida. Gli altri non devono guardare." action="fammi vedere" onOpen={() => send({ type: 'open' })} />;
  if (s.phase === 'clue') {
    return (
      <Screen center top={top} footer={<Button onClick={() => send({ type: 'hide' })}>Ho dato l'indizio, nascondi</Button>}>
        <Dial target={s.target} />
        <Poles scale={s.scale} />
        <p className="mt-7 text-lg text-dust">Di' una cosa che per te sta esattamente lì. Niente numeri e niente gesti.</p>
      </Screen>
    );
  }
  if (s.phase === 'guess') return <Guess key={s.roundNo} s={s} top={top} send={send} />;
  if (s.phase === 'result') {
    const p = pointsFor(s.guess, s.target);
    return (
      <Screen center top={top} footer={<Button onClick={next}>{s.roundNo >= rounds ? 'Vedi il risultato' : 'Prossima guida'}</Button>}>
        <Dial target={s.target} guess={s.guess} />
        <Poles scale={s.scale} />
        <h1 className="mt-7 font-display text-4xl font-black">{['Fuori strada', '', 'Quasi', 'Vicinissimi', 'Centro!'][p]}</h1>
        <p className="mt-1 text-xl font-semibold text-hot">{p} punti. Totale {s.total}.</p>
      </Screen>
    );
  }
  return (
    <Screen center top={top} footer={<><Button onClick={() => save(start(s.players, draw(), makeTarget(rng)))}>Rigiocate</Button><Button tone="ghost" onClick={() => save(null)}>Cambia giocatori</Button></>}>
      <p className="text-lg text-dust">{s.total} punti su {rounds * 4}</p>
      <h1 className="font-display text-5xl leading-tight font-black">{verdict(s.total, rounds)}</h1>
      <ol className="mt-6 divide-y divide-ash">{s.history.map((p, i) => <li key={i} className="flex justify-between py-2 font-semibold"><span>Guida: {s.players[i % s.players.length]}</span><span className="tabular-nums">{p}</span></li>)}</ol>
    </Screen>
  );
}

function Guess({ s, top, send }: { s: State; top: React.ReactNode; send: (a: Action) => void }) {
  const [v, setV] = useState(50);
  return (
    <Screen center top={top} footer={<Button onClick={() => send({ type: 'guess', value: v })}>Confermiamo</Button>}>
      <Dial guess={v} />
      <Poles scale={s.scale} />
      <input type="range" min={0} max={100} value={v} onChange={(e) => setV(Number(e.target.value))} aria-label={`Da ${s.scale[0]} a ${s.scale[1]}`} className="slider mt-7" />
      <p className="mt-4 text-dust">Telefono agli altri: discutete e spostate la lancetta. {s.players[guideOf(s)]} zitto e impassibile.</p>
    </Screen>
  );
}

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import rawPairs from '../../data/impostor/pairs.json';
import { GameBar, listNames, Pass, SAVED_NOTE, Scoreboard, useSession } from '../../core/party/party';
import { loadRoster, saveRoster } from '../../core/party/roster';
import { colorOf, Face } from '../../core/ui/Face';
import { Timer } from '../../core/ui/Timer';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import {
  DEFAULT_SETTINGS, formatAnswer, makeRound, parseAnswer, pickPair, questionFor, reduce, seated, safeToResume, start, TEXT_UNIT,
  type Action, type Pair, type Settings, type State,
} from './logic';
import { Setup } from './Setup';

const BUILT_IN = rawPairs as Pair[];

export default function Impostor({ title, storage, rng, onFinish, onExit }: GameProps) {
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...storage.get<Partial<Settings>>('settings', {}), players: loadRoster() }));
  const [custom, setCustom] = useState<Pair[]>(() => storage.get<Pair[]>('custom', []));
  const { state, save, canResume, resume } = useSession<State>(storage, safeToResume);
  const pool = useMemo(() => [...BUILT_IN, ...custom], [custom]);

  const send = (a: Action) => { if (state) save(reduce(state, a)); };
  const deal = (s: Settings) => {
    const { pair, used } = pickPair(pool, s.categories, storage.get<string[]>('used', []), rng);
    storage.set('used', used);
    return makeRound(s, pair, rng);
  };

  if (!state) {
    return (
      <Setup
        title={title} settings={settings} pool={pool} custom={custom} canResume={canResume} onExit={onExit}
        onChange={(s) => { setSettings(s); storage.set('settings', s); saveRoster(s.players); }}
        onCustom={(p) => { setCustom(p); storage.set('custom', p); }}
        onResume={resume}
        onStart={() => { const s = seated(settings); save(start(s, deal(s))); }}
      />
    );
  }

  const finish = () => {
    if (state.outcome) {
      const { players } = state.settings;
      onFinish({
        gameId: 'impostor', mode: state.settings.vote, score: Math.max(...state.scores), endedAt: Date.now(),
        details: { rounds: state.roundNo, scores: Object.fromEntries(players.map((n, i) => [n, state.scores[i]])) },
      });
    }
    save(null);
  };

  return (
    <Phase
      key={`${state.roundNo}-${state.phase}-${state.turn}`} state={state} send={send}
      onNewRound={() => send({ type: 'newRound', round: deal(state.settings) })} onFinish={finish}
      top={<GameBar right={`Giro ${state.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />}
    />
  );
}

interface PhaseProps { state: State; send: (a: Action) => void; onNewRound: () => void; onFinish: () => void; top: ReactNode }

function Phase({ state, send, onNewRound, onFinish, top }: PhaseProps) {
  const { settings, round, turn, phase } = state;
  const { players } = settings;
  const name = players[turn]!;

  switch (phase) {
    case 'pass':
    case 'votePass':
      return (
        <Pass name={name} index={turn} top={top} onOpen={() => send({ type: 'open' })}
          action={phase === 'pass' ? 'fammi vedere' : 'voto io'} note={phase === 'pass' ? 'Gli altri non devono guardare.' : 'È il momento di accusare qualcuno.'} />
      );
    case 'answer':
      return <Answer state={state} send={send} top={top} />;
    case 'table':
      return (
        <Screen center top={top} footer={<Button onClick={() => send({ type: 'next' })}>Mostra le risposte</Button>}>
          <h1 className="font-display text-4xl leading-tight font-black">Telefono al centro del tavolo</h1>
          <p className="mt-4 text-lg text-dust">Hanno risposto tutti. Adesso si legge la domanda dei cittadini, davanti a tutti.</p>
        </Screen>
      );
    case 'reveal':
      return (
        <Screen top={top} footer={<Button onClick={() => send({ type: 'next' })}>{settings.discussionSec ? 'Via alla discussione' : 'Si vota'}</Button>}>
          <Answers state={state} />
          {!settings.aware && <p className="mt-6 text-dust">Non è la domanda che hai letto? Allora l'impostore sei tu. Faccia da poker e inventa.</p>}
        </Screen>
      );
    case 'discuss':
      return (
        <Screen top={top} footer={<Button onClick={() => send({ type: 'next' })}>Si vota</Button>}>
          <Timer seconds={settings.discussionSec} />
          <Answers state={state} />
        </Screen>
      );
    case 'vote':
      return (
        <Screen top={top}>
          <h1 className="font-display text-3xl leading-tight font-black">{name}, chi è l'impostore?</h1>
          <p className="mt-2 mb-5 text-dust">Domanda: {round.citizenQuestion}</p>
          <Suspects state={state} hide={turn} onPick={(target) => send({ type: 'vote', target })} />
        </Screen>
      );
    case 'groupVote':
      return <GroupVote state={state} send={send} top={top} />;
    case 'result':
      return <Result state={state} onNewRound={onNewRound} onFinish={onFinish} top={top} />;
  }
}

function Answer({ state, send, top }: Pick<PhaseProps, 'state' | 'send' | 'top'>) {
  const { round, turn, settings } = state;
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const isText = round.unit === TEXT_UNIT;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parseAnswer(value, round.unit) === null) setError(true);
    else send({ type: 'answer', value });
  };
  const hint = isText ? 'Scrivi qualcosa.' : round.unit === '/10' ? 'Serve un numero da 1 a 10.' : 'Serve un numero, per esempio 25.';
  return (
    <form onSubmit={submit}>
      <Screen center top={top} footer={<Button type="submit">Conferma e nascondi</Button>}>
        {settings.aware && (
          <p className="mb-3 text-lg font-bold" style={{ color: colorOf(turn) }}>
            {round.impostors.includes(turn) ? "Sei l'impostore: gli altri leggono una domanda diversa." : 'Sei un cittadino.'}
          </p>
        )}
        <h1 className="font-display text-[clamp(1.5rem,7.5vw,2.25rem)] leading-[1.2] font-bold">{questionFor(round, turn)}</h1>
        <div className="mt-7 flex items-center gap-3 rounded-2xl bg-coal px-5">
          <input
            autoFocus aria-label="La tua risposta" aria-invalid={error} value={value} autoComplete="off" maxLength={isText ? 60 : 12}
            inputMode={isText ? 'text' : 'decimal'} enterKeyHint="done" placeholder={isText ? 'Risposta' : '0'}
            onChange={(e) => { setValue(e.target.value); setError(false); }}
            className={`min-h-18 w-full min-w-0 bg-transparent outline-none placeholder:text-dust/50 ${isText ? 'text-2xl' : 'text-4xl'} font-bold`}
          />
          {!isText && round.unit !== 'numero' && <span className="shrink-0 text-xl font-semibold text-dust">{round.unit}</span>}
        </div>
        <p role="alert" className="mt-3 min-h-6 font-semibold text-hot">{error && hint}</p>
      </Screen>
    </form>
  );
}

function Answers({ state }: { state: State }) {
  const { round, settings } = state;
  const order = settings.anonymous ? round.shuffled : settings.players.map((_, i) => i);
  return (
    <>
      <p className="font-semibold text-hot">La domanda dei cittadini</p>
      <h1 className="mt-1 font-display text-2xl leading-snug font-bold">{round.citizenQuestion}</h1>
      <ul className="mt-6 space-y-2">
        {order.map((i) => (
          <li key={i} className="flex items-center gap-3 rounded-2xl bg-coal px-3 py-2">
            {!settings.anonymous && <><Face index={i} size={40} /><span className="min-w-0 shrink-0 font-semibold">{settings.players[i]}</span></>}
            <span className={`min-w-0 flex-1 text-xl font-bold break-words ${settings.anonymous ? 'py-1.5' : 'text-right'}`}>{formatAnswer(round.answers[i]!, round.unit)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Suspects({ state, hide, picked = [], onPick }: { state: State; hide?: number; picked?: number[]; onPick: (i: number) => void }) {
  const { settings, round } = state;
  return (
    <ul className="space-y-2">
      {settings.players.map((n, i) => i !== hide && (
        <li key={i}>
          <button type="button" aria-pressed={picked.includes(i)} onClick={() => onPick(i)}
            className={`flex min-h-16 w-full items-center gap-3 rounded-2xl px-3 text-left transition-transform active:scale-[0.98] ${picked.includes(i) ? 'bg-hot text-ember' : 'bg-coal'}`}>
            <Face index={i} />
            <span className="min-w-0 flex-1 text-lg font-bold">{n}</span>
            {!settings.anonymous && <span className="max-w-[50%] text-right font-semibold break-words opacity-75">{formatAnswer(round.answers[i]!, round.unit)}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function GroupVote({ state, send, top }: Pick<PhaseProps, 'state' | 'send' | 'top'>) {
  const need = state.round.impostors.length;
  const [picked, setPicked] = useState<number[]>([]);
  return (
    <Screen top={top} footer={<Button disabled={picked.length !== need} onClick={() => send({ type: 'groupVote', targets: picked })}>Conferma l'accusa</Button>}>
      <h1 className="mb-5 font-display text-3xl leading-tight font-black">{need === 1 ? 'Chi eliminate?' : 'Quali due eliminate?'}</h1>
      <Suspects state={state} picked={picked}
        onPick={(i) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].slice(-need)))} />
    </Screen>
  );
}

function Result({ state, onNewRound, onFinish, top }: Pick<PhaseProps, 'state' | 'onNewRound' | 'onFinish' | 'top'>) {
  const { settings: { players }, round, scores } = state;
  const { caught, eliminated, tie, tally, points } = state.outcome!;
  const [shown, setShown] = useState(false);
  useEffect(() => { if (shown) navigator.vibrate?.(60); }, [shown]);

  if (!shown) {
    const names = listNames(eliminated.map((i) => players[i]!));
    return (
      <Screen center top={top} footer={<Button onClick={() => setShown(true)}>Scopri la verità</Button>}>
        <h1 className="font-display text-4xl leading-tight font-black">
          {eliminated.length === 0 ? 'Parità: non esce nessuno' : `Avete eliminato ${names}`}
        </h1>
        {tie && eliminated.length > 0 && <p className="mt-4 text-lg text-dust">Parità sul secondo nome, quindi quello si salva.</p>}
      </Screen>
    );
  }

  const all = caught.length === round.impostors.length;
  const headline = all ? (caught.length === 1 ? 'Beccato!' : 'Beccati tutti e due!') : caught.length ? 'Uno sì, uno no' : 'Vi ha fregati';
  return (
    <Screen top={top} footer={<><Button onClick={onNewRound}>Altro giro</Button><Button tone="ghost" onClick={onFinish}>Finisci la partita</Button></>}>
      <h1 className="font-display text-4xl leading-tight font-black">{caught.length === 0 && round.impostors.length === 2 ? 'Vi hanno fregati' : headline}</h1>
      <div className="pop mt-5 rounded-3xl bg-hot p-5 text-ember">
        {round.impostors.map((i) => (
          <div key={i} className="mb-3 flex items-center gap-4">
            <Face index={i} sly size={72} />
            <div className="min-w-0">
              <p className="font-display text-2xl font-black break-words">{players[i]}</p>
              <p className="font-semibold">Risposta: {formatAnswer(round.answers[i]!, round.unit)}</p>
            </div>
          </div>
        ))}
        <p className="mt-4 font-semibold">{round.impostors.length === 1 ? 'La sua domanda era' : 'La loro domanda era'}</p>
        <p className="text-xl leading-snug font-bold">{round.impostorQuestion}</p>
      </div>
      <p className="mt-4 text-dust">Agli altri: {round.citizenQuestion}</p>

      <Scoreboard players={players} scores={scores} points={points} sly={round.impostors}
        note={tally.length > 0 ? (i) => `Ha accusato ${players[round.votes[i]!]}` : undefined} />
    </Screen>
  );
}

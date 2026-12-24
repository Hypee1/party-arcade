import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createMatcher } from '../../core/matcher/match';
import { GameBar, Pass, PartySetup, SAVED_NOTE, Scoreboard, useSession } from '../../core/party/party';
import type { Entity, Prompt, ResolvedPrompt } from '../../core/questions/types';
import { matches, packsOf, type Entities } from '../../core/quiz/legacy';
import type { PackId } from '../../core/quiz/types';
import { Face } from '../../core/ui/Face';
import { Button, Screen, Toggle } from '../../core/ui/ui';
import { TimeBar, useClock } from '../../core/ui/useClock';
import type { GameProps } from '../types';
import { inRace, maxBid, mustBid, reduce, safe, secondsFor, start, type Action, type State } from './logic';

type Lot = { prompt: ResolvedPrompt; lexicon: Entity[]; packs: PackId[] };
/** Le categorie che si propongono a chiunque. Il resto si accende a parte. */
const COMMON: PackId[] = ['geografia', 'cinema', 'sport', 'cultura'];
const lowerFirst = (t: string) => t[0]!.toLowerCase() + t.slice(1);

async function loadLots(): Promise<Map<string, Lot>> {
  const [e, p] = await Promise.all([import('../../data/entities.json'), import('../../data/prompts.json')]);
  const entities = e.default as unknown as Entities;
  // Gli elenchi aperti restano fuori: qui non c'è tempo per discutere se una risposta valeva.
  return new Map((p.default as Prompt[]).filter((x) => !x.open).flatMap((x): [string, Lot][] => {
    const answers = entities[x.kind].filter((i) => matches(i, x.where));
    return answers.length >= 10 ? [[x.id, { prompt: { ...x, answers }, lexicon: entities[x.kind], packs: packsOf(x) }]] : [];
  }));
}

export default function Asta({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const [voice, setVoice] = useState(() => storage.get('voce', false));
  const [fans, setFans] = useState(() => storage.get('appassionati', false));
  const [lots, setLots] = useState<Map<string, Lot> | null>(null);
  useEffect(() => { let on = true; void loadLots().then((l) => { if (on) setLots(l); }); return () => { on = false; }; }, []);
  if (!lots) return null;

  const draw = () => {
    const ids = [...lots].filter(([, l]) => fans || l.packs.every((k) => COMMON.includes(k))).map(([id]) => id);
    const used = storage.get<string[]>('used', []);
    const fresh = ids.filter((i) => !used.includes(i));
    const from = fresh.length ? fresh : ids;
    const id = from[Math.floor(rng() * from.length)]!;
    storage.set('used', fresh.length ? [...used, id] : [id]);
    return id;
  };
  if (!s) {
    return <PartySetup title={title} min={2} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw(), voice))}
      rules={['Esce una categoria. Il telefono gira: ognuno rilancia su quante ne sa dire, oppure lascia.', 'Chi promette di più riprende il telefono e le scrive prima che scada il tempo.', 'Ce la fa: guadagna tanti punti quante ne ha promesse. Fallisce: li perde.']}>
      <div className="mt-6"><Toggle label="Asta a voce" hint="Rilanciate urlando, col telefono al centro. Poi si segna chi ha vinto." checked={voice} onChange={(v) => { setVoice(v); storage.set('voce', v); }} />
        <Toggle label="Anche per appassionati" hint="Pokémon, anime, videogiochi, dischi, registi e giochi di lettere." checked={fans} onChange={(v) => { setFans(v); storage.set('appassionati', v); }} /></div>
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const lot = lots.get(s.promptId) ?? [...lots.values()][0]!;
  const top = <GameBar right={`Lotto ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  if (s.phase === 'bid') return <Bid key={s.promptId} s={s} lot={lot} top={top} send={send} onSkip={() => send({ type: 'skip', promptId: draw() })} />;
  if (s.phase === 'turn') return <Raise key={`${s.promptId}-${s.turn}-${s.bid}`} s={s} lot={lot} top={top} send={send} onSkip={() => send({ type: 'skip', promptId: draw() })} />;
  if (s.phase === 'handoff') return <Pass name={s.players[s.bidder]!} index={s.bidder} top={top} action="via al tempo" note={`Ne hai promesse ${s.bid} in ${secondsFor(s.bid)} secondi. Il tempo parte quando tocchi.`} onOpen={() => send({ type: 'go' })} />;
  if (s.phase === 'prove') return <Prove s={s} lot={lot} top={top} send={send} />;
  const won = s.points[s.bidder]! > 0;
  const missing = [...lot.prompt.answers].filter((e) => !s.found.includes(e.id)).sort((a, b) => b.popularity - a.popularity).slice(0, 6);
  return (
    <Screen top={top} footer={<><Button onClick={() => send({ type: 'next', promptId: draw() })}>Prossimo lotto</Button>
      <Button tone="ghost" onClick={() => { onFinish({ gameId: 'asta', mode: 'classica', score: Math.max(0, ...s.scores), endedAt: Date.now() }); save(null); }}>Finisci la partita</Button></>}>
      <div className={`pop rounded-3xl p-6 ${won ? 'bg-hot text-ember' : 'bg-coal'}`}>
        <h1 className="font-display text-[clamp(1.5rem,8vw,2.25rem)] leading-tight font-black">{won ? 'Aggiudicato!' : 'Sparata grossa'}</h1>
        <p className="mt-2 text-lg font-semibold">{s.players[s.bidder]} ne ha dette {s.found.length} su {s.bid}.</p>
      </div>
      {!won && missing.length > 0 && <p className="mt-4 text-dust">Mancavano, per esempio: {missing.map((e) => e.name).join(', ')}.</p>}
      <Scoreboard players={s.players} scores={s.scores} points={s.points} />
    </Screen>
  );
}

function Stepper({ count, min, max, onChange }: { count: number; min: number; max: number; onChange: (n: number) => void }) {
  const step = (d: number) => onChange(Math.min(max, Math.max(min, count + d)));
  return (
    <div className="flex items-center justify-between rounded-2xl bg-coal p-2">
      <button type="button" aria-label="Una in meno" className="size-14 rounded-xl bg-ash text-3xl font-bold" onClick={() => step(-1)}>−</button>
      <p className="font-display text-5xl font-black tabular-nums" aria-live="polite">{count}</p>
      <button type="button" aria-label="Una in più" className="size-14 rounded-xl bg-ash text-3xl font-bold" onClick={() => step(1)}>+</button>
    </div>
  );
}

/** Un turno dell'asta: qui non c'è niente di segreto, quindi il telefono passa senza schermata di mezzo. */
function Raise({ s, lot, top, send, onSkip }: { s: State; lot: Lot; top: React.ReactNode; send: (a: Action) => void; onSkip: () => void }) {
  const max = maxBid(lot.prompt.answers.length);
  const [count, setCount] = useState(s.bid ? s.bid + 1 : 3);
  const open = s.bidder === -1;
  const name = s.players[s.turn]!;
  return (
    <Screen top={top} footer={<>
      <Stepper count={count} min={s.bid + 1} max={max} onChange={setCount} />
      <div className="flex gap-3">
        <Button onClick={() => send({ type: 'raise', count, max })}>Ne dico {count}</Button>
        {!mustBid(s) && <Button tone="quiet" onClick={() => send({ type: 'leave' })}>Lascio</Button>}
      </div>
      {open && s.out.length === 0 && <Button tone="ghost" onClick={onSkip}>Cambia categoria</Button>}</>}>
      <div className="flex items-center gap-3"><Face index={s.turn} size={48} /><p className="min-w-0 text-xl font-bold break-words">Tocca a {name}</p></div>
      <h1 className="mt-4 font-display text-[clamp(1.5rem,7.5vw,2.25rem)] leading-tight font-black">{lot.prompt.text}</h1>
      <p className="mt-2 text-dust">In archivio ce ne sono {lot.prompt.answers.length}.</p>
      <p className="mt-4 text-lg font-semibold text-hot">{mustBid(s) ? 'Hanno lasciato tutti: tocca provarci a te.' : open ? 'Nessuna offerta. Quante ne sai dire?' : `${s.players[s.bidder]} ne promette ${s.bid}. Rilanci?`}</p>
      <p className="mt-4 text-sm text-dust">Ancora in gara: {inRace(s).map((i) => s.players[i]).join(', ')}.</p>
    </Screen>
  );
}

function Bid({ s, lot, top, send, onSkip }: { s: State; lot: Lot; top: React.ReactNode; send: (a: Action) => void; onSkip: () => void }) {
  const [player, setPlayer] = useState<number | null>(null);
  const [count, setCount] = useState(5);
  const max = maxBid(lot.prompt.answers.length);
  return (
    <Screen top={top} footer={<><Button disabled={player === null} onClick={() => send({ type: 'bid', player: player!, count })}>Aggiudicata</Button><Button tone="ghost" onClick={onSkip}>Cambia categoria</Button></>}>
      <p className="font-semibold text-hot">Quanti ne sapete dire?</p>
      <h1 className="font-display text-[clamp(1.5rem,7.5vw,2.25rem)] leading-tight font-black">{lot.prompt.text}</h1>
      <p className="mt-2 text-dust">In archivio ce ne sono {lot.prompt.answers.length}.</p>
      <div className="mt-6"><Stepper count={count} min={1} max={max} onChange={setCount} /></div>
      <h2 className="mt-6 mb-3 text-lg font-bold">Chi ha promesso di più?</h2>
      <div className="grid grid-cols-2 gap-2">
        {s.players.map((n, i) => <button key={i} type="button" aria-pressed={player === i} onClick={() => setPlayer(i)} className={`flex min-h-14 min-w-0 items-center gap-2 rounded-2xl px-2 text-left font-bold ${player === i ? 'bg-hot text-ember' : 'bg-coal'}`}><Face index={i} size={36} /><span className={`min-w-0 break-words ${n.length > 9 ? 'text-sm' : ''}`}>{n}</span></button>)}
      </div>
    </Screen>
  );
}

function Prove({ s, lot, top, send }: { s: State; lot: Lot; top: React.ReactNode; send: (a: Action) => void }) {
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const matcher = useMemo(() => createMatcher(lot.lexicon), [lot]);
  const valid = useMemo(() => new Set(lot.prompt.answers.map((e) => e.id)), [lot]);
  const seconds = secondsFor(s.bid);
  const { left } = useClock(seconds, true, () => send({ type: 'stop' }));
  const nameOf = (id: string) => lot.lexicon.find((e) => e.id === id)!.name;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    const m = matcher.match(value, valid);
    setValue('');
    if (m.status === 'exact' || m.status === 'fuzzy') {
      if (s.found.includes(m.id)) setNote(`${nameOf(m.id)} l'hai già detta.`);
      else { setNote(''); send({ type: 'found', id: m.id }); }
    } else setNote(m.status === 'ambiguous' ? 'Troppo vaga: riscrivila meglio.' : m.status === 'known-invalid' ? `${nameOf(m.id)} non c'entra.` : 'Non la conosco.');
  };
  return (
    <form onSubmit={submit}>
      <Screen top={top} footer={<Button tone="quiet" onClick={() => send({ type: 'stop' })}>Mi arrendo</Button>}>
        <TimeBar left={left} seconds={seconds} />
        <p className="mt-4 text-dust">{s.players[s.bidder]}: {lowerFirst(lot.prompt.text)}</p>
        <p className="font-display text-6xl font-black tabular-nums">{s.found.length}<span className="text-3xl text-dust"> / {s.bid}</span></p>
        <input autoFocus aria-label="Scrivi una risposta" className="field mt-4 min-h-16! text-2xl! font-bold" value={value} maxLength={60} placeholder="Scrivi e invia" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" onChange={(e) => setValue(e.target.value)} />
        <p role="status" className="mt-2 min-h-6 font-semibold text-hot">{note}</p>
        <ul className="mt-2 flex flex-wrap gap-2">{[...s.found].reverse().map((id) => <li key={id} className="rounded-full bg-coal px-3 py-1.5 font-semibold">{nameOf(id)}</li>)}</ul>
      </Screen>
    </form>
  );
}

import { useState, type FormEvent } from 'react';
import rawEstimates from '../../data/estimates.json';
import { BackBar, GameBar } from '../../core/party/party';
import type { Entity } from '../../core/questions/types';
import { drawFresh } from '../../core/random';
import { bestOf } from '../../core/storage/stats';
import { AnswerForm } from '../../core/trivia/AnswerForm';
import { loadPacks, PackPicker, RunScore } from '../../core/trivia/TriviaRun';
import { usePrompts } from '../../core/trivia/usePrompts';
import { TimeBar, useClock } from '../../core/ui/useClock';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';
import {
  canFly, climb, closest, DIRECT_ROUNDS, EVEREST, formatNumber, makeFlight, parseNumber, pointsFor, quickEstimates, ROUNDS, SECONDS, timeLoss, valueOf, withUnit,
  type Estimate, type Round,
} from './logic';

const ESTIMATES = rawEstimates as Estimate[];
interface Flight { rounds: Round[]; golden: number; lexicons: Record<string, Entity[]> }
interface Leg { title: string; value: number | null; note: string; points: number; gained: number; lost: number; altitude: number; golden: boolean }

const meters = (n: number) => `${Math.round(n).toLocaleString('it')} m`;

function Sky({ altitude, moving = 0 }: { altitude: number; moving?: number }) {
  const h = Math.min(1, altitude / 10000);
  return (
    <div className="scene relative -mx-5 -mt-5 mb-5 h-44 overflow-hidden" style={{ background: `linear-gradient(color-mix(in srgb, #0b2350 ${h * 100}%, #4aa3e8), color-mix(in srgb, #2c74b8 ${h * 100}%, #a9dcf7))`, transition: 'background 1s' }}>
      <svg viewBox="0 0 390 176" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full transition-transform duration-1000" style={{ transform: `translateY(${h * 60}%)` }} aria-hidden="true">
        <path d="M0 176V130l60-34 44 24 70-84 26 30 22-18 74 80 40-22 54 34v36z" fill="#2f5d86" /><path d="M174 36l-24 29 14-4 10 10 12-12 14 7z" fill="#fff" />
        <path d="M0 176v-24q90-26 190-8t200-6v38z" fill="#1c4468" />
      </svg>
      <svg viewBox="0 0 80 40" className="absolute left-[38%] h-14 transition-all duration-1000 ease-out" style={{ bottom: `${10 + h * 62}%`, transform: `rotate(${moving > 0 ? -12 : moving < 0 ? 9 : 0}deg)` }} aria-hidden="true">
        <path d="M6 10l10 11-8 5h16l40-1q12-2 12-6t-14-5l-38 1L14 8z" fill="#fff" /><path d="M30 20l14 17h9l-8-17zM34 14L44 3h7l-5 11z" fill="#ffc84a" />
        <circle cx="62" cy="18" r="1.8" fill="#123a63" /><circle cx="55" cy="18" r="1.8" fill="#123a63" /><circle cx="48" cy="18" r="1.8" fill="#123a63" />
      </svg>
      <p className="absolute top-3 left-5 font-display text-3xl font-black text-white tabular-nums [text-shadow:0_1px_8px_#0b235099]">{meters(altitude)}</p>
    </div>
  );
}

function DirectForm({ round, altitude, onAnswer }: { round: Round; altitude: number; onAnswer: (v: number | null, seconds: number) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  const finish = (v: number | null, s: number) => { if (!done) { setDone(true); onAnswer(v, s); } };
  const { elapsed, left } = useClock(SECONDS, !done, () => finish(null, SECONDS));
  const submit = (e: FormEvent) => { e.preventDefault(); const n = parseNumber(value); if (n === null) setError(true); else finish(n, elapsed); };
  return (
    <form onSubmit={submit}>
      <Sky altitude={Math.max(0, altitude - timeLoss(elapsed))} />
      <TimeBar left={left} seconds={SECONDS} />
      <p className="mt-5 font-semibold text-hot">Stima diretta</p>
      <h1 className="font-display text-[clamp(1.35rem,6.6vw,2rem)] leading-tight font-bold">{round.text}</h1>
      <div className="mt-6 flex items-center gap-3 rounded-xl bg-coal pr-4">
        <input autoFocus aria-label="La tua stima" aria-invalid={error} inputMode="decimal" className="field min-h-16! text-3xl! font-bold" placeholder="0" value={value} maxLength={18} enterKeyHint="send"
          onChange={(e) => { setValue(e.target.value); setError(false); }} />
        <span className="shrink-0 text-lg font-semibold text-dust">{round.unit}</span>
      </div>
      <p role="alert" className="mt-2 min-h-6 font-semibold text-hot">{error && 'Scrivi un numero, per esempio 1500 o 2 milioni.'}</p>
      <div className="sticky bottom-0 bg-night pt-1 pb-3"><Button type="submit" disabled={!value.trim()}>Rispondi</Button></div>
    </form>
  );
}

export default function Jetish({ title, storage, rng, onFinish, onExit }: GameProps) {
  const source = usePrompts(storage, rng);
  const [packs, setPacks] = useState(() => loadPacks(storage));
  const [flight, setFlight] = useState<Flight | null>(null);
  const [legs, setLegs] = useState<Leg[]>([]);
  const [index, setIndex] = useState(0);
  const [record, setRecord] = useState<number | null>(null);
  const before = legs[index - 1]?.altitude ?? 0;

  const takeOff = async () => {
    const chosen = await source.draw(packs, ROUNDS - DIRECT_ROUNDS, canFly);
    // Una stima scritta a mano e una ricavata dai dati.
    const known = (await Promise.all((['country', 'movie', 'game', 'console', 'album'] as const).map((k) => source.lexicon(k)))).flat();
    const direct = [{ key: 'estimates', from: ESTIMATES }, { key: 'estimates-quick', from: quickEstimates(known) }].map(({ key, from }) => {
      const d = drawFresh(from, (e) => e.id, storage.get<string[]>(key, []), rng);
      storage.set(key, d.used);
      return d.item;
    });
    setLegs([]);
    setIndex(0);
    setRecord(null);
    setFlight({ ...makeFlight(chosen.map((q) => q.prompt), direct, rng), lexicons: Object.fromEntries(chosen.map((q) => [q.prompt.kind, q.lexicon])) });
  };

  if (!flight) {
    return (
      <Screen top={<BackBar onExit={onExit} />} footer={<Button onClick={takeOff}>Decolla</Button>}>
        <Sky altitude={2500} moving={1} />
        <h1 className="font-display text-4xl font-black">{title}</h1>
        <p className="mt-3 text-lg text-dust">Scrivi la cosa che più si avvicina al numero richiesto. Più sei vicino, più sali.</p>
        <ul className="mt-5 space-y-2">
          <li>Sette round da {SECONDS} secondi, due sono stime secche.</li>
          <li>Dopo 3 secondi perdi 4 metri al secondo. Muoviti.</li>
          <li>Un round nascosto vale doppio. L'Everest è a {meters(EVEREST)}, il massimo è 10.000.</li>
        </ul>
        <p className="mt-5 text-dust">Record: {meters(bestOf('jetish', 'volo'))}</p>
        <PackPicker value={packs} onChange={(p) => { setPacks(p); storage.set('packs', p); }} />
        <p className="mt-3 text-sm text-dust">Qui servono domande con un numero dietro. Se nei pacchetti scelti non bastano, completo con gli altri.</p>
      </Screen>
    );
  }

  if (record !== null) {
    const top = legs.at(-1)!.altitude;
    return (
      <Screen top={<BackBar onExit={onExit} />} footer={<><Button onClick={takeOff}>Altro volo</Button><Button tone="ghost" onClick={() => setFlight(null)}>Cambia pacchetti</Button></>}>
        <Sky altitude={top} />
        <RunScore score={top} max={10000} record={record} unit="metri" />
        <p className="mt-2 text-lg font-semibold">{top >= EVEREST ? 'Hai superato l\'Everest!' : `Ti mancavano ${meters(EVEREST - top)} per l'Everest.`}</p>
        <ol className="mt-5 divide-y divide-ash">
          {legs.map((l, i) => (
            <li key={i} className="py-3">
              <p className="text-sm text-dust">{flight.rounds[i]!.text}</p>
              <p className="flex justify-between gap-3 text-lg font-bold"><span className="min-w-0 break-words">{l.title}</span><span className="shrink-0 tabular-nums">{l.points}{l.golden && ' ×2'}</span></p>
            </li>
          ))}
        </ol>
      </Screen>
    );
  }

  const round = flight.rounds[index]!;
  const golden = flight.golden === index;
  const land = (name: string, value: number | null, note: string, seconds: number) => {
    const points = value === null ? 0 : pointsFor(round, value);
    setLegs([...legs, { title: name, value, note, points, golden, ...climb(before, points, golden, seconds) }]);
  };
  const leg = legs[index];
  const bar = <GameBar right={`${index + 1} di ${ROUNDS}`} onLeave={onExit} note="Il volo in corso va perso." />;

  if (!leg) {
    return (
      <Screen key={index} top={bar}>
        {round.type === 'direct' ? (
          <DirectForm round={round} altitude={before} onAnswer={(v, s) => land(v === null ? 'Nessuna risposta' : withUnit(v, round.unit), v, '', s)} />
        ) : (
          <>
            <AnswerForm text={round.text} prompt={round.prompt} lexicon={flight.lexicons[round.prompt.kind]!} seconds={SECONDS}
              above={(t) => <Sky altitude={Math.max(0, before - timeLoss(t))} />}
              onAnswer={(a) => {
                const e = a.status === 'ok' ? round.prompt.answers.find((x) => x.id === a.id)! : null;
                const other = a.status === 'off-topic' ? flight.lexicons[round.prompt.kind]!.find((x) => x.id === a.id)!.name : a.input;
                land(e?.name ?? (other || 'Nessuna risposta'), e ? valueOf(e, round.field) : null,
                  a.status === 'off-topic' ? 'Esiste, ma qui non c\'entra.' : a.status === 'unknown' ? 'Non la conosco, quindi non so quanto vale.' : a.status === 'timeout' ? 'Tempo scaduto.' : '', a.seconds);
              }} />
          </>
        )}
      </Screen>
    );
  }

  const next = () => {
    if (index + 1 < ROUNDS) { setIndex(index + 1); return; }
    setRecord(bestOf('jetish', 'volo'));
    onFinish({ gameId: 'jetish', mode: 'volo', score: leg.altitude, endedAt: Date.now() });
  };
  const isYear = round.unit === 'anno';
  const off = leg.value === null ? null : Math.abs(leg.value - round.target);
  return (
    <Screen key={`${index}-done`} top={bar} footer={<Button autoFocus onClick={next}>{index + 1 < ROUNDS ? 'Prossimo round' : 'Atterra'}</Button>}>
      <Sky altitude={leg.altitude} moving={leg.altitude - before} />
      {golden && <p className="pop mb-2 inline-block self-start rounded-full bg-hot px-4 py-1 font-bold text-ember">Golden Round: vale doppio!</p>}
      <p className="font-display text-4xl font-black text-hot">+{meters(leg.gained)}</p>
      <p className="text-dust">{leg.points} punti su 125.{leg.lost > 0 && ` Esitazione: −${meters(leg.lost)}`}</p>
      <dl className="mt-5 space-y-3 rounded-2xl bg-coal p-4">
        <div><dt className="text-dust">{round.type === 'direct' ? 'La tua stima' : 'La tua risposta'}</dt><dd className="text-xl font-bold break-words">{leg.title}{round.type === 'target' && leg.value !== null && `: ${withUnit(leg.value, round.unit)}`}</dd>{leg.note && <dd>{leg.note}</dd>}</div>
        <div><dt className="text-dust">{round.type === 'direct' ? 'Valore vero' : 'Obiettivo'}</dt><dd className="text-xl font-bold">{withUnit(round.target, round.unit)}</dd></div>
        {off !== null && <div><dt className="text-dust">Scarto</dt><dd className="text-xl font-bold">{off === 0 ? 'Zero. Centro!' : isYear ? `${off} ${off === 1 ? 'anno' : 'anni'}` : round.unit === 'numero atomico' ? off : withUnit(off, round.unit)}</dd></div>}
      </dl>
      {round.type === 'target' && <p className="mt-4 text-dust">Le più vicine: {closest(round).map((e) => `${e.name} (${formatNumber(valueOf(e, round.field), round.unit).replace(/ di$/, '')})`).join(', ')}</p>}
    </Screen>
  );
}

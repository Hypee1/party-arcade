import { useState } from 'react';
import type { ResolvedPrompt } from '../../core/questions/types';
import { BackBar } from '../../core/party/party';
import { bestOf } from '../../core/storage/stats';
import { TIERS, tierOf } from '../../core/trivia/scoring';
import { loadPacks, PackPicker, RUN_LENGTH, RunList, RunScore, TriviaRun, type RunResult } from '../../core/trivia/TriviaRun';
import { usePrompts, type Question } from '../../core/trivia/usePrompts';
import { Button, Screen, Segmented } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { DepthCurve } from './DepthCurve';

type Mode = 'dive' | 'dive-hard' | 'survival';
const SECONDS: Record<Mode, number> = { dive: 40, 'dive-hard': 25, survival: 40 };
const NOTES: Record<Mode, string> = {
  dive: 'Sette domande, 40 secondi l\'una.', 'dive-hard': 'Sette domande, solo 25 secondi l\'una.', survival: 'Scendi finché non sbagli. Un Miss e risali.',
};
/** Una risposta data nelle ultime 100 vale metà: sapere "Tuvalu" non deve bastare per sempre. */
const MEMORY = 100;
const judge = (p: ResolvedPrompt, id: string) => TIERS[tierOf(p, id)];
/** Un punto vale dieci metri: una run perfetta arriva a 7000. */
const depthOf = (r: RunResult[]) => r.reduce((s, x) => s + x.points, 0) * 10;

function Sea({ results }: { results: RunResult[] }) {
  const depth = depthOf(results);
  const dark = Math.min(1, depth / 5000);
  return (
    <div className="scene relative -mx-5 -mt-5 mb-5 h-28 overflow-hidden" style={{ background: `linear-gradient(color-mix(in srgb, #1c74b8, #04101f ${dark * 100}%), var(--color-night))`, transition: 'background .6s' }}>
      {[12, 34, 58, 79, 91].map((x, i) => <span key={x} className="bubble" style={{ left: `${x}%`, animationDelay: `${-i * 1.3}s`, width: 6 + (i % 3) * 4, height: 6 + (i % 3) * 4 }} />)}
      <svg viewBox="0 0 64 40" className="absolute right-6 bottom-3 h-16" aria-hidden="true">
        <path d="M8 24q0-14 18-14h16q14 0 14 13t-14 13H22Q8 36 8 24z" fill="#ffc84a" /><path d="M24 10V4h10v6zM8 24l-7-7v14z" fill="#e09a1d" />
        <circle cx="40" cy="22" r="7" fill="#061327" /><circle cx="42" cy="20" r="2.4" fill="#5df5d2" />
      </svg>
      <p className="absolute bottom-3 left-5 font-display text-4xl font-black tabular-nums">{depth.toLocaleString('it')} m</p>
    </div>
  );
}

export default function Krillion({ title, storage, rng, onFinish, onExit }: GameProps) {
  const source = usePrompts(storage, rng);
  const [packs, setPacks] = useState(() => loadPacks(storage));
  const [mode, setMode] = useState<Mode>(() => storage.get<Mode>('mode', 'dive'));
  const [run, setRun] = useState<Question[] | null>(null);
  const [done, setDone] = useState<{ results: RunResult[]; record: number } | null>(null);

  const [log, setLog] = useState(() => storage.get<string[]>('said', []));
  const [found, setFound] = useState(() => storage.get<string[]>('found', []));
  const award = (p: ResolvedPrompt, id: string) => {
    const full = judge(p, id);
    const recycled = log.includes(id);
    const nextLog = [id, ...log.filter((x) => x !== id)].slice(0, MEMORY);
    setLog(nextLog);
    storage.set('said', nextLog);
    if (!found.includes(id)) { const f = [...found, id]; setFound(f); storage.set('found', f); }
    return recycled ? { points: Math.ceil(full.points / 2), label: `${full.label}, riciclata`, note: 'L\'avevi già usata da poco: vale metà.' } : full;
  };

  const dive = async () => { storage.set('mode', mode); const q = await source.draw(packs, RUN_LENGTH); setDone(null); setRun(q); };
  // Nella Survival una domanda non torna finché non sono finite tutte: sennò basta ripetere la stessa risposta rara.
  const more = async (asked: string[]) => {
    const extra = await source.draw(packs, RUN_LENGTH, (p) => !asked.includes(p.id));
    return extra.length ? extra : source.draw(packs, RUN_LENGTH);
  };
  const end = (results: RunResult[]) => {
    const score = depthOf(results);
    setDone({ results, record: bestOf('krillion', mode) });
    setRun(null);
    onFinish({ gameId: 'krillion', mode, score, endedAt: Date.now(), details: { answers: results.length } });
  };

  if (run) {
    return <TriviaRun first={run} source={source} seconds={SECONDS[mode]} survival={mode === 'survival'} more={more}
      judge={judge} award={award} missLabel={TIERS.miss.label} scene={(r) => <Sea results={r} />} onEnd={end} onExit={onExit} />;
  }
  if (done) {
    return (
      <Screen top={<BackBar onExit={onExit} />} footer={<><Button onClick={dive}>Altra immersione</Button><Button tone="ghost" onClick={() => setDone(null)}>Cambia impostazioni</Button></>}>
        <RunScore score={depthOf(done.results)} max={mode === 'survival' ? undefined : 7000} record={done.record} unit="metri" />
        {done.results.length > 1 && <DepthCurve results={done.results} />}
        <h2 className="mt-8 font-display text-lg font-bold">Le tue risposte e le gemme nascoste</h2>
        <RunList results={done.results} judge={judge} />
      </Screen>
    );
  }
  return (
    <Screen top={<BackBar onExit={onExit} />} footer={<Button onClick={dive}>Immergiti</Button>}>
      <h1 className="font-display text-4xl font-black">{title}</h1>
      <p className="mt-3 text-lg text-dust">Scrivi una risposta giusta a cui gli altri non penserebbero. Più è rara, più vai a fondo.</p>
      <p className="mt-3 font-semibold">{found.length ? `Risposte diverse trovate finora: ${found.length.toLocaleString('it')}.` : 'Ogni risposta nuova entra nella tua collezione.'}</p>
      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Modalità</h2>
        <Segmented label="Modalità" value={mode} onChange={setMode} options={[{ value: 'dive', label: 'Normale' }, { value: 'dive-hard', label: 'Difficile' }, { value: 'survival', label: 'Survival' }]} />
        <p className="mt-2 text-sm text-dust">{NOTES[mode]}</p>
      </section>
      <PackPicker value={packs} onChange={(p) => { setPacks(p); storage.set('packs', p); }} />
      <section className="mt-8">
        <h2 className="mb-2 font-display text-lg font-bold">Quanto vale</h2>
        <ul className="divide-y divide-ash">
          {Object.values(TIERS).map((t) => <li key={t.label} className="flex justify-between py-2"><span className="font-semibold">{t.label}</span><span className="text-dust tabular-nums">{t.points}</span></li>)}
        </ul>
        <p className="mt-2 text-sm text-dust">Too Clever è la risposta furba che scelgono tutti. Se ricicli una delle tue ultime 100 risposte, vale metà. La rarità è una stima nostra, non un sondaggio.</p>
      </section>
    </Screen>
  );
}

import { useState } from 'react';
import type { ResolvedPrompt } from '../../core/questions/types';
import { BackBar } from '../../core/party/party';
import { bestOf } from '../../core/storage/stats';
import { hopPoints, type HopMode } from '../../core/trivia/scoring';
import { loadPacks, PackPicker, RUN_LENGTH, RunList, RunScore, TriviaRun, type RunResult } from '../../core/trivia/TriviaRun';
import { usePrompts, type Question } from '../../core/trivia/usePrompts';
import { Button, Screen } from '../../core/ui/ui';
import type { GameProps } from '../types';

const MODES: Record<HopMode, { label: string; rule: string; short: string; sky: string; seconds: number; needYear: boolean }> = {
  sky: { label: 'Sky', rule: 'Vince la risposta più ovvia', short: 'La più popolare', sky: '#3f8cff', seconds: 30, needYear: false },
  abyss: { label: 'Abyss', rule: 'Vince la risposta più insolita', short: 'La più insolita', sky: '#0e7c86', seconds: 40, needYear: false },
  past: { label: 'Past', rule: 'Vince la risposta più vecchia', short: 'La più vecchia', sky: '#c0632b', seconds: 30, needYear: true },
  future: { label: 'Future', rule: 'Vince la risposta più recente', short: 'La più recente', sky: '#b5309c', seconds: 30, needYear: true },
};
// Le domande restano nel carattere normale: a pixel la C sembra una O.
const QUESTION = 'text-[clamp(1.4rem,6.8vw,2rem)] leading-tight font-bold';
const total = (r: RunResult[]) => r.reduce((s, x) => s + x.points, 0);

// Omino disegnato a quadretti: una riga per stringa, un colore per lettera.
const HOPPER = ['..hhhh..', '.hhhhhh.', '.fkffkf.', '.ffffff.', '..rrrr..', '.rrrrrr.', '..b..b..', '..b..b..'];
const INK: Record<string, string> = { h: '#ff8df0', f: '#ffd9b0', k: '#21143f', r: '#5df5d2', b: '#f8ecd9' };
const Hopper = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 8 8" className={className} shapeRendering="crispEdges" aria-hidden="true">
    {HOPPER.flatMap((row, y) => [...row].map((c, x) => INK[c] && <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={INK[c]} />))}
  </svg>
);

/** Sette pedane: a ogni risposta l'omino salta sulla successiva, alta quanto i punti. */
function Track({ results, mode }: { results: RunResult[]; mode: HopMode }) {
  const at = results.length - 1;
  return (
    <div className="scene relative -mx-5 -mt-5 mb-5 flex h-36 items-end gap-1 px-5" style={{ background: `linear-gradient(${MODES[mode].sky}, var(--color-night))` }}>
      <span className="absolute top-3 left-5 font-display text-3xl font-black tabular-nums">{total(results)}</span>
      {Array.from({ length: RUN_LENGTH }, (_, i) => {
        const r = results[i];
        return (
          <div key={i} className="flex flex-1 flex-col items-center justify-end">
            {i === Math.max(0, at) && <Hopper className="hop h-9" />}
            <span className="block w-full border-t-4" style={{ height: 10 + (r ? r.points * 0.55 : 0), borderColor: r ? 'var(--color-hot)' : 'var(--color-ash)', background: 'var(--color-ash)', transition: 'height .4s steps(6)' }} />
          </div>
        );
      })}
    </div>
  );
}

export default function Wonderhop({ title, storage, rng, onFinish, onExit }: GameProps) {
  const source = usePrompts(storage, rng);
  const [packs, setPacks] = useState(() => loadPacks(storage));
  const [mode, setMode] = useState<HopMode>('sky');
  const [run, setRun] = useState<Question[] | null>(null);
  const [done, setDone] = useState<{ results: RunResult[]; record: number } | null>(null);
  const m = MODES[mode];
  const label = (p: ResolvedPrompt, id: string, points: number) => {
    if (mode === 'past' || mode === 'future') { const y = p.answers.find((e) => e.id === id)!.year!; return y < 0 ? `${-y} a.C.` : String(y); }
    return points >= 90 ? 'Perfetta!' : points >= 65 ? 'Gran salto' : points >= 35 ? 'Saltino' : 'Inciampo';
  };
  const judge = (p: ResolvedPrompt, id: string) => { const points = hopPoints(p, id, mode); return { points, label: label(p, id, points) }; };

  const start = async (which: HopMode) => {
    const q = await source.draw(packs, RUN_LENGTH, (p) => !MODES[which].needYear || !!p.years);
    setMode(which);
    setDone(null);
    setRun(q);
  };
  const end = (results: RunResult[]) => {
    setDone({ results, record: bestOf('wonderhop', mode) });
    setRun(null);
    onFinish({ gameId: 'wonderhop', mode, score: total(results), endedAt: Date.now() });
  };

  if (run) return <TriviaRun first={run} source={source} seconds={m.seconds} judge={judge} missLabel="Caduta" titleClass={QUESTION} verdictClass="font-pixel font-bold" instruction={`${m.label}: ${m.rule.toLowerCase()}`} scene={(r) => <Track results={r} mode={mode} />} onEnd={end} onExit={onExit} />;
  if (done) {
    return (
      <Screen top={<BackBar onExit={onExit} />} footer={<><Button onClick={() => start(mode)}>Ancora {m.label}</Button><Button tone="ghost" onClick={() => setDone(null)}>Cambia modalità</Button></>}>
        <Track results={done.results} mode={mode} />
        <RunScore score={total(done.results)} max={700} record={done.record} />
        <RunList results={done.results} judge={judge} />
      </Screen>
    );
  }
  return (
    <Screen top={<BackBar onExit={onExit} />}>
      <div className="flex items-end justify-between"><h1 className="font-pixel text-5xl font-bold">{title}</h1><Hopper className="hop h-14" /></div>
      <p className="mt-3 text-lg text-dust">Sette domande, quattro modi di vincere. Tocca una modalità per partire.</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {(Object.keys(MODES) as HopMode[]).map((k) => (
          <button key={k} type="button" onClick={() => start(k)}
            className="min-h-32 rounded-lg p-4 text-left text-white transition-transform active:scale-[0.97]" style={{ background: `color-mix(in srgb, ${MODES[k].sky} 78%, black)` }}>
            <span className="block font-pixel text-3xl font-bold">{MODES[k].label}</span>
            <span className="mt-1 block font-semibold">{MODES[k].short}</span>
            <span className="mt-2 block text-sm">Record {bestOf('wonderhop', k)}</span>
          </button>
        ))}
      </div>
      <PackPicker value={packs} onChange={(p) => { setPacks(p); storage.set('packs', p); }} />
      <p className="mt-3 text-sm text-dust">Past e Future usano solo domande con una data. Se nei pacchetti scelti non bastano, completo con gli altri.</p>
    </Screen>
  );
}

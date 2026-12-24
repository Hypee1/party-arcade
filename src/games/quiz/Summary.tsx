import { useState } from 'react';
import { BackBar } from '../../core/party/party';
import { itemOf, maxOf, recordLabel, recordMode, resultOf, scoreOf, titleOf, type Run, type Turn } from '../../core/quiz/run';
import { alternatives } from '../../core/quiz/score';
import { sayNumber } from '../../core/quiz/numbers';
import type { Question } from '../../core/quiz/types';
import { Button, Screen } from '../../core/ui/ui';
import { Vinyl } from '../../core/ui/Vinyl';
import { GESTURE, HOT } from './games';

export const said = (q: Question, t: Turn): string =>
  t.itemId ? itemOf(q, t.itemId)!.name : t.value !== undefined && q.type === 'estimate' ? sayNumber(t.value, q.unit) : t.outcome === 'neutral' ? `${t.input} (garantita da te)` : t.outcome === 'timeout' ? 'Tempo scaduto' : 'Passo';

export function Summary({ run, title, before, note, share, onAgain, onChange, onExit }: {
  run: Run; title: string; /** Il record prima di questa partita. */ before: number; note?: string; share: string | null; onAgain: () => void; onChange: () => void; onExit: () => void;
}) {
  const score = scoreOf(run), max = maxOf(run), result = resultOf(run);
  const best = titleOf(run);
  const endless = run.config.endless;
  const [shared, setShared] = useState('');
  const isRecord = run.competitive && before > 0 && result > before;
  const send = async () => {
    const text = `${title}: ${score} punti su ${max}. Stesse domande, tocca a te.`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Party Arcade', text, url: share! }); return; }
      await navigator.clipboard.writeText(`${text} ${share}`);
      setShared('Copiato. Incollalo dove vuoi.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setShared('Qui la condivisione non va: copia il collegamento qui sotto.'); }
  };
  return (
    <Screen top={<BackBar onExit={onExit} />} footer={<><Button onClick={onAgain}>Rigioca</Button>{share && <Button tone="quiet" onClick={send}>Sfida un amico</Button>}</>}>
      <div className="flex items-center gap-5">
        <Vinyl mood={result >= 65 || isRecord ? 'felice' : result >= 35 || endless ? 'calmo' : 'boh'} spin className="w-28 shrink-0" />
        <div className="min-w-0">
          <p className="text-lg text-dust">{title}</p>
          <h1 className="font-display text-[clamp(1.4rem,6.6vw,2.1rem)] leading-tight font-black">{best?.title ?? 'La prossima va meglio'}</h1>
        </div>
      </div>
      {best && <p className="mt-3 text-lg leading-snug text-dust">Per «{said(run.rounds[best.turn]!.question, run.turns[best.turn]!)}», {run.turns[best.turn]!.points} punti.</p>}
      <p className="mt-6 flex items-baseline gap-3"><span className="font-display text-6xl leading-none font-black tabular-nums">{score}</span><span className="text-lg text-dust">{endless ? `punti in ${run.turns.length} ${run.turns.length === 1 ? 'domanda' : 'domande'}` : `su ${max} possibili`}</span></p>
      <p className="mt-3 text-lg font-semibold">
        {!run.competitive ? 'Hai garantito tu almeno una risposta: la partita non fa record.' : isRecord ? `Nuovo record: ${result}${endless ? '' : '%'}. Prima era ${before}${endless ? '' : '%'}.` : before > 0 ? `Record ${before}${endless ? '' : '%'}, oggi ${result}${endless ? '' : '%'}.` : endless ? 'È il tuo primo record.' : `${result}% del massimo. È il tuo primo record.`}
        <span className="block font-normal text-dust">{recordLabel(recordMode(run))}</span>
      </p>
      {note && <p className="mt-3 text-dust">{note}</p>}
      {shared && <p role="status" className="mt-3 font-semibold">{shared}</p>}
      {shared.startsWith('Qui') && <input readOnly className="field mt-2" aria-label="Collegamento alla sfida" value={share!} onFocus={(e) => e.target.select()} />}
      <details className="mt-7" open={endless}>
        <summary className="min-h-11 py-2 font-display text-lg font-bold">Turno per turno</summary>
        <ol className="mt-1 divide-y divide-ash">
          {run.turns.map((t, i) => {
            const { question: q, gesture } = run.rounds[i]!;
            const top = alternatives(q, gesture, t.itemId)[0];
            return (
              <li key={i} className="flex gap-3 py-3">
                <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: HOT[gesture] }} aria-hidden="true" />
                <span className="min-w-0 flex-1"><span className="block leading-snug text-dust">{GESTURE[gesture].name}. {q.text}</span><span className="block text-lg font-bold break-words">{said(q, t)}</span>
                  {t.points < t.max && (top || q.type === 'estimate') && <span className="block leading-snug text-dust">{q.type === 'estimate' ? `Era ${sayNumber(q.value, q.unit)}` : `Meglio: ${top!.name}`}</span>}</span>
                <span className="text-xl font-bold tabular-nums">{t.points}</span>
              </li>
            );
          })}
        </ol>
      </details>
      <div className="mt-6"><Button tone="ghost" onClick={onChange}>Cambia impostazioni</Button></div>
    </Screen>
  );
}

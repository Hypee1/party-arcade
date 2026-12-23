import { useState, type ReactNode } from 'react';
import type { PackId, ResolvedPrompt } from '../questions/types';
import { PACKS } from '../questions/types';
import type { GameStorage } from '../storage/storage';
import { GameBar } from '../party/party';
import { Button, Screen } from '../ui/ui';
import { AnswerForm, type Answered } from './AnswerForm';
import { bestAnswers } from './scoring';
import type { Question, usePrompts } from './usePrompts';

export const RUN_LENGTH = 7;
/** Punti per una risposta che il gioco non conosceva e il giocatore garantisce giusta. */
export const DISPUTE_POINTS = 30;

export interface RunResult { prompt: ResolvedPrompt; answer: Answered; points: number; label: string; note?: string; accepted: boolean }
export interface Judged { points: number; label: string; note?: string }

/** Minuscola solo la prima lettera: "Pokémon" e "inizia per A" restano come sono. */
export const lowerFirst = (s: string): string => s[0]!.toLowerCase() + s.slice(1);
export const nameIn = (q: Question, id: string): string => q.lexicon.find((e) => e.id === id)?.name ?? id;

export function PackPicker({ value, onChange }: { value: PackId[]; onChange: (p: PackId[]) => void }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 font-display text-lg font-bold">Pacchetti</h2>
      <div className="flex flex-wrap gap-2">
        {PACKS.map((p) => {
          const on = value.includes(p.id);
          return (
            <button key={p.id} type="button" aria-pressed={on} disabled={on && value.length === 1}
              className={`min-h-11 rounded-full px-4 font-semibold ${on ? 'bg-cream text-night' : 'bg-coal text-dust'}`}
              onClick={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])}>{p.label}</button>
          );
        })}
      </div>
    </section>
  );
}
export const loadPacks = (s: GameStorage): PackId[] => s.get<PackId[]>('packs', PACKS.map((p) => p.id));

/** Il ciclo domanda, verdetto, domanda dopo. Chi lo usa decide punti, aspetto e riepilogo. */
export function TriviaRun({ first, source, seconds, survival, judge, award, missLabel, more, scene, titleClass, verdictClass = 'font-display font-black', instruction, onEnd, onExit }: {
  first: Question[]; source: ReturnType<typeof usePrompts>; seconds: number; survival?: boolean;
  judge: (p: ResolvedPrompt, id: string) => Judged;
  /** Punti veri assegnati a chi gioca, se diversi dal valore della risposta. */ award?: (p: ResolvedPrompt, id: string) => Judged;
  missLabel: string; more?: (asked: string[]) => Promise<Question[]>;
  scene: (results: RunResult[]) => ReactNode; titleClass?: string; verdictClass?: string; instruction?: string;
  onEnd: (r: RunResult[]) => void; onExit: () => void;
}) {
  const [questions, setQuestions] = useState(first);
  const [results, setResults] = useState<RunResult[]>([]);
  const [index, setIndex] = useState(0);
  const q = questions[index]!;
  const last = results[index];

  const answer = (a: Answered) => {
    const trusted = a.status === 'unknown' && source.isAccepted(q.prompt.id, a.input);
    const j = a.status === 'ok' ? (award ?? judge)(q.prompt, a.id) : trusted ? { points: DISPUTE_POINTS, label: 'Garantita da te' } : { points: 0, label: missLabel };
    setResults([...results, { prompt: q.prompt, answer: a, ...j, accepted: a.status === 'ok' || trusted }]);
    if (survival && more && index + 2 >= questions.length) void more(questions.map((x) => x.prompt.id)).then((extra) => setQuestions((old) => [...old, ...extra]));
  };
  const dispute = () => {
    source.accept(q.prompt.id, last!.answer.input);
    setResults(results.map((r, i) => (i === index ? { ...r, points: DISPUTE_POINTS, label: 'Garantita da te', accepted: true } : r)));
  };
  const over = last && (survival ? !last.accepted : index === RUN_LENGTH - 1);
  const top = <GameBar right={survival ? `Domanda ${index + 1}` : `${index + 1} di ${RUN_LENGTH}`} onLeave={onExit} note="La partita in corso va persa." />;

  if (!last) {
    return (
      <Screen key={index} top={top}>
        {scene(results)}
        {instruction && <p className="mb-3 font-semibold text-hot">{instruction}</p>}
        <AnswerForm text={q.prompt.text} prompt={q.prompt} lexicon={q.lexicon} seconds={seconds} onAnswer={answer} titleClass={titleClass} />
      </Screen>
    );
  }
  const a = last.answer;
  const best = bestAnswers(q.prompt, (id) => judge(q.prompt, id).points);
  return (
    <Screen key={`${index}-done`} top={top} footer={<Button autoFocus onClick={() => (over ? onEnd(results) : setIndex(index + 1))}>{over ? 'Vedi com\'è andata' : 'Prossima domanda'}</Button>}>
      {scene(results)}
      <div className="pop">
        <p className={`${verdictClass} text-4xl leading-tight ${last.points > 0 ? 'text-hot' : ''}`}>{last.label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{last.points} punti</p>
      </div>
      <p className="mt-4 text-lg">
        {a.status === 'ok' && <>Hai risposto <b>{nameIn(q, a.id)}</b>. {last.note}</>}
        {a.status === 'off-topic' && <><b>{nameIn(q, a.id)}</b> esiste, ma qui non c'entra.</>}
        {a.status === 'unknown' && (last.accepted ? <><b>{a.input}</b> vale: l'hai garantita tu.</> : <>Non conosco <b className="break-words">{a.input}</b>.</>)}
        {a.status === 'timeout' && 'Tempo scaduto.'}
      </p>
      {a.status === 'unknown' && !last.accepted && (
        <div className="mt-4">
          <Button tone="quiet" onClick={dispute}>Era giusta!</Button>
          <p className="mt-2 text-sm text-dust">Vale {DISPUTE_POINTS} punti e da ora la accetto. Mi fido di te.</p>
        </div>
      )}
      <div className="mt-7 rounded-2xl bg-coal p-4">
        <p className="text-dust">Le migliori per: {lowerFirst(q.prompt.text)}</p>
        <ul className="mt-1">
          {best.map((e) => <li key={e.id} className="flex justify-between gap-3 py-1 font-semibold"><span>{e.name}</span><span className="tabular-nums">{judge(q.prompt, e.id).points}</span></li>)}
        </ul>
      </div>
    </Screen>
  );
}

export function RunList({ results, judge }: { results: RunResult[]; judge: (p: ResolvedPrompt, id: string) => Judged }) {
  return (
    <ol className="mt-3 divide-y divide-ash">
      {results.map((r, i) => {
        const name = r.answer.status === 'ok' ? r.prompt.answers.find((e) => e.id === (r.answer as { id: string }).id)!.name : r.answer.input || 'Nessuna risposta';
        const gems = bestAnswers(r.prompt, (id) => judge(r.prompt, id).points).filter((e) => e.name !== name).slice(0, 2);
        return (
          <li key={i} className="py-3">
            <p className="text-sm text-dust">{r.prompt.text}</p>
            <p className="flex justify-between gap-3 text-lg font-bold"><span className="min-w-0 break-words">{name}</span><span className="tabular-nums">{r.points}</span></p>
            <p className="text-sm text-dust">{r.label}. Potevi scrivere: {gems.map((e) => e.name).join(', ')}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function RunScore({ score, max, record, unit = 'punti' }: { score: number; max?: number; record: number; unit?: string }) {
  return (
    <>
      <p className="font-display text-6xl leading-none font-black tabular-nums">{score.toLocaleString('it')}</p>
      <p className="mt-2 text-lg text-dust">{unit}{max ? ` su ${max.toLocaleString('it')}` : ''}. {score > record ? 'Nuovo record!' : `Il tuo record è ${record.toLocaleString('it')}.`}</p>
    </>
  );
}

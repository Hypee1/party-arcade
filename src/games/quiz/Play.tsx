import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { lexiconOf } from '../../core/quiz/deck';
import { ask, canReview, currentJudge, type JudgeRequest } from '../../core/quiz/judge';
import { readAnswer } from '../../core/quiz/match';
import { readNumber, sayNumber } from '../../core/quiz/numbers';
import { leftMs, limitMs, NEUTRAL_POINTS, roundOf, scoreOf, type Action, type Run } from '../../core/quiz/run';
import { addReport, soundOn, vouch, wasVouched } from '../../core/quiz/store';
import type { Item, Source } from '../../core/quiz/types';
import { beep } from '../../core/ui/sound';
import { Button } from '../../core/ui/ui';
import { Vinyl, type Mood } from '../../core/ui/Vinyl';
import { GESTURE, HOT } from './games';
import { Ticket } from './Ticket';

type Act = (a: Action) => void;
interface Note { text: string; pick?: { label: string; go: () => void }[]; vouch?: string }

function useTick(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

function Clock({ run, act }: { run: Run; act: Act }) {
  const running = run.phase === 'ask' && run.startedAt !== null;
  const now = useTick(running);
  const limit = limitMs(run);
  // Il cronometro si ridisegna cinque volte al secondo: se l'orologio visto qui è indietro, vale quello di partenza.
  const left = leftMs(run, Math.max(now, run.startedAt ?? 0));
  useEffect(() => { if (running && limit && left <= 0) act({ type: 'timeout', attempt: run.attempt, now: Date.now() }); });
  if (!limit) return <span className="text-dust">Senza tempo</span>;
  const s = Math.ceil(left / 1000);
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ash" aria-hidden="true"><span className="block h-full origin-left rounded-full bg-hot transition-transform duration-200 ease-linear" style={{ transform: `scaleX(${left / limit})` }} /></span>
      <span role="timer" className={`w-8 text-right text-lg font-bold tabular-nums ${s <= 5 ? 'text-hot' : ''}`}>{s}</span>
    </span>
  );
}

function Field({ run, act, draft }: { run: Run; act: Act; draft: React.RefObject<string> }) {
  const { question: q, gesture } = roundOf(run);
  const [value, setValue] = useState(draft.current);
  const [note, setNote] = useState<Note | null>(null);
  const [lexicon, setLexicon] = useState<Pick<Item, 'id' | 'name' | 'aliases'>[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); }, []);
  useEffect(() => { let on = true; void lexiconOf(q).then((l) => { if (on) setLexicon(l); }); return () => { on = false; }; }, [q]);
  const preview = useMemo(() => {
    if (q.type !== 'estimate' || !value.trim()) return '';
    const r = readNumber(value, q.unit);
    return r.status === 'ok' ? `Leggo ${sayNumber(r.value, q.unit)}` : '';
  }, [q, value]);
  const now = () => Date.now();
  const answer = (a: { itemId?: string; value?: number; read?: string }) => act({ type: 'answer', attempt: run.attempt, now: now(), input: value.trim(), ...a });
  const retry = (n: Note) => { setNote(n); input.current?.focus(); input.current?.select(); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || run.phase !== 'ask' || pending.current) return;
    if (leftMs(run, now()) <= 0) return act({ type: 'timeout', attempt: run.attempt, now: now() });
    if (q.type === 'estimate') {
      const r = readNumber(text, q.unit);
      if (r.status === 'ok') return answer({ value: r.value });
      if (r.status === 'unsure') return setNote({ text: 'Quale dei due intendi?', pick: r.options.map((v) => ({ label: sayNumber(v, q.unit), go: () => answer({ value: v }) })) });
      return retry({ text: `Qui serve un numero${q.unit === 'anno' ? ', per esempio 1990' : ` in ${q.unit}`}. Il tempo corre ancora, ma non hai perso niente.` });
    }
    const r = readAnswer(q, text, lexicon);
    const nameOf = (id: string) => q.items.find((i) => i.id === id)!.name;
    const propose = (ids: string[], title: string) => {
      input.current?.blur();
      setNote({ text: title, pick: ids.map(id => ({ label: nameOf(id), go: () => answer({ itemId: id, read: nameOf(id) }) })) });
    };
    if (r.status === 'valid') {
      if (r.how === 'fixed') return propose([r.id], 'Intendevi questo? Puoi anche riscrivere la risposta.');
      return answer({ itemId: r.id, ...(r.how !== 'exact' && { read: nameOf(r.id) }) });
    }
    if (r.status === 'ambiguous') return propose(r.options, r.options.length > 1 ? 'Quale intendevi?' : 'Intendevi questo?');
    if (r.status === 'outside') return retry({ text: r.why });
    const missing: Note = { text: wasVouched(q.id, text) ? 'Avevi già accettato questa risposta sul telefono.' : 'Non la riconosco. Prova con altre parole o tienila fuori classifica.', vouch: text };
    const judge = currentJudge();
    if (!judge || !canReview(q, text) || navigator.onLine === false) return retry(missing);
    const attempt = run.attempt;
    const stop = new AbortController();
    pending.current = stop;
    setNote(null);
    act({ type: 'check', attempt, now: now() });
    const request: JudgeRequest = { questionId: q.id, version: run.config.deck, input: text, attemptId: run.config.seed.slice(0, 60) + '-' + attempt };
    void ask(judge, request, q, undefined, stop.signal).then((v) => {
      if (stop.signal.aborted) return;
      pending.current = null;
      act({ type: 'checked', attempt, now: now() });
      if (document.hidden) { act({ type: 'pause', now: now() }); return; }
      if (!v) return retry({ ...missing, text: 'Gemini non è disponibile. Riprova con altre parole o tieni la risposta.' });
      if (v.verdict === 'known_alias') return propose([v.canonicalId!], 'Gemini suggerisce questa interpretazione. Confermi?');
      if (v.verdict === 'plausible_new') return retry({ text: 'Gemini la considera pertinente. Manca una fascia di popolarità, puoi tenerla fuori classifica.', vouch: text });
      if (v.verdict === 'ambiguous') return retry({ text: 'Gemini vede più significati. Prova con una sola idea.' });
      if (v.verdict === 'out_of_scope') return retry({ text: 'Per Gemini è fuori tema. Prova a precisare oppure segnala il dubbio.', vouch: text });
      retry(missing);
    });
  };
  const report = (text: string) => {
    addReport({ question: q.id, text: q.text, input: text, deck: run.config.deck, at: now() });
    vouch(q.id, text);
    act({ type: 'vouch', attempt: run.attempt, now: now(), input: text });
  };
  const year = q.type === 'estimate' && q.unit === 'anno';
  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-lg px-5 pt-2 pb-[calc(0.75rem+var(--sab))]">
      {/* Il posto per i messaggi c'è sempre: quando ne arriva uno, niente salta. */}
      <div className="notes flex flex-col pb-2" role="alert">
        {note ? <p className="leading-snug font-semibold">{note.text}</p> : <p className="text-dust">{preview || (run.phase === 'check' ? 'Gemini sta verificando… Tempo in pausa.' : '')}</p>}
        {(note?.pick || note?.vouch) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {note.pick?.map((p) => <button key={p.label} type="button" onClick={p.go} className="min-h-11 rounded-xl bg-cream px-4 font-bold text-night">{p.label}</button>)}
            {note.vouch && <button type="button" onClick={() => report(note.vouch!)} className="min-h-11 rounded-xl bg-ash px-4 text-left font-semibold">Tienila · {NEUTRAL_POINTS} punti fuori classifica</button>}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <input ref={input} readOnly={run.phase === 'check'} autoFocus className="field min-h-14! flex-1 border-2 border-ash text-xl! font-bold" aria-label={`${GESTURE[gesture].ask}: la tua risposta`} value={value} maxLength={80}
          placeholder={year ? 'Un anno' : GESTURE[gesture].field} inputMode={year ? 'numeric' : q.type === 'estimate' && !/aggiungi/.test(q.rule) ? 'decimal' : 'text'}
          autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="sentences" enterKeyHint="send"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.repeat)) e.preventDefault(); }}
          onChange={(e) => { setValue(e.target.value); draft.current = e.target.value; setNote(null); }} />
        <button type="submit" disabled={!value.trim() || run.phase !== 'ask'} className="min-h-14 rounded-xl bg-hot px-5 text-lg font-bold text-ember transition-transform active:scale-[0.97] disabled:opacity-40">Invia</button>
      </div>
    </form>
  );
}

const moodOf = (run: Run): Mood => {
  if (run.phase !== 'reveal') return 'pensa';
  const t = run.turns.at(-1)!;
  if (t.outcome !== 'valid') return t.outcome === 'neutral' ? 'boh' : 'giu';
  return t.points / t.max >= 0.7 ? 'felice' : t.points / t.max >= 0.35 ? 'calmo' : 'boh';
};

/** Un turno, dalla domanda al biglietto. La colonna è la stessa: cambia solo quello che c'è dentro. */
export function Play({ run, act, onNext, onLeave, sources, intro }: { run: Run; act: Act; onNext: () => void; onLeave: () => void; sources: readonly Source[]; intro: React.ReactNode }) {
  const { question: q, gesture } = roundOf(run);
  const covered = run.phase === 'ready' || (run.phase === 'ask' && run.startedAt === null);
  const choices = q.choices && (q.type === 'target' || q.type === 'timeline') ? q.items : null;
  const reveal = run.phase === 'reveal';
  const nextRef = useRef<HTMLButtonElement>(null);
  const turn = run.turns.at(-1);
  // Se arriva una telefonata mentre si scrive, al ritorno il testo è ancora lì.
  const draft = useRef('');
  useEffect(() => {
    if (!reveal) return;
    draft.current = '';
    if (soundOn()) { const good = turn!.points / turn!.max; [0, 1, 2].slice(0, good >= 0.7 ? 3 : good >= 0.35 ? 2 : 1).forEach((i) => setTimeout(() => beep([392, 494, 587][i]!, 140, 'triangle', 0.1), i * 90)); }
    // Il fuoco arriva dopo un attimo: lo stesso Invio che ha mandato la risposta non deve saltare il biglietto.
    const t = setTimeout(() => nextRef.current?.focus({ preventScroll: true }), 450);
    return () => clearTimeout(t);
  }, [reveal, turn]);
  const last = !run.config.endless && run.index + 1 >= run.rounds.length || (run.config.endless && turn?.points === 0 && reveal);
  return (
    <div style={{ '--color-hot': HOT[gesture] } as React.CSSProperties} className="flex h-[var(--app-h,100dvh)] flex-col pt-[var(--sat)]">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 px-3 pt-1 text-lg">
        <button type="button" className="min-h-11 px-2 font-semibold text-dust" onClick={onLeave}>Esci</button>
        <span className="font-semibold tabular-nums">{run.config.endless ? `Domanda ${run.index + 1}` : `${run.index + 1} di ${run.rounds.length}`}</span>
        <span className="min-w-14 px-2 text-right font-bold tabular-nums"><span className="sr-only">Punti </span>{scoreOf(run)}</span>
      </div>
      {!run.config.endless && <div className="mx-auto flex w-full max-w-lg gap-1 px-5 pb-2" aria-hidden="true">
        {run.rounds.map((_, i) => <div key={i} className={`h-1 grow rounded-full ${i <= run.index ? 'bg-hot' : 'bg-ash'}`} />)}
      </div>}
      {!covered && !reveal && (
        <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-2 pr-3 pl-5">
          <Clock run={run} act={act} />
          <button type="button" className="min-h-11 px-2 font-semibold text-dust" onClick={() => act({ type: 'pass', attempt: run.attempt, now: Date.now() })}>Passo</button>
        </div>
      )}
      <div key={`${run.index}-${covered ? 'c' : reveal ? 'r' : 'a'}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className="mx-auto flex min-h-full w-full max-w-lg flex-col px-5 pt-2 pb-3">
          {covered ? (
            <div className="my-auto text-center">
              <Vinyl spin className="scene mx-auto h-40" />
              {run.phase === 'ready' ? intro : <><h1 className="mt-5 font-display text-3xl font-black">In pausa</h1><p className="mt-2 text-lg text-dust">La domanda è coperta e il tempo è fermo.</p></>}
            </div>
          ) : reveal ? (
            <>
              <p className="mb-3 text-lg leading-snug text-dust">{q.text}</p>
              <Ticket picked={run.rounds[run.index]!} turn={turn!} sources={sources} deck={run.config.deck} />
            </>
          ) : (
            <div className="pt-[2dvh]">
              <Vinyl mood={moodOf(run)} spin className={choices ? "hidden" : "scene mb-3 h-[min(5rem,11dvh)]"} />
              <p className="mb-3 text-base leading-snug font-bold text-hot">{choices ? (gesture === 'bersaglio' ? 'Scegli il più vicino' : gesture === 'antico' ? 'Vai indietro nel tempo' : 'Cerca il più recente') : GESTURE[gesture].ask}</p>
              <h1 className="ask mt-1 font-bold">{q.text}</h1>
              {(q.type === 'target' || q.type === 'timeline') && !q.packs.length && <p className="scene mt-3 leading-snug text-dust">{q.rule}</p>}
              {choices && <div className="mt-5 grid gap-2" role="group" aria-label="Le quattro alternative">
                {choices.map((option, i) => <button key={option.id} type="button" className="choice-row" onClick={() => act({ type: 'answer', attempt: run.attempt, now: Date.now(), input: option.name, itemId: option.id })}>
                  <span aria-hidden="true">{'ABCD'[i]}</span>{option.name}
                </button>)}
              </div>}
              {q.type === 'estimate' && <p className="scene mt-3 leading-snug text-dust">{q.rule}</p>}
            </div>
          )}
        </main>
      </div>
      {covered && <div className="mx-auto w-full max-w-lg px-5 pb-[calc(1rem+var(--sab))]"><Button onClick={() => act({ type: 'start', now: Date.now() })}>{run.phase === 'ready' ? 'Via' : 'Riprendi'}</Button></div>}
      {!covered && !reveal && !choices && <Field key={run.index} run={run} act={act} draft={draft} />}
      {reveal && <div className="mx-auto w-full max-w-lg px-5 pt-2 pb-[calc(1rem+var(--sab))]"><button ref={nextRef} type="button" onClick={onNext} className="min-h-14 w-full rounded-2xl bg-hot px-5 text-lg font-bold text-ember transition-transform active:scale-[0.97]">{last ? 'Vedi com\'è andata' : 'Prossima domanda'}</button></div>}
    </div>
  );
}

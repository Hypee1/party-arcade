import { useMemo, useState, type FormEvent } from 'react';
import { createMatcher } from '../matcher/match';
import type { Entity, ResolvedPrompt } from '../questions/types';
import { TimeBar, useClock } from '../ui/useClock';
import { Button } from '../ui/ui';

export type Answered =
  | { status: 'ok'; id: string; input: string; seconds: number }
  | { status: 'off-topic'; id: string; input: string; seconds: number }
  | { status: 'unknown'; input: string; seconds: number }
  | { status: 'timeout'; input: string; seconds: number };

/** Domanda, tempo e campo di testo. L'ambiguità non costa nulla: si chiede di riscrivere. */
export function AnswerForm({ text, prompt, lexicon, seconds, onAnswer, above, titleClass = 'font-display text-[clamp(1.35rem,6.6vw,2rem)] leading-tight font-bold' }: {
  text: string; prompt: ResolvedPrompt; lexicon: readonly Entity[]; seconds: number;
  onAnswer: (a: Answered) => void; /** Scena sopra il tempo, ridisegnata mentre i secondi passano. */ above?: (elapsed: number) => React.ReactNode; titleClass?: string;
}) {
  const [value, setValue] = useState('');
  const [hint, setHint] = useState('');
  const matcher = useMemo(() => createMatcher(lexicon), [lexicon]);
  const valid = useMemo(() => new Set(prompt.answers.map((e) => e.id)), [prompt]);
  const [done, setDone] = useState(false);
  const { elapsed, left } = useClock(seconds, !done, () => finish({ status: 'timeout', input: value.trim(), seconds }));
  function finish(a: Answered) { if (!done) { setDone(true); onAnswer(a); } }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = value.trim();
    if (!input) return;
    const m = matcher.match(input, valid);
    if (m.status === 'ambiguous') { setHint('Ce n\'è più di una scritta quasi così: riscrivila meglio.'); return; }
    if (m.status === 'none') finish({ status: 'unknown', input, seconds: elapsed });
    else finish({ status: m.status === 'known-invalid' ? 'off-topic' : 'ok', id: m.id, input, seconds: elapsed });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      {above?.(elapsed)}
      <TimeBar left={left} seconds={seconds} />
      <h1 className={`mt-5 ${titleClass}`}>{text}</h1>
      <input autoFocus aria-label="La tua risposta" className="field mt-6 min-h-16! text-2xl! font-bold" value={value} maxLength={60} placeholder="Scrivi qui"
        autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="sentences" enterKeyHint="send"
        onChange={(e) => { setValue(e.target.value); setHint(''); }} />
      <p role="alert" className="mt-2 min-h-6 font-semibold text-hot">{hint}</p>
      <div className="sticky bottom-0 bg-night pt-1 pb-3"><Button type="submit" disabled={!value.trim()}>Rispondi</Button></div>
    </form>
  );
}

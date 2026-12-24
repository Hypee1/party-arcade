import type { Question } from './types.ts';

/**
 * Il giudice facoltativo per le risposte che il mazzo non conosce. È spento: nessuna parte dell'app lo accende.
 * Il gioco parla solo con questa interfaccia, quindi si può provare con un simulatore e senza server.
 */
export type Verdict = 'known_alias' | 'plausible_new' | 'ambiguous' | 'out_of_scope' | 'unknown';
export const VERDICTS: readonly Verdict[] = ['known_alias', 'plausible_new', 'ambiguous', 'out_of_scope', 'unknown'];
export interface JudgeRequest { questionId: string; version: string; input: string; attemptId: string }
export interface JudgeReply { verdict: Verdict; canonicalId: string | null; reason: string }
export interface Judge { review(r: JudgeRequest, signal: AbortSignal): Promise<JudgeReply> }

export const JUDGE: Judge | null = null;
export const JUDGE_TIMEOUT = 4000;

/** Un giudice che si guasta non condanna nessuno: null vuol dire "non lo so, si va avanti come senza". */
export async function ask(judge: Judge, r: JudgeRequest, q: Question, timeout = JUDGE_TIMEOUT): Promise<JudgeReply | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const late = new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(new Error('tempo scaduto')), { once: true }));
    return checkReply(await Promise.race([judge.review(r, stop.signal), late]), q);
  } catch { return null; } finally { clearTimeout(timer); }
}
/** Forma, ID esistente e motivo breve. Tutto il resto, punti compresi, viene ignorato. */
export function checkReply(x: unknown, q: Question): JudgeReply | null {
  if (typeof x !== 'object' || x === null) return null;
  const { verdict, canonicalId, reason } = x as Record<string, unknown>;
  if (!VERDICTS.includes(verdict as Verdict) || typeof reason !== 'string' || !(canonicalId === null || typeof canonicalId === 'string')) return null;
  const known = q.type !== 'estimate' && q.items.some((i) => i.id === canonicalId);
  if (verdict === 'known_alias' ? !known : canonicalId !== null && !known) return null;
  // Un'idea nuova si può esaminare solo in una scena: un fatto mancante resta da verificare.
  if (verdict === 'plausible_new' && q.type !== 'survey') return { verdict: 'unknown', canonicalId: null, reason: 'Da verificare con una fonte.' };
  return { verdict: verdict as Verdict, canonicalId: verdict === 'known_alias' ? (canonicalId as string) : null, reason: reason.slice(0, 160) };
}

/** Il giudice vero sta su un server separato. Qui non c'è nessuna chiave: l'accesso lo dà il server a chi gioca. */
export const remoteJudge = (url: string, token: () => string): Judge => ({
  async review(r, signal) {
    const res = await fetch(url, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${token()}` }, body: JSON.stringify({ ...r, input: r.input.slice(0, 80) }) });
    if (!res.ok) throw new Error(`giudice: ${res.status}`);
    return res.json() as Promise<JudgeReply>;
  },
});

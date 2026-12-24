import type { Question } from './types.ts';

/**
 * Il giocatore abbina il server per la sola sessione corrente. Nessun segreto nel bundle.
 */
export type Verdict = 'known_alias' | 'plausible_new' | 'ambiguous' | 'out_of_scope' | 'unknown';
export const VERDICTS: readonly Verdict[] = ['known_alias', 'plausible_new', 'ambiguous', 'out_of_scope', 'unknown'];
export interface JudgeRequest { questionId: string; version: string; input: string; attemptId: string }
export interface JudgeReply { verdict: Verdict; canonicalId: string | null; reason: string }
export interface Judge { review(r: JudgeRequest, signal: AbortSignal): Promise<JudgeReply> }

export const JUDGE_TIMEOUT = 6500;
let paired: Judge | null = null;
export const currentJudge = () => paired;
export function disconnectJudge() { paired = null; }
export function attachJudge(judge: Judge) { paired = judge; }

/** Solo l'origine compilata dal proprietario, oppure il server locale. Nessun URL dai link sfida. */
export function judgeURL(configured: string, origin: string): string | null {
  try {
    const u = new URL(configured || origin);
    const loopback = ['localhost','127.0.0.1','[::1]'].includes(u.hostname);
    if (!configured && !loopback) return null;
    if (u.protocol !== 'https:' && !(loopback && u.protocol === 'http:')) return null;
    if (u.username || u.password || u.search || u.hash || u.pathname !== '/') return null;
    return u.origin + '/api/answer-review';
  } catch { return null; }
}

export async function connectJudge(url: string, token: string, signal: AbortSignal) {
  if (!/^pa_[a-zA-Z0-9_-]{32,100}$/.test(token)) throw new Error('Usa il codice di gioco pa_ creato dal server. Non inserire la chiave Google.');
  const response = await fetch(url, { signal, redirect: 'error', cache: 'no-store', credentials: 'omit', headers: { authorization: 'Bearer ' + token } });
  if (response.status === 401) throw new Error('Codice di gioco errato.');
  if (!response.ok || (await response.json())?.ready !== true || signal.aborted) throw new Error('Arbitro non disponibile.');
  paired = remoteJudge(url, () => token);
}

export function canReview(q: Question, input: string): boolean {
  // Le stime e le liste delimitate hanno regole verificabili. Solo le scene richiedono interpretazione.
  return q.type === 'survey' && q.id !== 'password' && !q.packs.length &&
    input.trim().length >= 2 && input.length <= 80 && /\p{L}/u.test(input) &&
    !/(?:@|https?:|www\.|(?:\d[ .-]?){7}|AIza[\w-]{15,}|pa_[\w-]{16,}|password|codice fiscale|\biban\b)/i.test(input);
}

/** Un giudice che si guasta non condanna nessuno: null vuol dire "non lo so, si va avanti come senza". */
export async function ask(judge: Judge, r: JudgeRequest, q: Question, timeout = JUDGE_TIMEOUT, parent?: AbortSignal): Promise<JudgeReply | null> {
  const stop = new AbortController();
  if (parent?.aborted) return null;
  const cancel = () => stop.abort();
  parent?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const late = new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(new Error('tempo scaduto')), { once: true }));
    return checkReply(await Promise.race([judge.review(r, stop.signal), late]), q);
  } catch { return null; } finally { clearTimeout(timer); parent?.removeEventListener('abort', cancel); }
}
/** Forma, ID esistente e motivo breve. Tutto il resto, punti compresi, viene ignorato. */
export function checkReply(x: unknown, q: Question): JudgeReply | null {
  if (typeof x !== 'object' || x === null) return null;
  const { verdict, canonicalId, reason } = x as Record<string, unknown>;
  if (!VERDICTS.includes(verdict as Verdict) || typeof reason !== 'string' || !reason.trim() || !(canonicalId === null || typeof canonicalId === 'string')) return null;
  const known = q.type !== 'estimate' && q.items.some((i) => i.id === canonicalId);
  if (verdict === 'known_alias' ? !known : canonicalId !== null) return null;
  // Un'idea nuova si può esaminare solo in una scena: un fatto mancante resta da verificare.
  if (verdict === 'plausible_new' && q.type !== 'survey') return { verdict: 'unknown', canonicalId: null, reason: 'Da verificare con una fonte.' };
  return { verdict: verdict as Verdict, canonicalId: verdict === 'known_alias' ? (canonicalId as string) : null, reason: reason.slice(0, 160) };
}

/** Il giudice vero sta su un server separato. Qui non c'è nessuna chiave: l'accesso lo dà il server a chi gioca. */
export const remoteJudge = (url: string, token: () => string): Judge => ({
  async review(r, signal) {
    const res = await fetch(url, { method: 'POST', signal, credentials: 'omit', redirect: 'error', cache: 'no-store', headers: { 'content-type': 'application/json', authorization: `Bearer ${token()}` }, body: JSON.stringify({ ...r, input: r.input.slice(0, 80) }) });
    if (!res.ok) throw new Error(`giudice: ${res.status}`);
    return res.json() as Promise<JudgeReply>;
  },
});

// Sulla copia privata l'autenticazione è gestita dal server. Il client non riceve la chiave.
const privateJudge: Judge = {
  async review(r, signal) {
    const s = await fetch('/api/answer-review', {method:'POST',signal,cache:'no-store',redirect:'error',
      headers:{'content-type':'application/json','x-party-arcade':'1'},body:JSON.stringify(r)});
    if (!s.ok) throw new Error('Verifica non disponibile');
    return await s.json() as JudgeReply;
  }
};
let revision = 0;
export async function refreshPrivateJudge(): Promise<{ ready: boolean; model: string } | null> {
  const n = ++revision;
  try {
    const r = await fetch('/api/gemini',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500)});
    if(!r.ok) throw new Error();
    const status = await r.json() as {ready:boolean; model:string};
    if (typeof status.ready !== 'boolean') throw new Error();
    if (n === revision) paired = status.ready ? privateJudge : null;
    return status;
  } catch { if (n === revision) paired = null; return null; }
}

import { createReviewer } from '../../../server/giudice.ts';
import { dropKey, loadKey, saveKey, spend, type Saved } from './chiave.ts';
import { loadDeck } from './deck.ts';
import { API, gemini } from './gemini.ts';
import { attachJudge, disconnectJudge, type Judge, type JudgeReply } from './judge.ts';
import { romeDay } from './select.ts';

/**
 * Lo stesso arbitro del server, con gli stessi controlli, ma acceso dentro l'app: parla con Google direttamente dal telefono.
 * Parte da solo a ogni apertura se su questo telefono c'è una chiave.
 */
export type Problem = 'chiave' | 'rete' | 'limite' | 'modello';
export interface Status { ready: boolean; model: string; problem?: Problem }

interface Listed { name: string; supportedGenerationMethods?: string[] }
/** Il modello leggero più recente fra quelli che la chiave può usare davvero. Le versioni di prova restano fuori. */
export function pickModel(models: readonly Listed[]): string | null {
  const best = (kind: RegExp) => models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .flatMap((m) => { const v = kind.exec(m.name); return v ? [{ id: m.name.replace('models/', ''), v: Number(v[1]) }] : []; })
    .sort((a, b) => b.v - a.v)[0]?.id;
  return best(/^models\/gemini-(\d+(?:\.\d+)?)-flash-lite$/) ?? best(/^models\/gemini-(\d+(?:\.\d+)?)-flash$/) ?? null;
}
const problemOf = (status: number): Problem => (status === 429 ? 'limite' : status === 400 || status === 401 || status === 403 ? 'chiave' : 'rete');

async function modelFor(key: string): Promise<{ model: string } | { problem: Problem }> {
  try {
    const r = await fetch(`${API}/models?pageSize=1000`, { headers: { 'x-goog-api-key': key }, cache: 'no-store', signal: AbortSignal.timeout(9000) });
    if (!r.ok) return { problem: problemOf(r.status) };
    const model = pickModel(((await r.json()) as { models?: Listed[] }).models ?? []);
    return model ? { model } : { problem: 'modello' };
  } catch { return { problem: 'rete' }; }
}

export async function phoneJudge({ key, model }: Saved): Promise<Judge> {
  const deck = await loadDeck();
  const token = crypto.randomUUID();
  const client = gemini(key, model);
  const review = createReviewer({
    enabled: true, deck, tokens: [token], timeout: 6000, perMinute: 10,
    call: (ask, signal) => (spend(romeDay(Date.now())) ? client.call(ask, signal) : Promise.reject(new Error('limite'))),
  });
  return {
    async review(r) {
      // Con i pacchetti accesi la versione è quella del mazzo unito: le domande per tutti sono le stesse.
      const version = r.version.startsWith(`${deck.version}0`) ? deck.version : r.version;
      const res = await review(new Request('https://telefono.invalid/api/answer-review', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ ...r, version }) }));
      if (!res.ok) throw new Error(`arbitro: ${res.status}`);
      return await res.json() as JudgeReply;
    },
  };
}

let turn = 0;
let waking: Promise<Status> | null = null;
/** A ogni apertura: si accende subito, poi chiede a Google se la chiave vale ancora. Senza rete resta pronto per quando torna. */
export const wake = (): Promise<Status> => (waking ??= (async () => {
  const saved = loadKey();
  if (!saved) return { ready: false, model: '' };
  const mine = ++turn;
  const judge = await phoneJudge(saved);
  if (mine !== turn) return { ready: false, model: '' };
  attachJudge(judge);
  const found = await modelFor(saved.key);
  if (mine !== turn) return { ready: false, model: '' };
  if ('problem' in found) {
    if (found.problem === 'chiave') { disconnectJudge(); return { ready: false, model: saved.model, problem: found.problem }; }
    return { ready: true, model: saved.model, problem: found.problem };
  }
  // Google ritira i modelli vecchi: se è cambiato si passa a quello nuovo senza chiedere nulla.
  if (found.model !== saved.model) {
    const next = { key: saved.key, model: found.model };
    const updated = await phoneJudge(next);
    if (mine !== turn) return { ready: false, model: '' };
    saveKey(next);
    attachJudge(updated);
  }
  return { ready: true, model: found.model };
})());

/** La chiave si salva solo dopo che Google l'ha riconosciuta. */
export async function install(key: string): Promise<Status> {
  const found = await modelFor(key);
  if ('problem' in found) return { ready: false, model: '', problem: found.problem };
  const saved = { key, model: found.model };
  const judge = await phoneJudge(saved);
  turn++;
  saveKey(saved);
  attachJudge(judge);
  const status: Status = { ready: true, model: found.model };
  waking = Promise.resolve(status);
  return status;
}
export function uninstall(): void {
  turn++;
  dropKey();
  disconnectJudge();
  waking = null;
}

import { checkReply, JUDGE_TIMEOUT, type JudgeReply } from '../src/core/quiz/judge.ts';
import { normalize } from '../src/core/matcher/normalize.ts';
import { readAnswer } from '../src/core/quiz/match.ts';
import type { Deck } from '../src/core/quiz/types.ts';
import { judgeAsk, type Call } from '../scripts/quiz/gemini.ts';

/**
 * C · Il giudice durante la partita. NON è acceso, NON è pubblicato e l'app non lo chiama: è il pezzo pronto per chi un domani
 * avesse un server suo, un pubblico adatto e un contratto a posto con Google. Vive fuori dal sito, perché un sito statico non può tenere segreti.
 * È una funzione da Request a Response: gira uguale su Node, Deno, Workers o dentro un test.
 */
export interface Options {
  /** L'interruttore generale. Spento finché qualcuno non lo accende apposta. */
  enabled: boolean;
  deck: Deck; call: Call;
  /** Gettoni di chi può entrare, uno per persona. Si generano a caso, almeno 24 caratteri. */
  tokens: readonly string[];
  /** Solo per il browser: CORS non è un controllo d'accesso, quello lo fanno i gettoni. */
  origin?: string;
  perMinute?: number; perDay?: number;
  /** Tetto di chiamate al modello in un giorno, di tutti insieme. È il budget. */
  budget?: number;
  timeout?: number; cacheMs?: number; now?: () => number;
}
const MAX_BODY = 1000, MAX_INPUT = 80, MAX_CACHE = 5000;
const DAY = 86_400_000;

/** Confronto a tempo costante: il tempo di risposta non deve dire quante lettere sono giuste. */
function same(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ b.charCodeAt(i);
  return d === 0;
}

export function createReviewer(o: Options): (r: Request) => Promise<Response> {
  const { perMinute = 6, perDay = 60, budget = 300, timeout = JUDGE_TIMEOUT, cacheMs = 7 * DAY, now = Date.now } = o;
  if (o.enabled && o.tokens.some((t) => t.length < 24)) throw new Error('Gettone troppo corto');
  const used = new Map<string, number[]>();
  const cache = new Map<string, { at: number; reply: JudgeReply }>();
  const flying = new Map<string, Promise<JudgeReply | null>>();
  let day = 0, spent = 0;
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', ...(o.origin && { 'access-control-allow-origin': o.origin, 'access-control-allow-headers': 'authorization, content-type', vary: 'origin' }) };
  const say = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });

  return async (r) => {
    if (new URL(r.url).pathname !== '/api/answer-review') return say(404, { error: 'non esiste' });
    if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (r.method !== 'POST') return say(405, { error: 'solo POST' });
    if (!o.enabled) return say(503, { error: 'spento' });
    const given = /^Bearer (.+)$/.exec(r.headers.get('authorization') ?? '')?.[1] ?? '';
    let who = -1;
    o.tokens.forEach((t, i) => { if (same(given, t)) who = i; });
    if (who < 0) return say(401, { error: 'gettone non valido' });

    const t = now();
    const mine = (used.get(String(who)) ?? []).filter((x) => t - x < DAY);
    if (mine.length >= perDay || mine.filter((x) => t - x < 60_000).length >= perMinute) return say(429, { error: 'troppe richieste' });
    used.set(String(who), [...mine, t]);

    if (Number(r.headers.get('content-length') ?? 0) > MAX_BODY) return say(413, { error: 'troppo lungo' });
    const raw = await r.text();
    if (raw.length > MAX_BODY) return say(413, { error: 'troppo lungo' });
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw) as Record<string, unknown>; } catch { return say(400, { error: 'JSON non valido' }); }
    // Quattro campi e basta. Punti, regole o istruzioni mandati dal telefono non vengono nemmeno letti.
    const { questionId, version, input, attemptId } = body ?? {};
    if (![questionId, version, input, attemptId].every((x) => typeof x === 'string' && x.length > 0) || (input as string).length > MAX_INPUT || (attemptId as string).length > 80) return say(400, { error: 'campi non validi' });
    if (version !== o.deck.version) return say(409, { error: 'mazzo diverso' });
    const q = o.deck.questions.find((x) => x.id === questionId);
    if (!q) return say(404, { error: 'domanda sconosciuta' });
    if (q.type === 'estimate') return say(400, { error: 'un numero lo legge il gioco' });

    // Se la risposta si riconosce da sola, il modello non serve.
    const local = readAnswer(q, input as string);
    if (local.status === 'valid') return say(200, { verdict: 'known_alias', canonicalId: local.id, reason: 'È già nel mazzo.' });
    if (local.status === 'outside') return say(200, { verdict: 'out_of_scope', canonicalId: null, reason: local.why });

    const key = JSON.stringify([version, q.id, 'it', q.rule, normalize(input as string)]);
    const hit = cache.get(key);
    if (hit && t - hit.at < cacheMs) return say(200, hit.reply);
    const today = Math.floor(t / DAY);
    if (today !== day) { day = today; spent = 0; }

    // Due invii uguali nello stesso momento fanno una chiamata sola.
    let job = flying.get(key);
    if (!job) {
      if (spent >= budget) return say(429, { error: 'budget finito per oggi' });
      spent++;
      job = (async () => {
        const stop = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const late = new Promise<never>((_, no) => { timer = setTimeout(() => { stop.abort(); no(new Error('tempo scaduto')); }, timeout); });
          return checkReply(await Promise.race([o.call(judgeAsk(q, input as string), stop.signal), late]), q);
        } catch { return null; } finally { clearTimeout(timer); flying.delete(key); }
      })();
      flying.set(key, job);
    }
    const reply = await job;
    // Un guasto non è una sentenza: non si ricorda e il telefono va avanti come se il giudice non ci fosse.
    if (!reply) return say(502, { error: 'nessuna risposta utile' });
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: t, reply });
    return say(200, reply);
  };
}

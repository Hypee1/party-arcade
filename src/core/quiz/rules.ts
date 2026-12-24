import { overlaps } from './match.ts';
import type { Gesture, Profile, Question, Source } from './types.ts';

/**
 * Le regole su quali domande si possono giocare. Le usano sia il comando che genera il mazzo sia l'app:
 * scriverle due volte vorrebbe dire, prima o poi, averne due versioni diverse.
 */
export const GESTURES: Record<Question['type'], readonly Gesture[]> = {
  survey: ['coro', 'fuori'], category: ['coro', 'fuori'], timeline: ['antico', 'recente'], target: ['bersaglio'], estimate: ['stima'],
};
export const MAX_WORDS = 22;
export const wordsIn = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Difetti che tengono una domanda fuori dal mazzo. Vuoto = si può giocare. */
export function defects(q: Question, sources: ReadonlyMap<string, Source>): string[] {
  const out: string[] = [];
  const bad = (when: boolean, why: string) => { if (when) out.push(why); };
  bad(q.status !== 'approvata', 'è una bozza');
  bad(!q.text.trim() || !q.rule.trim() || !q.family, 'manca testo, criterio o famiglia');
  bad(wordsIn(q.text) > MAX_WORDS && q.origin !== 'storico', `testo di ${wordsIn(q.text)} parole`);
  bad(!q.modes.length || q.modes.some((m) => !GESTURES[q.type].includes(m)), 'modalità non compatibile con il tipo');
  bad(q.sources.some((s) => !sources.has(s)), 'fonte sconosciuta');
  bad(q.origin === 'fonte' && !q.sources.length, 'dato senza fonte');
  bad(q.packs.length === 0 && q.origin === 'storico', 'dato storico non riverificato nel mazzo per tutti');
  if (q.type === 'estimate') {
    bad(!(q.value > 0) || !(q.tolerance > 0) || !q.unit, 'valore, unità o tolleranza non validi');
    return out;
  }
  const ids = new Set(q.items.map((i) => i.id));
  bad(ids.size !== q.items.length, 'risposte con lo stesso id');
  if (q.type === 'survey') {
    bad(q.items.length < 12, `solo ${q.items.length} concetti`);
    bad(new Set(q.items.map((c) => c.band)).size < 3, 'meno di tre fasce');
    bad((q.vague ?? []).some((v) => v.options.some((o) => !ids.has(o))), 'risposta vaga che rimanda a un concetto inesistente');
    out.push(...overlaps(q));
  }
  if (q.type === 'timeline') {
    bad(q.items.some((i) => !Number.isInteger(i.year)), 'manca un anno');
    bad(new Set(q.items.map((i) => i.year)).size < 3, 'gli anni sono quasi tutti uguali');
  }
  if (q.type === 'target') {
    bad(q.items.some((i) => !Number.isFinite(i.value) || (q.scale === 'log' && i.value <= 0)), 'misura non valida');
    bad(!(q.tolerance > 0) || new Set(q.items.map((i) => i.value)).size < 4, 'bersaglio troppo facile o tolleranza non valida');
  }
  bad(q.type === 'category' && new Set(q.items.map((i) => i.weight)).size < 3, 'risposte tutte uguali');
  return out;
}

/** La stessa domanda può andare bene per qualcuno e non per altri. Qui non si deroga mai. */
export function allowed(q: Question, p: Profile, gesture: Gesture, expired: ReadonlySet<string> = new Set()): boolean {
  return q.status === 'approvata'
    && q.modes.includes(gesture)
    && q.packs.every((x) => p.packs.includes(x))
    && !(p.onlyPacks && !q.packs.length)
    && !(!q.packs.length && p.exclude.includes(q.theme))
    && !q.sources.some((s) => expired.has(s));
}
export const expiredOn = (sources: readonly Source[], day: string): Set<string> => new Set(sources.filter((s) => s.expires && s.expires <= day).map((s) => s.id));

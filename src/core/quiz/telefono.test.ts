import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import raw from '../../data/quiz/mazzo.json';
import { DAILY, hasKey, loadKey, spend } from './chiave';
import { ask, currentJudge } from './judge';
import type { Deck } from './types';

const deck = raw as unknown as Deck;
const q = deck.questions.find((x) => x.id === 'mezzanotte-aprire')!;
const KEY = 'chiave-finta-solo-per-i-test';
const NEW = { verdict: 'plausible_new', canonicalId: null, reason: 'Ci sta.' };
const model = (id: string, how = 'generateContent') => ({ name: `models/${id}`, supportedGenerationMethods: [how] });
let models = [model('gemini-3.1-flash-lite')], list = 200;
const net = vi.fn(async (url: string, _o?: RequestInit) => (url.includes(':generateContent')
  ? Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(NEW) }] } }] })
  : list === 200 ? Response.json({ models }) : new Response('{}', { status: list })));
const posts = () => net.mock.calls.filter(([u]) => u.includes(':generateContent'));
const load = async () => { vi.resetModules(); return { t: await import('./telefono'), j: await import('./judge') }; };
const request = { questionId: q.id, version: deck.version, input: 'zanzariera', attemptId: 'a' };

beforeEach(async () => { models = [model('gemini-3.1-flash-lite')]; list = 200; net.mockClear(); vi.stubGlobal('fetch', net); (await import('./chiave')).dropKey(); });
afterEach(() => vi.unstubAllGlobals());

it('sceglie il modello leggero più nuovo e scarta prove e modelli che non scrivono testo', async () => {
  const { t } = await load();
  expect(t.pickModel([model('gemini-2.5-flash-lite'), model('gemini-3.1-flash-lite'), model('gemini-9-flash-lite-preview'), model('gemini-8-flash-lite', 'embedContent'), model('gemini-4-pro')])).toBe('gemini-3.1-flash-lite');
  expect(t.pickModel([model('gemini-3-flash')])).toBe('gemini-3-flash');
  expect(t.pickModel([])).toBeNull();
});
it('una chiave rifiutata non si salva e non accende nulla', async () => {
  const { t, j } = await load();
  list = 400;
  expect(await t.install(KEY)).toMatchObject({ ready: false, problem: 'chiave' });
  const c = await import('./chiave');
  expect(c.hasKey()).toBe(false);
  expect(j.currentJudge()).toBeNull();
});
it('installata una volta, alla riapertura giudica da sola e la chiave viaggia solo nell\'intestazione verso Google', async () => {
  const { t, j } = await load();
  expect(await t.install(KEY)).toEqual({ ready: true, model: 'gemini-3.1-flash-lite' });
  expect(await j.ask(j.currentJudge()!, request, q)).toMatchObject({ verdict: 'plausible_new' });
  expect(posts()).toHaveLength(1);
  for (const [url, o] of net.mock.calls) {
    expect(url.startsWith('https://generativelanguage.googleapis.com/')).toBe(true);
    expect(url + String(o?.body ?? '')).not.toContain(KEY);
  }
  t.uninstall();
  expect(j.currentJudge()).toBeNull();
  expect((await import('./chiave')).hasKey()).toBe(false);
});
it('all\'apertura: senza rete resta pronto, con chiave revocata si spegne, col modello ritirato passa al nuovo', async () => {
  const first = await load();
  const c = await import('./chiave');
  const open = async () => { c.saveKey({ key: KEY, model: 'gemini-3.1-flash-lite' }); first.t.uninstall(); c.saveKey({ key: KEY, model: 'gemini-3.1-flash-lite' }); return first.t.wake(); };
  list = 503;
  expect(await open()).toMatchObject({ ready: true, problem: 'rete' });
  expect(first.j.currentJudge()).not.toBeNull();
  list = 403;
  expect(await open()).toMatchObject({ ready: false, problem: 'chiave' });
  expect(first.j.currentJudge()).toBeNull();
  list = 200; models = [model('gemini-4-flash-lite')];
  expect(await open()).toEqual({ ready: true, model: 'gemini-4-flash-lite' });
  expect(c.loadKey()?.model).toBe('gemini-4-flash-lite');
});
it('funziona anche con i pacchetti accesi e si ferma al tetto del giorno', async () => {
  const { t, j } = await load();
  await t.install(KEY);
  expect(await j.ask(j.currentJudge()!, { ...request, version: `${deck.version}0abc` }, q)).toMatchObject({ verdict: 'plausible_new' });
  let n = 0;
  while (spend('2030-01-01')) n++;
  expect(n).toBe(DAILY);
  expect(spend('2030-01-02')).toBe(true);
});
it('senza chiave non succede niente', () => {
  expect(hasKey()).toBe(false);
  expect(loadKey()).toBeNull();
  expect(currentJudge()).toBeNull();
  expect(ask).toBeTypeOf('function');
});

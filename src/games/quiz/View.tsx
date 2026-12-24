import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BackBar } from '../../core/party/party';
import { decodeChallenge, encodeChallenge, type Pace } from '../../core/quiz/challenge';
import { loadDeck, loadFullDeck } from '../../core/quiz/deck';
import { newRun, recordMode, resultOf, maxOf, roundOf, scoreOf, step, type Action, type Run, type RunConfig } from '../../core/quiz/run';
import { allowed, expiredOn, GESTURES } from '../../core/quiz/rules';
import { dailySeed, draw, romeDay, RUN_LENGTH, slotsFor, type Picked, type QuizMode } from '../../core/quiz/select';
import { DEFAULT_EXPERT, dropSession, loadDaily, loadExpert, loadPace, loadProfile, loadRecent, loadSession, remember, saveDaily, saveExpert, savePace, saveProfile, saveSession, setSound, soundOn, type Session } from '../../core/quiz/store';
import { EVERYONE, isStandard, type Deck, type Profile } from '../../core/quiz/types';
import { bestOf } from '../../core/storage/stats';
import { unlockAudio } from '../../core/ui/sound';
import { Button, Dialog, Screen, Segmented, Toggle } from '../../core/ui/ui';
import { Vinyl } from '../../core/ui/Vinyl';
import { GAMES } from '../registry';
import type { GameProps } from '../types';
import { FilterSheet, PackChips, profileLabel } from './Filters';
import { GAME_OF, MODE_OF, PACE_LABEL, PACE_NOTE, RULES } from './games';
import { Arbitro } from './Arbitro';
import { Play } from './Play';
import { Summary } from './Summary';

const SITE = 'https://hypee1.github.io/party-arcade/';
const linkTo = (code: string) => `${Capacitor.isNativePlatform() ? SITE : location.origin + location.pathname}#sfida=${code}`;
const sayDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('it', { day: 'numeric', month: 'long' });
const minutes = (n: number, pace: Pace) => `circa ${Math.max(1, Math.round((n * (pace === 'svelto' ? 30 : 42)) / 60))} minuti`;
const newSeed = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

interface Offer { rounds: Picked[]; config: RunConfig }
type Special = { kind: 'oggi' } | { kind: 'sfida'; code: string } | null;
const specialOf = (arg: string): Special => (arg === 'oggi' ? { kind: 'oggi' } : arg.startsWith('sfida=') ? { kind: 'sfida', code: arg.slice(6) } : null);

const titleOfMode = (m: QuizMode) => GAMES.find((g) => g.id === GAME_OF[m])!.title;

export default function Quiz({ id, title, onFinish, onExit, arg = '' }: GameProps) {
  const [expert, setExpert] = useState(arg === 'intenditori');
  const mode: QuizMode = id === 'fuori-coro' && expert ? 'intenditori' : MODE_OF[id]!;
  const [profile, setProfile] = useState(loadProfile);
  const [packs, setPacks] = useState(loadExpert);
  const [pace, setPace] = useState(loadPace);
  const [endless, setEndless] = useState(false);
  const [sound, setSoundOn] = useState(soundOn);
  const [filters, setFilters] = useState(false);
  const [special, setSpecial] = useState<Special>(() => specialOf(arg));
  const [saved, setSaved] = useState<Session | null>(loadSession);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [clash, setClash] = useState<(() => void) | null>(null);
  const [problem, setProblem] = useState('');
  const [run, setRun] = useState<Run | null>(null);
  const [record, setRecord] = useState(0);
  const live = useRef<Run | null>(null);

  const full = mode === 'intenditori' || profile.packs.length > 0;
  const [decks, setDecks] = useState<{ small: Deck | null; full: Deck | null }>({ small: null, full: null });
  const [failed, setFailed] = useState(false);
  const fetchDecks = useCallback((wantFull: boolean) => {
    setFailed(false);
    loadDeck().then((small) => setDecks((d) => ({ ...d, small })), () => setFailed(true));
    if (wantFull) loadFullDeck().then((f) => setDecks((d) => ({ ...d, full: f })), () => setFailed(true));
  }, []);
  // Una partita ripresa o una sfida possono venire dai pacchetti: lì servono anche le loro fonti.
  const needFull = full || (run !== null && decks.small !== null && run.config.deck !== decks.small.version);
  useEffect(() => fetchDecks(needFull), [fetchDecks, needFull]);
  const deck = full ? decks.full : decks.small;

  /** Unico punto da cui cambia la partita: quello che si vede, quello salvato e il record restano d'accordo. */
  const act = useCallback((a: Action) => {
    const cur = live.current;
    if (!cur) return;
    let next = step(cur, a);
    if (next === cur) return;
    if (next.phase === 'ask' && next.startedAt !== null && (cur.phase === 'ready' || next.index !== cur.index)) remember(roundOf(next).question);
    if (next.phase === 'end' && !next.recorded) {
      const gameId = GAME_OF[next.config.mode], m = recordMode(next), score = resultOf(next);
      setRecord(bestOf(gameId, m));
      onFinish({ gameId, mode: m, score, endedAt: Date.now(), details: { punti: scoreOf(next), massimo: maxOf(next), domande: next.turns.length } });
      if (next.config.day) saveDaily({ day: next.config.day, result: score, score: scoreOf(next), max: maxOf(next) });
      next = step(next, { type: 'recorded' });
    }
    live.current = next;
    saveSession({ game: GAME_OF[next.config.mode], run: next });
    // Il campo deve comparire dentro lo stesso tocco, sennò l'iPhone non apre la tastiera.
    flushSync(() => setRun(next));
  }, [onFinish]);

  useEffect(() => {
    const pause = () => { const r = live.current; if (r?.phase === 'ask') act({ type: 'pause', now: Date.now() }); };
    const hidden = () => { if (document.visibilityState === 'hidden') pause(); };
    document.addEventListener('visibilitychange', hidden);
    addEventListener('pagehide', pause);
    return () => { document.removeEventListener('visibilitychange', hidden); removeEventListener('pagehide', pause); };
  }, [act]);

  const open = (r: Run) => { live.current = r; setRun(r); };
  const leave = () => {
    const r = live.current;
    if (r && r.phase !== 'end') saveSession({ game: GAME_OF[r.config.mode], run: r.startedAt === null ? r : step(r, { type: 'pause', now: Date.now() }) });
    onExit();
  };
  const resume = (s: Session) => open({ ...s.run, startedAt: null, phase: s.run.phase === 'check' ? 'ask' : s.run.phase });
  // "Riprendi" dalla Home arriva dritto alla domanda coperta.
  useEffect(() => { if (arg === 'riprendi') { const s = loadSession(); if (s) resume(s); } }, [arg]);

  const start = (o: Offer, go: boolean) => {
    const begin = () => {
      setOffer(null); setClash(null); setSpecial(null);
      const r = newRun(o.config, o.rounds);
      open(r);
      if (go) act({ type: 'start', now: Date.now() });
    };
    const half = loadSession();
    if (half) { setSaved(half); setClash(() => begin); } else begin();
  };

  const today = romeDay(Date.now());
  const playFree = () => {
    if (!deck) return;
    if (sound) unlockAudio();
    const p: Profile = mode === 'intenditori' ? { exclude: [], packs, onlyPacks: true } : profile;
    const standard = mode === 'intenditori' ? [...packs].sort().join() === [...DEFAULT_EXPERT].sort().join() : isStandard(profile);
    const seed = newSeed();
    const d = draw(deck, { mode, profile: p, seed, day: today, recent: loadRecent() });
    const config: RunConfig = { mode, pace, standard, seed, deck: deck.version, ...(endless && mode === 'intenditori' && { endless: true }) };
    if (!d.rounds.length) return setProblem('Con questi filtri non resta nessuna domanda per questo gioco. Riaccendi un tema o un pacchetto.');
    setProblem('');
    if (d.short && !config.endless) return setOffer({ rounds: d.rounds, config });
    start({ rounds: d.rounds, config }, true);
  };
  const next = () => {
    const r = live.current;
    if (!r) return;
    let more: Picked[] | undefined;
    const pool = decks.full ?? deck;
    if (r.config.endless && r.index + 1 >= r.rounds.length && pool) {
      more = draw(pool, { mode: r.config.mode, profile: { exclude: [], packs, onlyPacks: true }, seed: `${r.config.seed}-${r.index}`, day: today, recent: loadRecent(), skip: r.rounds.map((x) => ({ id: x.question.id, family: x.question.family })) }).rounds;
    }
    act({ type: 'next', attempt: r.attempt, now: Date.now(), more });
  };

  const clashDialog = clash && saved && (
    <Dialog title="C'è una partita a metà" body={`Sei alla domanda ${saved.run.index + 1} di ${saved.run.rounds.length}. Se ne inizi un'altra, quella si perde.`} confirm="Inizia la nuova" cancel="Riprendi quella"
      onConfirm={() => { dropSession(); setSaved(null); clash(); }} onCancel={() => { setClash(null); setOffer(null); setSpecial(null); resume(saved); }} />
  );

  if (run?.phase === 'end') {
    const source = [decks.small, decks.full].find((d) => d?.version === run.config.deck);
    return <Summary run={run} title={run.config.day ? 'Sfida del giorno' : titleOfMode(run.config.mode)} before={record} share={source && !run.config.endless ? linkTo(encodeChallenge(source, run.config.mode, run.config.pace, run.rounds)) : null}
      note={run.config.day ? 'È quella che conta per oggi. A mezzanotte, ora italiana, ne arriva un\'altra.' : undefined}
      onAgain={() => { live.current = null; setRun(null); if (run.config.shared || run.config.day) { setSpecial(null); } else playFree(); }}
      onChange={() => { live.current = null; setRun(null); }} onExit={onExit} />;
  }
  if (run) {
    const c = run.config, sources = [...(decks.full ?? decks.small)?.sources ?? []];
    return <Play run={run} act={act} onNext={next} onLeave={leave} sources={sources} intro={
      <><h1 className="mt-5 font-display text-3xl leading-tight font-black">{c.day ? `Sfida del ${sayDay(c.day)}` : c.shared ? `Ti hanno sfidato a ${titleOfMode(c.mode)}` : titleOfMode(c.mode)}</h1>
        <p className="mt-3 text-lg text-dust">{run.rounds.length} domande, {minutes(run.rounds.length, c.pace)}. {c.day ? 'Le stesse per tutti, e conta solo la prima volta.' : PACE_NOTE[c.pace]}</p></>} />;
  }
  if (special) return <><SpecialStart special={special} decks={decks} today={today} title={title} failed={failed} retry={() => fetchDecks(true)} onExit={onExit} onSkip={() => setSpecial(null)} onStart={(o) => start(o, true)} />{clashDialog}</>;

  const expired = deck ? expiredOn(deck.sources, today) : new Set<string>();
  const wanted: Profile = mode === 'intenditori' ? { exclude: [], packs, onlyPacks: true } : profile;
  const gestures = [...new Set(slotsFor(mode, RUN_LENGTH, () => 0).flat())];
  const available = deck?.questions.filter((q) => GESTURES[q.type].some((g) => gestures.includes(g) && allowed(q, wanted, g, expired))).length;
  return (
    <Screen top={<BackBar onExit={onExit} />} footer={<>
      <div className="min-h-6" role="alert">{(problem || failed) && <p className="font-semibold">{failed ? 'Non riesco a leggere le domande. Controlla la rete e riprova: la prima volta serve.' : problem}</p>}</div>
      {failed ? <Button onClick={() => fetchDecks(full)}>Riprova</Button> : <Button disabled={!deck} onClick={playFree}>{deck ? 'Inizia' : 'Preparo le domande...'}</Button>}</>}>
      <div className="flex items-center gap-4">
        <Vinyl className="w-24 shrink-0" />
        <h1 className="font-display text-[clamp(1.7rem,8.4vw,2.5rem)] leading-tight font-black">{title}</h1>
      </div>
      {id === 'fuori-coro' && <div className="mt-6"><Segmented label="Tipo di domande" value={expert ? 'e' : 'i'} onChange={(v) => { setExpert(v === 'e'); setProblem(''); }} options={[{ value: 'i', label: 'Vita quotidiana' }, { value: 'e', label: 'Archivio' }]} /></div>}
      <ul className="mt-5 space-y-2 text-lg leading-snug text-dust">
        {(mode === 'intenditori' ? ['Categorie vere: Stati, film, campioni, miti. Vale la risposta giusta che conoscono in pochi.', 'Sono le vecchie domande specialistiche, separate dal mazzo principale.'] : RULES[id]!).map((r) => <li key={r}>{r}</li>)}
      </ul>
      {arg === 'vecchia-rotta' && <p className="mt-4 rounded-2xl bg-coal p-4 leading-snug">Il gioco che stava qui si è diviso in tre. La risposta più popolare è qui, la più insolita è in <a className="font-bold underline" href="#fuori-coro">La più rara</a>, le date sono in <a className="font-bold underline" href="#riavvolgi">Prima o dopo?</a>.</p>}
      {saved && <div className="mt-6"><Button tone="cream" onClick={() => resume(saved)}>Riprendi · {saved.run.index + 1} di {saved.run.rounds.length}</Button></div>}
      <section className="mt-7">
        <h2 className="mb-3 text-lg font-bold">Ritmo</h2>
        <Segmented label="Ritmo" value={pace} onChange={(p) => { setPace(p); savePace(p); }} options={(Object.keys(PACE_LABEL) as Pace[]).map((p) => ({ value: p, label: PACE_LABEL[p] }))} />
        <p className="mt-2 text-dust">{PACE_NOTE[pace]}</p>
      </section>
      {mode === 'intenditori' ? (
        <section className="mt-7">
          <h2 className="mb-3 text-lg font-bold">Pacchetti</h2>
          <PackChips value={packs} onChange={(p) => { setPacks(p); saveExpert(p); setProblem(''); }} />
          <div className="mt-4"><Toggle label="Senza fine" hint="Vai avanti finché non fai zero punti." checked={endless} onChange={setEndless} /></div>
        </section>
      ) : (
        <button type="button" onClick={() => setFilters(true)} className="mt-7 flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-coal px-4 py-3 text-left">
          <span><span className="block font-semibold">{profileLabel(profile)}</span><span className="block text-dust">{available === undefined ? 'Conto le domande...' : `${available} domande per questo gioco`}</span></span><span className="font-bold">Cambia</span>
        </button>
      )}
      <div className="mt-4"><Toggle label="Suoni" hint="Una nota quando arriva il biglietto." checked={sound} onChange={(v) => { setSoundOn(v); setSound(v); if (v) unlockAudio(); }} /></div>
      {['mix','coro','fuori'].includes(mode) && <Arbitro />}
      {id === 'mix' && <CodeForm onCode={(code) => { setProblem(''); setSpecial({ kind: 'sfida', code }); }} />}
      {filters && <FilterSheet value={profile} onChange={(p) => { setProfile(p); saveProfile(p); setProblem(''); }} onClose={() => setFilters(false)} />}
      {offer && <Dialog title={`Ne restano ${offer.rounds.length}`} body="Con questi filtri non ci sono abbastanza domande diverse per una partita intera." confirm={offer.rounds.length === 1 ? 'Gioca un round' : `Gioca ${offer.rounds.length} round`} cancel="Cambia filtri" onConfirm={() => start(offer, true)} onCancel={() => { setOffer(null); if (mode !== 'intenditori') setFilters(true); }} />}
      {clashDialog}
    </Screen>
  );
}

function CodeForm({ onCode }: { onCode: (code: string) => void }) {
  const [text, setText] = useState('');
  const code = text.trim().replace(/^.*#sfida=/, '');
  return (
    <details className="mt-4">
      <summary className="min-h-11 py-2 font-semibold">Ho un codice sfida</summary>
      <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code) onCode(code); }}>
        <input className="field flex-1" aria-label="Codice o collegamento della sfida" placeholder="Incolla qui" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        <button type="submit" disabled={!code} className="min-h-12 rounded-xl bg-cream px-4 font-bold text-night disabled:opacity-40">Apri</button>
      </form>
    </details>
  );
}

/** Sfida del giorno e sfide ricevute: domande già decise, niente impostazioni. */
function SpecialStart({ special, decks, today, title, failed, retry, onExit, onSkip, onStart }: {
  special: NonNullable<Special>; decks: { small: Deck | null; full: Deck | null }; today: string; title: string; failed: boolean; retry: () => void; onExit: () => void; onSkip: () => void; onStart: (o: Offer) => void;
}) {
  const daily = special.kind === 'oggi';
  const done = daily ? loadDaily(today) : null;
  let offer: Offer | null = null, head = '', body = '', wait = false;
  if (!decks.small) wait = true;
  else if (daily) {
    const seed = dailySeed(today, decks.small.version);
    const d = draw(decks.small, { mode: 'mix', profile: EVERYONE, seed, day: today });
    offer = { rounds: d.rounds, config: { mode: 'mix', pace: 'normale', standard: true, seed, deck: decks.small.version, ...(done ? { shared: true } : { day: today }) } };
    head = done ? 'Oggi l\'hai già fatta' : `Sfida del ${sayDay(today)}`;
    body = done ? `${done.score} punti su ${done.max}. Puoi rifarla per gusto: resta valida la prima.` : `${d.rounds.length} domande, ${minutes(d.rounds.length, 'normale')}. Sono le stesse per tutti, e conta solo la prima volta.`;
  } else {
    let c = decodeChallenge(decks.small, special.code);
    let deck = decks.small;
    if (c.status === 'expired') { if (decks.full) { deck = decks.full; c = decodeChallenge(deck, special.code); } else wait = true; }
    if (c.status === 'ok') {
      offer = { rounds: c.rounds, config: { mode: c.mode, pace: c.pace, standard: true, seed: special.code, deck: deck.version, shared: true } };
      head = `Ti hanno sfidato a ${titleOfMode(c.mode)}`;
      body = `${c.rounds.length} domande, ritmo ${PACE_LABEL[c.pace].toLowerCase()}, ${minutes(c.rounds.length, c.pace)}. Sono le stesse di chi ti ha mandato il collegamento.`;
    } else { head = c.status === 'expired' ? 'Sfida scaduta' : 'Codice non leggibile'; body = c.status === 'expired' ? 'È stata fatta con una versione diversa delle domande o delle regole, quindi i punti non si potrebbero confrontare. Fatevene mandare una nuova.' : 'Manca un pezzo del codice. Chiedi di rimandartelo intero.'; }
  }
  useEffect(() => { if (wait && decks.small) retry(); }, [wait, decks.small, retry]);
  return (
    <Screen center top={<BackBar onExit={onExit} />} footer={<>{failed ? <Button onClick={retry}>Riprova</Button> : <Button disabled={!offer} onClick={() => offer && onStart(offer)}>{wait ? 'Preparo le domande...' : done ? 'Rifalla' : 'Via'}</Button>}<Button tone="ghost" onClick={onSkip}>Gioca a {title}</Button></>}>
      <div className="text-center">
        <Vinyl spin mood={!wait && !offer ? 'boh' : 'calmo'} className="mx-auto h-44" />
        <h1 className="mt-6 font-display text-3xl leading-tight font-black">{failed ? 'Domande non scaricate' : head}</h1>
        <p className="mt-3 text-lg text-dust">{failed ? 'La prima volta serve la rete. Dopo, si gioca anche senza.' : body}</p>
      </div>
    </Screen>
  );
}

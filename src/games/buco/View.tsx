import { useState, type FormEvent, type ReactNode } from 'react';
import bankDeck from '../../data/party/buco-banco.json';
import lightDeck from '../../data/party/buco.json';
import darkDeck from '../../data/party/buco-nero.json';
import { asCards, CustomCards, DeckInfo, useDeck } from '../../core/party/deck';
import { GameBar, listNames, Pass, PartySetup, SAVED_NOTE, Scoreboard, useSession } from '../../core/party/party';
import { Face } from '../../core/ui/Face';
import { Button, Screen, Segmented, Toggle } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { BANK, fill, isOver, leaders, reduce, safe, split, start, withBlank, writersOf, type Action, type State } from './logic';

type Mood = 'leggero' | 'misto' | 'nero';
const MOODS: Record<Mood, string> = {
  leggero: 'Situazioni assurde, niente morti.', misto: 'Un po\' e un po\'.', nero: 'Funerali, eredità, ultime parole. Non con la nonna a tavola.',
};
const same = (x: string) => x;

export default function Buco({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const [mood, setMood] = useState<Mood>(() => storage.get<Mood>('umore', 'misto'));
  const [goal, setGoal] = useState(() => storage.get('traguardo', 5));
  const [bank, setBank] = useState(() => storage.get('banco', true));
  const base = mood === 'leggero' ? lightDeck : mood === 'nero' ? darkDeck : [...lightDeck, ...darkDeck];
  const cards = useDeck(storage, base, same, rng);
  const ideas = useDeck(storage, bankDeck, same, rng, '-banco');
  const deal = () => ({ card: withBlank(cards.draw()), bank: bank ? ideas.draw() : undefined });
  if (!s) {
    return <PartySetup title={title} min={3} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => { const d = deal(); save(start(p, d.card, goal, d.bank)); }}
      rules={['Esce una frase con un buco. A turno ognuno lo riempie in segreto, con una parola o poche di più.', 'Il giudice legge tutto ad alta voce senza sapere chi ha scritto cosa, poi premia quella che lo fa ridere di più.', 'Un punto a chi l\'ha scritta. Al giro dopo il giudice cambia.']}>
      <h2 className="mt-7 mb-2 font-display text-lg font-bold">Umorismo</h2>
      <Segmented label="Umorismo" value={mood} onChange={(v) => { setMood(v); storage.set('umore', v); }} options={[{ value: 'leggero', label: 'Leggero' }, { value: 'misto', label: 'Misto' }, { value: 'nero', label: 'Nero' }]} />
      <p className="mt-2 text-dust">{MOODS[mood]}</p>
      <h2 className="mt-6 mb-2 font-display text-lg font-bold">Si vince a</h2>
      <Segmented label="Punti per vincere" value={goal} onChange={(v) => { setGoal(v); storage.set('traguardo', v); }} options={[{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 8, label: '8' }, { value: 0, label: 'Mai' }]} />
      <div className="mt-5"><Toggle label="Gioca anche il telefono" hint="Aggiunge una risposta sua. Se il giudice premia quella, nessuno prende punti." checked={bank} onChange={(v) => { setBank(v); storage.set('banco', v); }} /></div>
      <DeckInfo {...cards} what="frasi" />
      <CustomCards title="Aggiungi frasi vostre" labels={['Una frase, con ___ al posto del buco']} {...asCards(cards)} />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Giro ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  const judge = s.players[s.judge]!;
  const writer = writersOf(s)[s.turn] ?? 0;

  if (s.phase === 'card') {
    return (
      <Screen center top={top} footer={<Button onClick={() => send({ type: 'open' })}>Si comincia a scrivere</Button>}>
        <p className="flex items-center gap-3 text-lg"><Face index={s.judge} size={44} sly /> <span>Giudica <b>{judge}</b>. Leggi ad alta voce:</span></p>
        <Phrase card={s.card} className="mt-6" />
      </Screen>
    );
  }
  if (s.phase === 'pass') return <Pass key={s.turn} name={s.players[writer]!} index={writer} top={top} action="tocca a me" note="Gli altri non devono guardare." onOpen={() => send({ type: 'open' })} />;
  if (s.phase === 'write') return <Write key={s.turn} s={s} top={top} idea={ideas.draw} onDone={(text) => send({ type: 'answer', text, rng })} />;
  if (s.phase === 'judgePass') return <Pass key="giudice" name={judge} index={s.judge} top={top} action="giudico io" note="Leggi ogni frase ad alta voce, con la faccia più seria che hai." onOpen={() => send({ type: 'open' })} />;
  if (s.phase === 'read') {
    const last = s.reading === s.entries.length - 1;
    return (
      <Screen key={s.reading} center top={top} footer={<Button onClick={() => send({ type: 'nextRead' })}>{last ? 'Scelgo la migliore' : 'La prossima'}</Button>}>
        <p className="text-lg text-dust">{s.reading + 1} di {s.entries.length}, ad alta voce</p>
        <Phrase card={s.card} text={s.entries[s.reading]!.text} className="pop mt-4" />
      </Screen>
    );
  }
  if (s.phase === 'pick') return <Pick s={s} top={top} onPick={(entry) => send({ type: 'pick', entry })} />;

  const won = s.entries[s.chosen]!;
  const names = won.who.filter((w) => w !== BANK).map((w) => s.players[w]!);
  const over = isOver(s);
  const finish = () => { onFinish({ gameId: 'buco-nero', mode: 'classica', score: Math.max(...s.scores), endedAt: Date.now() }); save(null); };
  const again = () => send({ type: 'next', ...deal() });
  return (
    <Screen top={top} footer={over
      ? <><Button onClick={finish}>Finisci la partita</Button><Button tone="ghost" onClick={again}>Ancora un giro</Button></>
      : <><Button onClick={again}>Altra frase</Button><Button tone="ghost" onClick={finish}>Finisci la partita</Button></>}>
      {over && <p className="mb-3 font-display text-2xl leading-tight font-black text-hot">{leaders(s).length > 1 ? `Vincono ${listNames(leaders(s).map((i) => s.players[i]!))}!` : `Ha vinto ${s.players[leaders(s)[0]!]}!`}</p>}
      <div className="pop rounded-3xl bg-hot p-6 text-ember">
        <p className="text-2xl leading-snug font-bold break-words">{fill(s.card, won.text)}</p>
        <p className="mt-4 text-lg font-semibold">{names.length ? `L'ha scritta ${listNames(names)}.` : 'L\'ha scritta il telefono. Zero punti a tutti, vergognatevi.'}</p>
      </div>
      {s.entries.length > 1 && (
        <section className="mt-6">
          <h2 className="mb-1 font-display text-lg font-bold">Le altre</h2>
          <ul className="divide-y divide-ash">
            {s.entries.filter((_, i) => i !== s.chosen).map((e) => <li key={e.text} className="py-2"><span className="font-semibold break-words">{e.text}</span> <span className="text-dust">{listNames(e.who.map((w) => (w === BANK ? 'il telefono' : s.players[w]!)))}</span></li>)}
          </ul>
        </section>
      )}
      <Scoreboard players={s.players} scores={s.scores} points={s.points} />
      {s.wins.length > 1 && <Best s={s} />}
    </Screen>
  );
}

function Phrase({ card, text, className = '' }: { card: string; text?: string; className?: string }) {
  const [before, after] = split(card);
  return (
    <h1 className={`text-[clamp(1.5rem,7.5vw,2.25rem)] leading-snug font-bold break-words ${className}`}>
      {before}{text ? <mark className="rounded-lg bg-hot box-decoration-clone px-2 text-ember">{text}</mark> : <><span className="sr-only">(buco)</span><span aria-hidden="true" className="inline-block h-[0.85em] w-24 rounded-lg bg-ash align-[-0.08em]" /></>}{after}
    </h1>
  );
}

function Write({ s, top, idea, onDone }: { s: State; top: ReactNode; idea: () => string; onDone: (text: string) => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) onDone(text); };
  return (
    <form onSubmit={submit}>
      <Screen top={top} footer={<Button type="submit" disabled={!text.trim()}>Conferma e nascondi</Button>}>
        <p className="font-semibold text-hot">Fai ridere {s.players[s.judge]}</p>
        <Phrase card={s.card} text={text.trim() || undefined} className="mt-1" />
        <input autoFocus className="field mt-6 min-h-14! text-xl! font-bold" aria-label="La parola che manca" placeholder="Una parola, o poche" maxLength={45} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="none" enterKeyHint="done" />
        <button type="button" onClick={() => setText(idea())} className="mt-3 min-h-11 rounded-2xl bg-coal px-4 font-semibold">Non mi viene niente, pesca tu</button>
      </Screen>
    </form>
  );
}

function Pick({ s, top, onPick }: { s: State; top: ReactNode; onPick: (entry: number) => void }) {
  const [held, setHeld] = useState<number | null>(null);
  return (
    <Screen top={top} footer={<Button disabled={held === null} onClick={() => held !== null && onPick(held)}>{held === null ? 'Tocca quella che ti fa ridere' : 'Vince questa'}</Button>}>
      <Phrase card={s.card} text={held === null ? undefined : s.entries[held]!.text} />
      <ul className="mt-5 space-y-3" aria-label="Le risposte">
        {s.entries.map((e, i) => (
          <li key={e.text}><button type="button" aria-pressed={held === i} onClick={() => setHeld(i)} className={`min-h-14 w-full rounded-2xl px-4 py-3 text-left text-lg leading-snug font-bold break-words ${held === i ? 'bg-cream text-night' : 'bg-coal'}`}>{e.text}</button></li>
        ))}
      </ul>
    </Screen>
  );
}

/** Le frasi che hanno vinto, da rileggere o da mandare nel gruppo. */
function Best({ s }: { s: State }) {
  const [note, setNote] = useState('');
  const text = s.wins.map((w) => `• ${fill(w.card, w.text)}`).join('\n');
  const send = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Buco nero', text }); return; }
      await navigator.clipboard.writeText(text);
      setNote('Copiate, incollale dove vuoi.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setNote('Non riesco a condividerle da qui.'); }
  };
  return (
    <details className="mt-7">
      <summary className="min-h-11 cursor-pointer py-2 font-display text-lg font-bold">Le frasi che hanno vinto ({s.wins.length})</summary>
      <ul className="mt-2 space-y-3">{s.wins.map((w, i) => <li key={i} className="leading-snug break-words">{fill(w.card, w.text)}</li>)}</ul>
      <div className="mt-4"><Button tone="quiet" onClick={() => void send()}>Mandale nel gruppo</Button></div>
      <p role="status" className="mt-2 text-dust">{note}</p>
    </details>
  );
}

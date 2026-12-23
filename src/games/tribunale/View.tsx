import { useState } from 'react';
import deck from '../../data/party/tribunale.json';
import wordDeck from '../../data/party/tribunale-parole.json';
import styleDeck from '../../data/party/tribunale-stili.json';
import { GameBar, Pass, PartySetup, SAVED_NOTE, Scoreboard, Table, useSession } from '../../core/party/party';
import { asCards, CustomCards, DeckInfo, useDeck } from '../../core/party/deck';
import { Face } from '../../core/ui/Face';
import { Timer } from '../../core/ui/Timer';
import { Button, Screen, Toggle } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { jurorsOf, makeRoles, reduce, safe, start, type Action, type Case, type State } from './logic';

export default function Tribunale({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const [hands, setHands] = useState(() => storage.get('mano', false));
  const charges = useDeck(storage, deck, (x) => x, rng);
  const words = useDeck(storage, wordDeck, (x) => x, rng, '-parole');
  const styles = useDeck(storage, styleDeck, (x) => x, rng, '-stili');
  /** Accusa e obbligo si pescano a parte: la stessa accusa non dà mai lo stesso processo. */
  const draw = (): Case => (rng() < 0.4 ? { charge: charges.draw(), style: styles.draw() } : { charge: charges.draw(), word: words.draw() });
  if (!s) {
    return <PartySetup title={title} min={3} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw(), makeRoles(p.length, 1, rng), hands))}
      rules={['A turno uno finisce sotto processo per qualcosa di imperdonabile. Un altro fa l\'accusa.', 'Trenta secondi a testa col telefono in mano. Poi il telefono gira tra gli altri, che votano in segreto.', '2 punti a chi vince. L\'imputato ne prende uno in più se rispetta l\'obbligo che legge solo lui: infilare una parola nella difesa, o parlare come un personaggio.']}>
      <div className="mt-6"><Toggle label="Voto per alzata di mano" hint="Più veloce: la giuria vota insieme, senza far girare il telefono." checked={hands} onChange={(v) => { setHands(v); storage.set('mano', v); }} /></div>
      <DeckInfo {...charges} what="accuse" />
      <CustomCards title="Aggiungi accuse vostre" labels={['Ha...']} {...asCards(charges)} />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Processo ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;
  const accused = s.players[s.accused]!;
  const prosecutor = s.players[s.prosecutor]!;

  const juror = jurorsOf(s)[s.turn] ?? 0;
  const open = () => send({ type: 'next' });
  if (s.phase === 'prosecutionPass') return <Pass key="pro" name={prosecutor} index={s.prosecutor} top={top} action="attacco" note={`Hai 30 secondi per far condannare ${accused}. Partono quando tocchi.`} onOpen={open} />;
  if (s.phase === 'defencePass') return <Pass key="def" name={accused} index={s.accused} top={top} action="mi difendo" note="Leggerai un obbligo che gli altri non devono vedere. Hai 30 secondi, partono quando tocchi." onOpen={open} />;
  if (s.phase === 'votePass') return <Pass key={s.turn} name={s.players[juror]!} index={juror} top={top} action="voto io" note="Il voto è segreto." onOpen={open} />;
  if (s.phase === 'vote' || s.phase === 'jury') return <Jury key={`${s.phase}${s.turn}`} s={s} juror={s.phase === 'vote' ? s.players[juror]! : null} top={top} send={send} />;
  if (s.phase === 'table') return <Table title={s.charge} note={`Telefono al centro. ${accused}, in piedi:`} action="Leggi il verdetto" top={top} onOpen={open} />;

  if (s.phase === 'charge') {
    return (
      <Screen center top={top} footer={<Button onClick={() => send({ type: 'next' })}>Passa all'accusa</Button>}>
        <Face index={s.accused} size={96} />
        <p className="mt-5 text-lg text-dust">Alla sbarra: <b className="text-cream">{accused}</b></p>
        <h1 className="mt-1 font-display text-[clamp(1.6rem,8vw,2.4rem)] leading-tight font-black">{s.charge}</h1>
        <p className="mt-6 flex items-center gap-3 text-lg"><Face index={s.prosecutor} size={40} sly /> Accusa: <b>{prosecutor}</b></p>
      </Screen>
    );
  }
  if (s.phase === 'prosecution' || s.phase === 'defence') {
    const pro = s.phase === 'prosecution';
    return (
      <Screen key={s.phase} top={top} footer={<Button onClick={() => send({ type: 'next' })}>{pro ? 'Passa alla difesa' : 'La giuria decide'}</Button>}>
        <Timer seconds={30} />
        <Face index={pro ? s.prosecutor : s.accused} sly={pro} size={96} />
        <h1 className="mt-4 font-display text-3xl leading-tight font-black">{pro ? `${prosecutor}, distruggi ${accused}` : `${accused}, difenditi`}</h1>
        <p className="mt-3 text-lg text-dust">{s.charge}</p>
        {!pro && <div className="mt-6 rounded-2xl bg-hot p-4 text-ember"><p className="font-semibold">{s.style ? 'Devi parlare' : 'Parola obbligatoria'}</p><p className={`font-display leading-tight font-black ${s.style ? 'text-xl' : 'text-3xl'}`}>{s.style || s.word}</p></div>}
      </Screen>
    );
  }
  return (
    <Screen top={top} footer={<><Button onClick={() => send({ type: 'newCase', c: draw(), roles: makeRoles(s.players.length, s.roundNo + 1, rng) })}>Prossimo processo</Button>
      <Button tone="ghost" onClick={() => { onFinish({ gameId: 'tribunale', mode: 'classica', score: Math.max(...s.scores), endedAt: Date.now() }); save(null); }}>Finisci la partita</Button></>}>
      <div className="pop rounded-3xl bg-hot p-6 text-ember">
        <h1 className="font-display text-[clamp(1.75rem,9.5vw,3rem)] leading-tight font-black">{s.guilty ? 'Colpevole!' : 'Innocente!'}</h1>
        <p className="mt-2 text-lg font-semibold">{s.guilty ? `Vince ${prosecutor}.` : `${accused} la fa franca.`}{s.usedWord && (s.style ? ' E ha recitato la parte.' : ` E ha detto "${s.word}".`)}</p>
        {s.ballots.length > 1 && <p className="mt-1 font-medium">Colpevole {s.ballots.filter((b) => b.guilty).length}, innocente {s.ballots.filter((b) => !b.guilty).length}.</p>}
      </div>
      <Scoreboard players={s.players} scores={s.scores} points={s.points} />
    </Screen>
  );
}

/** Scheda di un giurato quando gira il telefono, oppure voto unico per alzata di mano (juror nullo). */
function Jury({ s, juror, top, send }: { s: State; juror: string | null; top: React.ReactNode; send: (a: Action) => void }) {
  const [used, setUsed] = useState(false);
  const decide = (guilty: boolean) => send(juror ? { type: 'ballot', ballot: { guilty, usedWord: used } } : { type: 'verdict', guilty, usedWord: used });
  return (
    <Screen center top={top} footer={<div className="grid grid-cols-2 gap-3">
      <Button onClick={() => decide(true)}>Colpevole</Button>
      <Button tone="cream" onClick={() => decide(false)}>Innocente</Button></div>}>
      <h1 className="font-display text-3xl leading-tight font-black break-words">{juror ? `${juror}, che ne dici di ${s.players[s.accused]}?` : 'Giuria, al tre alzate la mano'}</h1>
      <p className="mt-3 text-lg text-dust">{juror ? s.charge : 'Votano tutti tranne accusa e imputato. In caso di parità è innocente.'}</p>
      <div className="mt-6"><Toggle label={s.style ? `Ha parlato ${s.style}` : `Ha detto "${s.word}"`} hint={juror ? 'Segnalo solo se è vero: gli dà un punto, basta metà giuria.' : 'Un punto in più alla difesa, anche se perde.'} checked={used} onChange={setUsed} /></div>
    </Screen>
  );
}

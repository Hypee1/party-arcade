import { useEffect, useState } from 'react';
import deck from '../../data/party/bomba.json';
import twistDeck from '../../data/party/bomba-imprevisti.json';
import { GameBar, PartySetup, SAVED_NOTE, useSession } from '../../core/party/party';
import { asCards, CustomCards, DeckInfo, useDeck } from '../../core/party/deck';
import { Face } from '../../core/ui/Face';
import { isIos } from '../../core/ui/ios';
import { beep, boom, unlockAudio } from '../../core/ui/sound';
import { Button, Screen, Toggle } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { alive, fuse, LIVES, reduce, safe, start, type Action, type State } from './logic';

const Bomb = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 120 130" className={className} aria-hidden="true">
    <path d="M78 34q8-26 28-20" fill="none" stroke="#8a7a3a" strokeWidth="6" strokeLinecap="round" /><circle className="spark" cx="107" cy="15" r="9" fill="#ff5436" />
    <rect x="58" y="28" width="30" height="16" rx="4" fill="#4a4738" transform="rotate(18 73 36)" /><circle cx="56" cy="80" r="46" fill="#322f22" />
    <circle cx="41" cy="74" r="6" fill="#ffd62e" /><circle cx="69" cy="74" r="6" fill="#ffd62e" /><path d="M41 96q14-10 28 0" fill="none" stroke="#ffd62e" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

export default function Bomba({ title, storage, rng, onFinish, onExit }: GameProps) {
  const { state: s, save, canResume, resume } = useSession<State>(storage, safe);
  const cards = useDeck(storage, deck, (x) => x, rng);
  const twists = useDeck(storage, twistDeck, (x) => x, rng, '-imprevisti');
  const [wild, setWild] = useState(() => storage.get('imprevisti', true));
  const { draw } = cards;
  /** Un giro su due porta una regola in più. Il primo no: prima si capisce il gioco. */
  const twist = () => (wild && rng() < 0.5 ? twists.draw() : '');
  if (!s) {
    return <PartySetup title={title} min={2} max={12} canResume={canResume} onResume={resume} onExit={onExit} onStart={(p) => save(start(p, draw()))}
      rules={['Esce una categoria. Chi ha il telefono dice una cosa a voce e lo passa subito.', 'Niente ripetizioni. Se la risposta non vale, il telefono resta in mano tua.', `Quando esplode, chi ce l'ha in mano perde una vita. Ne avete ${LIVES} a testa, vince l'ultimo rimasto.`]}>
      <div className="mt-6"><Toggle label="Imprevisti" hint="Un giro su due si aggiunge una regola strana." checked={wild} onChange={(v) => { setWild(v); storage.set('imprevisti', v); }} /></div>
      {isIos() && <p className="mt-4 text-sm text-dust">Togli la modalità silenzioso, sennò la bomba non ticchetta.</p>}
      <DeckInfo {...cards} what="categorie" />
      <CustomCards title="Aggiungi categorie vostre" labels={['Cose che...']} {...asCards(cards)} />
    </PartySetup>;
  }
  const send = (a: Action) => save(reduce(s, a));
  const top = <GameBar right={`Giro ${s.roundNo}`} onLeave={onExit} note={SAVED_NOTE} />;

  if (s.phase === 'ready') {
    return (
      <Screen center top={top} footer={<>
        <Button onClick={() => { unlockAudio(); send({ type: 'light', seconds: fuse(rng) }); }}>Accendi la miccia</Button>
        <Button tone="ghost" onClick={() => send({ type: 'category', category: draw() })}>Cambia categoria</Button></>}>
        {s.last !== null && <p className="mb-6 text-dust">{s.players[s.last]} ha perso una vita. {s.lives[s.last] === 0 ? 'Eliminazione!' : `Vite rimaste: ${s.lives[s.last]}.`}</p>}
        <p className="font-semibold text-hot">Dite a turno</p>
        <h1 className="font-display text-4xl leading-tight font-black">{s.category}</h1>
        {s.twist && <div className="mt-5 rounded-2xl bg-hot p-4 text-ember"><p className="font-semibold">Imprevisto</p><p className="text-xl leading-snug font-bold">{s.twist}</p></div>}
        <p className="mt-5 text-dust">Telefono a chi inizia: {s.last !== null && s.lives[s.last]! > 0 ? s.players[s.last] : s.players[alive(s)[(s.roundNo - 1) % alive(s).length]!]}.</p>
      </Screen>
    );
  }
  if (s.phase === 'ticking') return <Ticking s={s} top={top} onBoom={() => send({ type: 'explode' })} />;
  if (s.phase === 'boom') {
    return (
      <div className="bg-hot text-ember">
        <Screen top={top}>
          <h1 className="pop font-display text-7xl font-black">BUM!</h1>
          <p className="mt-2 mb-5 text-xl font-bold">Chi aveva il telefono in mano?</p>
          <ul className="space-y-2">
            {alive(s).map((i) => (
              <li key={i}><button type="button" onClick={() => send({ type: 'blame', player: i, category: draw(), twist: twist() })} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-ember px-3 text-left text-cream active:scale-[0.98]">
                <Face index={i} /><span className="flex-1 text-lg font-bold">{s.players[i]}</span><span aria-label={`${s.lives[i]} vite`}>{'♥'.repeat(s.lives[i]!)}</span></button></li>
            ))}
          </ul>
        </Screen>
      </div>
    );
  }
  const winner = alive(s)[0]!;
  return (
    <Screen center top={top} footer={<><Button onClick={() => save(start(s.players, draw()))}>Rivincita</Button><Button tone="ghost" onClick={() => save(null)}>Cambia giocatori</Button></>}>
      <div className="text-center">
        <Face index={winner} size={140} className="pop mx-auto" />
        <h1 className="mt-6 font-display text-4xl leading-tight font-black break-words">Sopravvive {s.players[winner]}</h1>
        <p className="mt-3 text-lg text-dust">Dopo {s.roundNo} esplosioni.</p>
        <OnMount run={() => onFinish({ gameId: 'bomba', mode: 'classica', score: s.lives[winner]!, endedAt: Date.now(), details: { winner: s.players[winner] } })} mark={() => { if (storage.get('counted', '') === JSON.stringify(s)) return false; storage.set('counted', JSON.stringify(s)); return true; }} />
      </div>
    </Screen>
  );
}

/** Registra la vittoria una volta sola, anche se la schermata si riapre. */
function OnMount({ run, mark }: { run: () => void; mark: () => boolean }) {
  useEffect(() => { if (mark()) run(); }, []); // eslint-disable-line
  return null;
}

function Ticking({ s, top, onBoom }: { s: State; top: React.ReactNode; onBoom: () => void }) {
  const [startedAt] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = (Date.now() - startedAt) / 1000;
      if (t >= s.seconds) { boom(); navigator.vibrate?.([400, 80, 600]); onBoom(); return; }
      beep(880, 45);
      // Il ritmo accelera col tempo passato, non con quello rimasto: così non fa capire quando scoppia.
      timer = setTimeout(tick, Math.min(Math.max(280, 900 - t * 14), (s.seconds - t) * 1000 + 5));
    };
    timer = setTimeout(tick, 300);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line
  return (
    <Screen center top={top}>
      <div className="text-center">
        <Bomb className="throb mx-auto h-56" />
        <h1 className="mt-6 font-display text-3xl leading-tight font-black">{s.category}</h1>
        {s.twist && <p className="mt-2 text-lg font-semibold">{s.twist}</p>}
        <p className="mt-4 text-xl font-semibold text-hot">Dilla e passa il telefono!</p>
      </div>
    </Screen>
  );
}

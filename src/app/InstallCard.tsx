import { useRef, type ReactNode } from 'react';
import { inOtherApp, isInstalled, isIos } from '../core/ui/ios';
import { Button } from '../core/ui/ui';

const Glyph = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const SHARE = 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2';
const ADD = 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8';
const DONE = 'M5 13l4 4L19 7';

function Step({ glyph, title, children }: { glyph: string; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-cream text-night"><Glyph d={glyph} /></span>
      <span className="min-w-0"><span className="block text-lg leading-snug font-bold">{title}</span><span className="block leading-snug text-dust">{children}</span></span>
    </li>
  );
}

/** Apple non permette di installare con un tocco: si può solo spiegare bene come si fa. */
export function InstallCard() {
  const sheet = useRef<HTMLDialogElement>(null);
  if (!isIos() || isInstalled() || window.top !== window.self) return null;
  const close = () => sheet.current?.close();
  return (
    <>
      <button type="button" onClick={() => sheet.current?.showModal()} className="mt-6 flex w-full items-center gap-4 rounded-3xl bg-coal p-4 text-left transition-transform active:scale-[0.98]">
        <img src="./icon-180.png" alt="" className="size-14 rounded-2xl" />
        <span className="min-w-0 flex-1"><span className="block text-lg leading-snug font-bold">Installala sull'iPhone</span><span className="block leading-snug text-dust">Schermo intero, senza Safari attorno, anche offline.</span></span>
      </button>
      <dialog ref={sheet} aria-labelledby="installa" onClick={(e) => { if (e.target === sheet.current) close(); }} className="sheet">
        <div className="p-6 pb-[calc(1.25rem+var(--sab))]">
          <h2 id="installa" className="font-display text-2xl font-black">{inOtherApp() ? 'Aprila in Safari' : 'Tre tocchi e ce l\'hai'}</h2>
          {inOtherApp() ? <p className="mt-3 text-lg text-dust">Sei dentro un'altra app, e da qui l'iPhone non la fa installare. Cerca "Apri nel browser" nel menu, poi torna su questo pulsante.</p> : (
            <ol className="mt-5 space-y-5">
              <Step glyph={SHARE} title="Tocca Condividi">Se non lo vedi, tocca prima i tre puntini nella barra di Safari.</Step>
              <Step glyph={ADD} title="Aggiungi alla schermata Home">Scorri l'elenco verso il basso. Se c'è "Apri come app web", lascialo attivo.</Step>
              <Step glyph={DONE} title="Tocca Aggiungi">Poi aprila dalla sua icona. Fallo prima di giocare: i record salvati in Safari non passano di là.</Step>
            </ol>
          )}
          <div className="mt-7"><Button tone="cream" onClick={close}>Ho capito</Button></div>
        </div>
      </dialog>
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import { DAILY, hasKey } from '../../core/quiz/chiave';
import { refreshPrivateJudge } from '../../core/quiz/judge';
import type { Problem, Status } from '../../core/quiz/telefono';

const PRIVATE = import.meta.env.VITE_PRIVATE_SITE === 'true';
const phone = () => import('../../core/quiz/telefono');
const WHY: Record<Problem, string> = {
  chiave: 'Google non accetta questa chiave. Controlla di averla copiata tutta, o creane una nuova.',
  rete: 'Non raggiungo Google. Controlla la rete e riprova.',
  limite: 'Google dice che hai finito le richieste per ora. Riprova più tardi.',
  modello: 'La chiave funziona, ma non dà accesso a nessun modello adatto.',
};

/** Il pulsante Gemini. Nella copia privata la chiave va al server del proprietario, altrimenti resta su questo telefono. */
export function Configura({ wide = false }: { wide?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<Status | null>(() => (PRIVATE || hasKey() ? null : { ready: false, model: '' }));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    const load: Promise<Status | null> = PRIVATE ? refreshPrivateJudge() : hasKey() ? phone().then((m) => m.wake()) : Promise.resolve({ ready: false, model: '' });
    void load.catch(() => null).then((s) => { if (alive) setStatus(s ?? { ready: false, model: '', problem: 'rete' }); });
    return () => { alive = false; };
  }, []);

  const remote = async (data: object): Promise<string> => {
    const r = await fetch('/api/gemini', { method: 'POST', headers: { 'content-type': 'application/json', 'x-party-arcade': '1' }, body: JSON.stringify(data), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(14000) });
    if (!r.ok) return r.status === 422 ? 'Google non ha confermato il modello. Verifica chiave e nome del modello.' : r.status === 429 ? 'Troppi tentativi. Riprova domani.' : 'Configurazione non salvata. Controlla i dati e l\'accesso al server.';
    const s = await refreshPrivateJudge();
    setStatus(s ?? { ready: false, model: '', problem: 'rete' });
    return s?.ready ? 'Modello verificato. L\'arbitro è attivo.' : s ? 'Chiave rimossa dal server.' : 'Controlla lo stato alla prossima apertura.';
  };
  const run = async (job: () => Promise<string>) => {
    if (busy) return;
    setBusy(true); setMsg('');
    try { setMsg(await job()); } catch { setMsg(PRIVATE ? 'Server non raggiungibile. Controlla la rete e riapri le impostazioni.' : WHY.rete); } finally { setBusy(false); }
  };
  const save = (apiKey: string, model: string) => run(async () => {
    if (PRIVATE) return remote({ model, apiKey, consent: true });
    if (!/^[\w.-]{20,300}$/.test(apiKey)) return 'Questa non sembra una chiave. Copiala intera da Google AI Studio, senza spazi.';
    const s = await (await phone()).install(apiKey);
    if (!s.ready) return WHY[s.problem ?? 'rete'];
    setStatus(s);
    return 'Fatto. Da adesso l\'arbitro si accende da solo ogni volta che apri l\'app.';
  });
  const remove = () => run(async () => {
    if (PRIVATE) return remote({ action: 'remove' });
    (await phone()).uninstall();
    setStatus({ ready: false, model: '' });
    return 'Chiave cancellata da questo telefono.';
  });

  const on = !!status?.ready, bad = !!status?.problem;
  const label = status === null ? 'Gemini…' : on ? 'Gemini ✓' : bad ? 'Gemini !' : 'Gemini';
  return <>
    <button type="button" className={wide ? 'flex min-h-14 w-full items-center justify-between rounded-2xl bg-coal px-4 text-left font-semibold' : 'min-h-11 rounded-2xl bg-coal px-3 font-semibold'} onClick={() => box.current?.showModal()}>
      {wide ? <><span>Arbitro Gemini</span><span className="text-dust">{status === null ? 'Si accende…' : on ? 'Acceso' : bad ? 'Da controllare' : 'Spento'}</span></> : label}
    </button>
    <dialog className="sheet" ref={box} aria-label="Arbitro Gemini" onClose={() => { box.current?.querySelector('form')?.reset(); setMsg(''); }}>
      <div className="max-h-[89dvh] space-y-4 overflow-auto p-5 pb-[calc(1.5rem+var(--sab))]">
        <div className="flex items-center justify-between"><h2 className="font-display text-xl font-bold">Arbitro Gemini</h2>
          <button type="button" className="min-h-11 px-2 font-semibold" onClick={() => box.current?.close()}>Chiudi</button></div>
        <p className="font-bold">{status === null ? 'Si sta accendendo…' : on ? `Acceso · ${status.model}` : 'Spento · Si gioca lo stesso, senza rete'}</p>
        {status?.problem && !msg && <p role="status" className="font-semibold text-hot">{WHY[status.problem]}</p>}
        <p className="text-dust">Entra in gioco solo quando il quiz non capisce una tua risposta libera. In quel momento manda a Google la domanda e quello che hai scritto, quindi niente dati personali. Al massimo {DAILY} volte al giorno.</p>
        {on ? <button type="button" className="min-h-12 rounded-xl bg-ash px-4 font-bold" disabled={busy} onClick={() => void remove()}>Spegni e cancella la chiave</button> :
          <form method="post" className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget.elements;
            const field = f.namedItem('chiave') as HTMLInputElement;
            const key = field.value.trim();
            field.value = '';
            void save(key, (f.namedItem('modello') as HTMLInputElement | null)?.value.trim() ?? '');
          }}>
            {!PRIVATE && <ol className="list-decimal space-y-1 pl-5"><li>Apri <a className="font-semibold underline" target="_blank" rel="noreferrer" href="https://aistudio.google.com/apikey">Google AI Studio</a> e crea una chiave.</li><li>Copiala e incollala qui sotto. Si fa una volta sola.</li></ol>}
            {PRIVATE && <label className="block font-bold">Modello<input name="modello" className="field mt-1 border border-ash" defaultValue={status?.model || 'gemini-3.1-flash-lite'} required pattern="gemini-[a-z0-9.\-]+" autoCapitalize="none" spellCheck={false} /></label>}
            <label className="block font-bold">Chiave API<input name="chiave" type="password" className="field mt-1 border border-ash" placeholder="Incolla qui la chiave" autoComplete="off" autoCapitalize="none" maxLength={300} minLength={20} required /></label>
            <p className="text-sm text-dust">{PRIVATE ? 'Viene verificata con Google, cifrata e conservata sul server privato. Potrai rimuoverla da qui.' : 'Resta salvata solo su questo telefono e va solo a Google. Non metterla su un telefono che non è tuo, e non mandarla in chat a nessuno.'}</p>
            <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1 size-5 shrink-0" /><span>Ho 18 anni e rispetto le <a className="underline" target="_blank" rel="noreferrer" href="https://ai.google.dev/gemini-api/terms">condizioni di Google</a>: uso professionale, non per app rivolte a minori, e in Europa piano a pagamento se l'app la usano altri.</span></label>
            <button type="submit" className="min-h-14 w-full rounded-2xl bg-cream font-bold text-night" disabled={busy}>{busy ? 'Provo la chiave…' : 'Prova e accendi'}</button>
          </form>}
        {!PRIVATE && !on && bad && hasKey() && <button type="button" className="min-h-11 font-semibold text-dust" disabled={busy} onClick={() => void remove()}>Cancella la chiave salvata</button>}
        {msg && <p role="status" className="font-semibold">{msg}</p>}
      </div>
    </dialog>
  </>;
}

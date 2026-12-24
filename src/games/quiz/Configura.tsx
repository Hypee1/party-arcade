import { useEffect, useRef, useState } from 'react';
import { refreshPrivateJudge } from '../../core/quiz/judge';

export function Configura() {
  const box = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<boolean | null>(null);
  const [model, setModel] = useState('gemini-3.1-flash-lite');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void refreshPrivateJudge().then(s => { if (alive) { setStatus(s?.ready ?? null); if (s?.model) setModel(s.model); } });
    return () => { alive = false; };
  }, []);
  const save = async (data: object) => {
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/gemini',{method:'POST',headers:{'content-type':'application/json','x-party-arcade':'1'},body:JSON.stringify(data),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(14000)});
      if (!r.ok) {
        setMsg(r.status === 422 ? 'Google non ha confermato il modello. Verifica chiave e nome del modello.' : r.status === 429 ? 'Troppi tentativi. Riprova domani.' : 'Configurazione non salvata. Controlla i dati e l’accesso al server.');
        return;
      }
      const updated = await refreshPrivateJudge();
      setStatus(updated?.ready ?? null);
      setMsg(updated?.ready ? 'Modello verificato. L’arbitro è attivo.' : updated ? 'Chiave rimossa dal server.' : 'Controlla lo stato alla prossima apertura.');
    } catch { setMsg('Server non raggiungibile. Controlla la rete e riapri le impostazioni.'); }
    finally { setBusy(false); }
  };
  return <>
    <button className="min-h-11 rounded-2xl bg-coal px-3 font-semibold" onClick={()=>box.current?.showModal()}>Gemini{status && ' ✓'}</button>
    <dialog className="sheet" ref={box} aria-labelledby="gemini-title" onClose={()=>{box.current?.querySelector('form')?.reset();setMsg('');}}>
      <div className="max-h-[89dvh] space-y-4 overflow-auto p-5 pb-[calc(1.5rem+var(--sab))]">
        <div className="flex items-center justify-between"><h2 id="gemini-title" className="font-display text-xl font-bold">Arbitro Gemini</h2>
          <button className="min-h-11 px-2 font-semibold" onClick={()=>box.current?.close()}>Chiudi</button></div>
        <p className="font-bold">{status ? 'Attivo · '+model : status===null ? 'Server non raggiungibile' : 'Disattivato · Si gioca in locale'}</p>
        <p className="text-dust">Solo quando il gioco non capisce una risposta libera invia domanda, opzioni e risposta a Google. Evita dati personali. Fino a 60 verifiche al giorno, a consumo.</p>
        {status ? <button className="min-h-12 rounded-xl bg-ash px-4 font-bold" disabled={busy} onClick={()=>void save({action:'remove'})}>Disattiva e rimuovi la chiave</button> :
          <form method="post" className="space-y-3" onSubmit={e=>{
            e.preventDefault();
            const field=e.currentTarget.querySelector<HTMLInputElement>('#private-key')!;
            const apiKey=field.value.trim();
            field.value='';
            void save({model:model.trim(),apiKey,consent:true});
          }}>
            <p className="text-dust">Solo per progetti professionali o aziendali consentiti, riservati ai maggiorenni. Nel SEE è necessario il servizio a pagamento per offrire l’app agli utenti. Per uso personale lascia disattivato. <a className="underline" target="_blank" rel="noreferrer" href="https://ai.google.dev/gemini-api/terms">Condizioni di Google</a></p>
            <label className="block font-bold">Modello<input className="field mt-1 border border-ash" value={model} onChange={e=>setModel(e.target.value)} required pattern="gemini-[a-z0-9.\-]+" autoCapitalize="none" spellCheck={false}/></label>
            <label className="block font-bold">Chiave API Gemini<input id="private-key" type="password" className="field mt-1 border border-ash" placeholder="Incolla qui la chiave" autoComplete="off" autoCapitalize="none" maxLength={300} minLength={20} required /></label>
            <p className="text-sm text-dust">Viene verificata con Google, cifrata e conservata sul server privato. Potrai rimuoverla da qui.</p>
            <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1 size-5 shrink-0"/>Confermo di usare un progetto idoneo e autorizzo le richieste a Google.</label>
            <button type="submit" className="min-h-14 w-full rounded-2xl bg-cream font-bold text-night" disabled={busy}>{busy?'Verifica in corso…':'Verifica e attiva'}</button>
          </form>}
        {msg && <p role="status" className="font-semibold">{msg}</p>}
      </div>
    </dialog>
  </>;
}

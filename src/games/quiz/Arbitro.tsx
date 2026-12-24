import { Configura } from './Configura';
import { useEffect, useRef, useState } from 'react';
import { connectJudge, currentJudge, disconnectJudge, judgeURL } from '../../core/quiz/judge';
import config from '../../data/giudice.json';

export function Arbitro() {
  // Il codice di gioco serve solo se c'è un server di Party Arcade: configurato, oppure avviato su questo computer.
  const server = import.meta.env.VITE_REVIEW_ORIGIN || config.origin || location.port === '8787';
  return import.meta.env.VITE_PRIVATE_SITE !== 'true' && server ? <Pair /> : <div className="mt-4"><Configura wide /></div>;
}
function Pair() {
  const [active, setActive] = useState(() => !!currentJudge());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pending = useRef<AbortController | null>(null);
  const url = judgeURL(import.meta.env.VITE_REVIEW_ORIGIN || config.origin, location.origin);
  useEffect(() => () => pending.current?.abort(), []);
  return (
    <details className="mt-3 rounded-2xl bg-coal px-4">
      <summary className="cursor-pointer py-4 font-semibold">Arbitro · {active ? 'Gemini connesso' : 'Sul dispositivo'}</summary>
      <p className="pb-3 leading-snug text-dust">Il gioco riconosce prima le risposte sul dispositivo. Se trova più significati puoi scegliere quello giusto.</p>
      {!url ? <p className="pb-4 text-dust">In questa versione il server Gemini non è configurato. Puoi giocare anche offline.</p> : <>
        <p className="pb-3 text-dust">Se attivi Gemini, solo le risposte libere non riconosciute vengono inviate al server e a Google con la domanda. Evita dati personali. Il codice resta in memoria fino alla ricarica.</p>
        {active ? <button className="mb-4 min-h-11 rounded-xl bg-cream px-4 font-bold text-night" onClick={() => { disconnectJudge(); setActive(false); }}>Disconnetti Gemini</button> :
          <form className="space-y-2 pb-4" onSubmit={async e => {
            e.preventDefault();
            if (pending.current) return;
            const form = e.currentTarget;
            const field = form.elements.namedItem('codice') as HTMLInputElement;
            const token = field.value.trim();
            form.reset();
            const stop = new AbortController();
            pending.current = stop;
            const timer = setTimeout(() => stop.abort(), 5000);
            setBusy(true); setErr('');
            try { await connectJudge(url, token, stop.signal); if (!stop.signal.aborted) setActive(true); }
            catch (err) {
              setErr(err instanceof Error && /^(Usa il codice|Codice di gioco)/.test(err.message) ? err.message : 'Connessione non riuscita. Puoi continuare offline.');
            } finally { clearTimeout(timer); pending.current = null; setBusy(false); }
          }}>
            <label htmlFor="pair" className="font-bold">Codice di gioco del server</label>
            <input id="pair" className="field border-2 border-ash" name="codice" type="password" autoComplete="off" disabled={busy} placeholder="pa_…" maxLength={103} required />
            <p className="text-sm text-dust">Non inserire la chiave API. Server {new URL(url).host}</p>
            {err && <p role="alert">{err}</p>}
            <button type="submit" className="min-h-12 rounded-xl bg-hot px-4 font-bold text-ember" disabled={busy}>{busy ? 'Connessione…' : 'Attiva Gemini per questa sessione'}</button>
          </form>}
      </>}
    </details>
  );
}

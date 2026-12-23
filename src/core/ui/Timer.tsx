import { useEffect, useRef, useState } from 'react';

/** Conta sull'orologio, non sui tick: se il telefono va in standby il tempo resta giusto. */
export function Timer({ seconds }: { seconds: number }) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + seconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = left === 0;
  const rang = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (over && !rang.current) { rang.current = true; navigator.vibrate?.([200, 100, 200]); }
    if (!over) rang.current = false;
  }, [over]);

  const more = () => { const t = Date.now(); setNow(t); setEndsAt((e) => Math.max(e, t) + 30_000); };
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <p role="timer" className={`font-display text-5xl font-black tabular-nums ${left <= 10 ? 'text-hot' : ''}`}>
        {over ? 'Tempo!' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
      </p>
      <button type="button" onClick={more} className="min-h-11 rounded-full bg-ash px-4 font-semibold">+30 sec</button>
    </div>
  );
}

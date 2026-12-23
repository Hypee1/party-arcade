import { useEffect, useRef, useState } from 'react';

/** Cronometro di un round: si legge dall'orologio, quindi resta giusto anche se il telefono rallenta. */
export function useClock(seconds: number, running: boolean, onEnd: () => void): { elapsed: number; left: number } {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; });
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - startedAt >= seconds * 1000) { clearInterval(t); end.current(); }
    }, 100);
    return () => clearInterval(t);
  }, [running, seconds, startedAt]);
  const elapsed = Math.min(seconds, (now - startedAt) / 1000);
  return { elapsed, left: seconds - elapsed };
}

export function TimeBar({ left, seconds }: { left: number; seconds: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ash">
        <div className="h-full origin-left rounded-full bg-hot transition-transform duration-100 ease-linear" style={{ transform: `scaleX(${left / seconds})` }} />
      </div>
      <span role="timer" className={`w-9 text-right text-lg font-bold tabular-nums ${left <= 5 ? 'text-hot' : ''}`}>{Math.ceil(left)}</span>
    </div>
  );
}

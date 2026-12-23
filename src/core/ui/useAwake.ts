import { useEffect } from 'react';

/** Tiene acceso lo schermo durante i giochi: se si blocca mentre gira, serve il PIN del proprietario. */
export function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    let lock: { release(): Promise<void> } | undefined;
    let gone = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock?.request('screen').then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {});
    };
    ask();
    // Il sistema toglie il blocco quando l'app va in secondo piano: al ritorno si richiede.
    document.addEventListener('visibilitychange', ask);
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}); };
  }, [on]);
}

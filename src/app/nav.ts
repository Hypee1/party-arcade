import { flushSync } from 'react-dom';
import { isInstalled, isIos } from '../core/ui/ios';

const hashId = () => location.hash.replace(/^#\/?/, '');
let shown = hashId();
const listeners = new Set<() => void>();
export const currentId = (): string => shown;
export const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/**
 * Nell'app installata su iPhone lo strisciamento dal bordo torna indietro nella cronologia, e nel mezzo di
 * una partita la chiuderebbe senza chiedere. Senza cronologia il gesto non fa niente. Altrove serve: è il
 * tasto indietro di Android.
 */
export function go(id: string): void {
  if (id === hashId()) return;
  if (isIos() && isInstalled()) {
    history.replaceState(null, '', id ? `#${id}` : location.pathname + location.search);
    show();
  } else location.hash = id;
}

let alreadyAnimated = false;
/** Dove si sta andando: durante l'animazione può essere già diverso da quello che si vede. */
let target = shown;
function show(): void {
  const id = hashId();
  if (id === target) return;
  target = id;
  const update = () => flushSync(() => { shown = id; listeners.forEach((cb) => cb()); });
  const skip = alreadyAnimated || matchMedia('(prefers-reduced-motion: reduce)').matches || document.visibilityState !== 'visible';
  alreadyAnimated = false;
  if (skip || !('startViewTransition' in document)) return update();
  document.documentElement.dataset.nav = id ? 'in' : 'out';
  const t = document.startViewTransition(update);
  // Due cambi ravvicinati: il primo salta l'animazione, non è un errore.
  t.ready.catch(() => {});
}

export function startNavigation(): void {
  // Safari anima già da solo lo strisciamento all'indietro: due animazioni di fila sembrerebbero uno scatto.
  addEventListener('popstate', (e) => { alreadyAnimated = (e as { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true; });
  addEventListener('hashchange', show);
  document.addEventListener('click', (e) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    go(link.hash.slice(1));
  });
}

import { hasKey } from './core/quiz/chiave';
import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, preloadGames } from './app/App';
import { currentId, startNavigation, subscribe } from './app/nav';
import { guardDoubleTaps } from './core/ui/doubleTap';
import { fitAboveKeyboard, isInstalled } from './core/ui/ios';
import './index.css';

/** Una versione nuova ricarica la pagina: si aspetta la Home, mai a metà partita. */
function whenHome(run: () => void): void {
  if (!currentId()) return run();
  const stop = subscribe(() => { if (!currentId()) { stop(); setTimeout(run, 400); } });
}

// Nell'APK i file sono già sul telefono: il service worker servirebbe solo versioni vecchie.
if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({
      immediate: true,
      onNeedRefresh: () => whenHome(() => {
        // La libreria non ricarica se l'app era alla sua prima apertura: ci si pensa qui.
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        void update(true);
      }),
      // L'app installata resta aperta per giorni: si ricontrolla ogni volta che torna in primo piano.
      onRegisteredSW: (_url, reg) => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); }),
    });
  }).catch(() => {});
}
// Chiede al telefono di non buttare via record e carte personali quando manca spazio.
if (isInstalled()) navigator.storage?.persist?.().catch(() => {});

if (import.meta.env.VITE_PRIVATE_SITE === 'true' && currentId()) {
  void import('./core/quiz/judge').then(({refreshPrivateJudge}) => refreshPrivateJudge());
}
// Chi ha messo la sua chiave su questo telefono trova l'arbitro già acceso a ogni apertura. Senza chiave non si scarica nulla.
if (import.meta.env.VITE_PRIVATE_SITE !== 'true' && hasKey()) {
  void import('./core/quiz/telefono').then(({ wake }) => wake()).catch(() => {});
}
guardDoubleTaps(document);
fitAboveKeyboard();
startNavigation();
// Senza un ascoltatore di tocchi Safari non mostra i pulsanti premuti.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
setTimeout(() => { void preloadGames().catch(() => {}); }, 500);

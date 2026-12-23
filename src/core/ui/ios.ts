export const isIos = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Aperta dalla schermata Home, non dentro il browser. */
export const isInstalled = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Browser interni di Instagram, Facebook e simili: da lì l'iPhone non fa installare niente. */
export const inOtherApp = (): boolean => /Instagram|FBAN|FBAV|Line\//.test(navigator.userAgent) || !/Safari\//.test(navigator.userAgent);

/** Su Android la pagina si accorcia da sola quando esce la tastiera. Safari invece la copre: qui si accorcia a mano. */
export function fitAboveKeyboard(): void {
  const view = window.visualViewport;
  if (!view || !isIos()) return;
  const root = document.documentElement;
  const fit = () => {
    // Con lo zoom a due dita l'area visibile cambia per altri motivi.
    if (view.scale > 1.05) return;
    const open = window.innerHeight - view.height > 120;
    if (open) root.style.setProperty('--app-h', `${view.height}px`);
    else root.style.removeProperty('--app-h');
    root.toggleAttribute('data-keyboard', open);
    // Safari trascina in su la pagina per mostrare il campo: con l'altezza giusta non serve più.
    if (open) {
      window.scrollTo(0, 0);
      document.activeElement?.scrollIntoView({ block: 'nearest' });
    }
  };
  view.addEventListener('resize', fit);
}

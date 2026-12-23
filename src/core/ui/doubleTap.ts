/**
 * "Conferma e nascondi" e "Sono Giulia, fammi vedere" stanno nello stesso punto dello schermo: un doppio
 * tocco aprirebbe la schermata segreta del giocatore dopo. Si scarta il secondo tocco, nello stesso punto, solo se nel
 * frattempo il pulsante premuto è sparito o ha cambiato testo, così i tasti + e − restano veloci.
 */
const WINDOW_MS = 400;
/** Oltre questa distanza è un tocco voluto su un'altra cosa. */
const RADIUS_PX = 40;
export function shouldIgnore(last: { at: number; distance: number; gone: boolean } | null, now: number): boolean {
  return last !== null && last.gone && last.distance < RADIUS_PX && now - last.at < WINDOW_MS;
}
export function guardDoubleTaps(root: Document): void {
  let last: { at: number; x: number; y: number; el: Element; text: string | null } | null = null;
  // Se in mezzo si è scritto qualcosa, non è un doppio tocco.
  root.addEventListener('input', () => { last = null; }, true);
  root.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? (e.target.closest('button') ?? e.target) : null;
    // detail 0: tastiera o lettore di schermo, non un dito.
    if (!el || e.detail === 0) return;
    if (shouldIgnore(last && { at: last.at, distance: Math.hypot(e.clientX - last.x, e.clientY - last.y), gone: !last.el.isConnected || last.el.textContent !== last.text }, e.timeStamp)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    last = { at: e.timeStamp, x: e.clientX, y: e.clientY, el, text: el.textContent };
  }, true);
}

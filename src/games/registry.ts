import type { GameModule } from './types';

/** Il fondo comune dei quiz: cambia solo l'accento. */
const RADIO = { night: '#201c24', coal: '#2e2833', ash: '#463d4d', dust: '#c3b7c9', ember: '#201c24' };

/** Unico posto dove vivono nomi, descrizioni e colori: per ribattezzare un gioco basta cambiare qui. */
export const GAMES: GameModule[] = [
  {
    id: 'impostor', section: 'party', title: "Chi è l'Impostore?", players: { min: 3, max: 12 },
    tagline: 'Tutti hanno la stessa domanda. Tranne uno, che non lo sa.', modes: { segreto: 'Voto segreto', gruppo: 'Voto a voce' },
    theme: { night: '#17120f', coal: '#251d18', ash: '#3a2f28', dust: '#b9a693', hot: '#ff5436', ember: '#33100a' },
    load: () => import('./impostor/View'),
  },
  {
    id: 'quanti', section: 'party', title: 'Quanti di Noi', players: { min: 3, max: 12 },
    tagline: 'Confessate in segreto, scommettete su quanti sono.', modes: { classica: 'Classica' },
    theme: { night: '#1d0f18', coal: '#2e1927', ash: '#47293d', dust: '#cba5bb', hot: '#ff86bd', ember: '#3d0b23' },
    load: () => import('./quanti/View'),
  },
  {
    id: 'bomba', section: 'party', title: 'Bomba', players: { min: 2, max: 12 },
    tagline: 'Rispondi, passa il telefono e prega.', modes: { classica: 'Classica' },
    theme: { night: '#171509', coal: '#262312', ash: '#3e3a1f', dust: '#bdb58b', hot: '#ffd62e', ember: '#332a00' },
    load: () => import('./bomba/View'),
  },
  {
    id: 'asta', section: 'party', title: 'Asta', players: { min: 2, max: 12 },
    tagline: '"Ne so dire dieci." Dimostralo.', modes: { classica: 'Classica' },
    theme: { night: '#0c1711', coal: '#14261c', ash: '#223c2e', dust: '#98bba7', hot: '#45dd93', ember: '#04301b' },
    load: () => import('./asta/View'),
  },
  {
    id: 'falso', section: 'party', title: "Falso d'Autore", players: { min: 3, max: 10 },
    tagline: 'Inventa una definizione e fatti credere.', modes: { classica: 'Classica' },
    theme: { night: '#15111f', coal: '#221c33', ash: '#362d50', dust: '#b2a6d0', hot: '#b69cff', ember: '#22104f' },
    load: () => import('./falso/View'),
  },
  {
    id: 'sintonia', section: 'party', title: 'Sintonia', players: { min: 2, max: 12 },
    tagline: 'Un indizio, una scala, un punto da centrare.', modes: { cooperativa: 'Tutti insieme' },
    theme: { night: '#0b1719', coal: '#13262a', ash: '#213d43', dust: '#97b9c0', hot: '#4fdcee', ember: '#033138' },
    load: () => import('./sintonia/View'),
  },
  {
    id: 'tribunale', section: 'party', title: 'Tribunale', players: { min: 3, max: 12 },
    tagline: 'Trenta secondi per difendere una scemenza.', modes: { classica: 'Classica' },
    theme: { night: '#1a110c', coal: '#2a1c14', ash: '#432f22', dust: '#c4a68f', hot: '#f0a868', ember: '#3b1b04' },
    load: () => import('./tribunale/View'),
  },
  {
    id: 'buco-nero', section: 'party', title: 'Buco nero', players: { min: 3, max: 12 },
    tagline: 'Riempi il buco nella frase. Il giudice premia la più bastarda.', modes: { classica: 'Classica' },
    theme: { night: '#15111d', coal: '#231c30', ash: '#3b3050', dust: '#b6a8cc', hot: '#ff9ad5', ember: '#3d0528' },
    load: () => import('./buco/View'),
  },
  {
    id: 'tavolo', section: 'party', title: 'Stessa idea', players: { min: 3, max: 12 },
    tagline: 'Scrivete in segreto. Un punto per ogni amico che ha dato la tua risposta.', modes: { classica: 'Classica' },
    theme: { night: '#1c1a10', coal: '#2c2919', ash: '#464127', dust: '#c5bd98', hot: '#c9dc5a', ember: '#2a3000' },
    load: () => import('./tavolo/View'),
  },
  {
    id: 'mix', section: 'quiz', title: 'Giro veloce', tagline: '7 domande diverse, una partita da 5 minuti.', modes: {},
    theme: { ...RADIO, hot: '#ffd467' }, load: () => import('./quiz/View'),
  },
  {
    id: 'coro', section: 'quiz', title: 'La più comune', tagline: 'Quale risposta viene in mente a tutti?', modes: {},
    theme: { ...RADIO, hot: '#ff7753' }, load: () => import('./quiz/View'),
  },
  {
    id: 'fuori-coro', section: 'quiz', title: 'La più rara', tagline: 'Trova una risposta valida e originale.', modes: {},
    theme: { ...RADIO, hot: '#c2a6ff' }, load: () => import('./quiz/View'),
  },
  {
    id: 'a-un-soffio', section: 'quiz', title: 'A occhio', tagline: 'Fai una stima o scegli il valore più vicino.', modes: {},
    theme: { ...RADIO, hot: '#b9f08f' }, load: () => import('./quiz/View'),
  },
  {
    id: 'riavvolgi', section: 'quiz', title: 'Prima o dopo?', tagline: 'Quattro opzioni. Trova la prima o la più recente.', modes: {},
    theme: { ...RADIO, hot: '#f5a6bf' }, load: () => import('./quiz/View'),
  },
  {
    id: 'gamedle', section: 'tema', title: 'Indovina il gioco', tagline: 'Scopri il videogioco un indizio alla volta.',
    modes: { classic: 'Confronto', keywords: 'Indizi', emoji: 'Emoji' },
    theme: { night: '#101411', coal: '#1b221c', ash: '#2d382f', dust: '#a3b5a6', hot: '#a8f24b', ember: '#1c3300' },
    load: () => import('./gamedle/View'),
  },
];

/** Le rotte di prima portano ancora da qualche parte: chi aveva un preferito non trova una pagina vuota. */
export const ALIASES: Record<string, { to: string; arg?: string }> = {
  krillion: { to: 'fuori-coro', arg: 'intenditori' }, wonderhop: { to: 'coro', arg: 'vecchia-rotta' }, jetish: { to: 'a-un-soffio' },
};
/** Partite fatte con le regole di prima: restano, ma non si confrontano con quelle nuove. */
export const RETIRED: { id: string; title: string; unit: string; modes: Record<string, string> }[] = [
  { id: 'krillion', title: 'Immersione', unit: ' m', modes: { dive: 'Normale', 'dive-hard': 'Difficile', survival: 'Sopravvivenza' } },
  { id: 'jetish', title: 'Volo', unit: ' m', modes: { volo: 'Volo' } },
  { id: 'wonderhop', title: 'Salti', unit: '', modes: { sky: 'La più popolare', abyss: 'La più insolita', past: 'La più vecchia', future: 'La più recente' } },
];

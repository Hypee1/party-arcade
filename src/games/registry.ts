import type { GameModule } from './types';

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
    id: 'krillion', section: 'solo', title: 'Krillion', tagline: 'Più rara è la risposta, più scendi.',
    modes: { dive: 'Immersione', 'dive-hard': 'Immersione difficile', survival: 'Sopravvivenza' },
    theme: { night: '#061327', coal: '#0d2140', ash: '#17335d', dust: '#8fb0d6', hot: '#5df5d2', ember: '#033329' },
    load: () => import('./krillion/View'),
  },
  {
    id: 'jetish', section: 'solo', title: 'Jetish', tagline: 'Stima bene e prendi quota.', modes: { volo: 'Volo' },
    theme: { night: '#123a63', coal: '#1b4c7d', ash: '#2a6199', dust: '#b5d4ef', hot: '#ffc84a', ember: '#3d2700' },
    load: () => import('./jetish/View'),
  },
  {
    id: 'wonderhop', section: 'solo', title: 'Wonderhop', tagline: 'Quattro modi di avere ragione.',
    modes: { sky: 'Sky', abyss: 'Abyss', past: 'Past', future: 'Future' },
    theme: { night: '#21143f', coal: '#321f5c', ash: '#4a3182', dust: '#c1acec', hot: '#ff8df0', ember: '#430a3b' },
    load: () => import('./wonderhop/View'),
  },
  {
    id: 'gamedle', section: 'solo', title: 'Gamedle', tagline: 'Indovina il videogioco, poi un altro, poi un altro.',
    modes: { classic: 'Classic', keywords: 'Keywords', emoji: 'Emoji' },
    theme: { night: '#101411', coal: '#1b221c', ash: '#2d382f', dust: '#a3b5a6', hot: '#a8f24b', ember: '#1c3300' },
    load: () => import('./gamedle/View'),
  },
];

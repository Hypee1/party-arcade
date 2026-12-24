import type { Pace } from '../../core/quiz/challenge';
import type { QuizMode } from '../../core/quiz/select';
import type { Gesture } from '../../core/quiz/types';

export const GAME_OF: Record<QuizMode, string> = { mix: 'mix', coro: 'coro', fuori: 'fuori-coro', intenditori: 'fuori-coro', soffio: 'a-un-soffio', riavvolgi: 'riavvolgi' };
export const MODE_OF: Record<string, QuizMode> = { mix: 'mix', coro: 'coro', 'fuori-coro': 'fuori', 'a-un-soffio': 'soffio', riavvolgi: 'riavvolgi' };

export const RULES: Record<string, string[]> = {
  mix: ['Sette round tra parole, numeri e date. Ogni round vale fino a 100 punti.'],
  coro: ['Pensa alla risposta più comune. Per esempio, quale gusto non può mancare in gelateria?', 'Le fasce di popolarità sono stime degli autori.'],
  'fuori-coro': ['Scegli una risposta originale che rispetti la domanda.', 'Una risposta stimata come rara vale più punti.'],
  'a-un-soffio': ['Stima un numero oppure scegli fra quattro opzioni. Più vai vicino al bersaglio, più punti fai.'],
  riavvolgi: ['Tocca una delle quattro alternative. A ogni turno cerca la prima o la più recente nel tempo.'],
};

/** Il gesto, scritto per esteso in ogni turno. */
export const GESTURE: Record<Gesture, { name: string; ask: string; field: string }> = {
  coro: { name: 'La più comune', ask: 'Cerca la risposta più comune', field: 'La tua risposta' },
  fuori: { name: 'La più rara', ask: 'Cerca una risposta originale', field: 'La tua risposta' },
  antico: { name: 'Prima o dopo?', ask: 'Trova quello più antico', field: 'Il più antico' },
  recente: { name: 'Prima o dopo?', ask: 'Trova quello più recente', field: 'Il più recente' },
  bersaglio: { name: 'A occhio', ask: 'Scrivi un nome che si avvicina al numero', field: 'Scrivi un nome' },
  stima: { name: 'A occhio', ask: 'Scrivi un numero, a occhio', field: 'Il tuo numero' },
};
export const HOT: Record<Gesture, string> = { coro: '#ff7753', fuori: '#c2a6ff', antico: '#f5a6bf', recente: '#f5a6bf', bersaglio: '#b9f08f', stima: '#b9f08f' };

export const PACE_LABEL: Record<Pace, string> = { normale: 'Normale', svelto: 'Svelto', relax: 'Relax' };
export const PACE_NOTE: Record<Pace, string> = { normale: '40 secondi a domanda.', svelto: '20 secondi a domanda.', relax: 'Senza tempo. I record stanno per conto loro.' };

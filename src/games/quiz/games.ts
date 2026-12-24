import type { Pace } from '../../core/quiz/challenge';
import type { QuizMode } from '../../core/quiz/select';
import type { Gesture } from '../../core/quiz/types';

export const GAME_OF: Record<QuizMode, string> = { mix: 'mix', coro: 'coro', fuori: 'fuori-coro', intenditori: 'fuori-coro', soffio: 'a-un-soffio', riavvolgi: 'riavvolgi' };
export const MODE_OF: Record<string, QuizMode> = { mix: 'mix', coro: 'coro', 'fuori-coro': 'fuori', 'a-un-soffio': 'soffio', riavvolgi: 'riavvolgi' };

export const RULES: Record<string, string[]> = {
  mix: ['Sette domande. A ogni turno cambia che cosa devi fare: è scritto sopra la domanda.', 'Ogni turno vale fino a 100 punti.'],
  coro: ['Leggi la scena e scrivi la cosa che direbbero tutti.', 'Più è spontanea, più vale. Se non ti viene niente, passa.'],
  'fuori-coro': ['Serve una risposta che funziona davvero, ma a cui pensano in pochi.', 'Prima viene il senso, poi la rarità: una cosa a caso non vale.'],
  'a-un-soffio': ['Un turno scrivi un numero, il turno dopo il nome di qualcosa vicino al bersaglio.', 'Più ci vai vicino, più punti. Alla fine vedi di quanto hai sbagliato.'],
  riavvolgi: ['Nomina qualcosa che c\'entra, il più antico o il più recente che ti viene in mente.', 'Una risposta giusta vale sempre qualcosa, anche se è lontana.'],
};

/** Il gesto, scritto per esteso in ogni turno. */
export const GESTURE: Record<Gesture, { name: string; ask: string; field: string }> = {
  coro: { name: 'Coro', ask: 'Scrivi quello che direbbero tutti', field: 'La più spontanea' },
  fuori: { name: 'Fuori coro', ask: 'Scrivi una cosa sensata ma insolita', field: 'La più insolita' },
  antico: { name: 'Riavvolgi', ask: 'Trova quello più antico', field: 'Il più antico' },
  recente: { name: 'Riavvolgi', ask: 'Trova quello più recente', field: 'Il più recente' },
  bersaglio: { name: 'A un soffio', ask: 'Scrivi un nome che si avvicina al numero', field: 'Scrivi un nome' },
  stima: { name: 'A un soffio', ask: 'Scrivi un numero, a occhio', field: 'Il tuo numero' },
};
export const HOT: Record<Gesture, string> = { coro: '#ff7753', fuori: '#c2a6ff', antico: '#f5a6bf', recente: '#f5a6bf', bersaglio: '#b9f08f', stima: '#b9f08f' };

export const PACE_LABEL: Record<Pace, string> = { normale: 'Normale', svelto: 'Svelto', relax: 'Relax' };
export const PACE_NOTE: Record<Pace, string> = { normale: '40 secondi a domanda.', svelto: '20 secondi a domanda.', relax: 'Senza tempo. I record stanno per conto loro.' };

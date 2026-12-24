// Mette insieme il mazzo intero come fa l'app, leggendo i JSON dal disco.
import { readFileSync } from 'node:fs';
import { joinDecks } from '../../src/core/quiz/deck.ts';

const read = (p) => JSON.parse(readFileSync(new URL(`../../src/data/${p}`, import.meta.url), 'utf8'));
export const main = read('quiz/mazzo.json');
export const full = joinDecks(main, read('entities.json'), read('prompts.json'), read('estimates.json'));
export const count = (list, f) => list.filter(f).length;
export const table = (list, f) => Object.entries(Object.groupBy(list, f)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]);
export const pct = (n, d) => `${(100 * n / d).toFixed(1).replace('.', ',')}%`;

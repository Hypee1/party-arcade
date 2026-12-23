export interface Game {
  id: string; name: string; aliases: string[]; year: number; genres: string[]; platforms: string[];
  developer: string; score: number; hints: string[]; emoji: string[];
}
export type Mode = 'classic' | 'keywords' | 'emoji';
export const ATTEMPTS: Record<Mode, number> = { classic: 8, keywords: 6, emoji: 4 };
export const SCORE_LABEL = ['', 'Sotto 80', '80-89', '90-94', '95 o più'];

export type Heat = 'yes' | 'partial' | 'no';
export interface Clue { label: string; value: string; heat: Heat; arrow?: '↑' | '↓' }

const overlap = (a: string[], b: string[]): Heat => {
  const common = a.filter((x) => b.includes(x)).length;
  return common === 0 ? 'no' : common === a.length && common === b.length ? 'yes' : 'partial';
};
/** La freccia dice dove sta la soluzione rispetto al tentativo. */
const compare = (guess: number, answer: number, near: number) => ({
  heat: (guess === answer ? 'yes' : Math.abs(guess - answer) <= near ? 'partial' : 'no') as Heat,
  ...(guess !== answer && { arrow: answer > guess ? ('↑' as const) : ('↓' as const) }),
});

export function clues(guess: Game, answer: Game): Clue[] {
  return [
    { label: 'Anno', value: String(guess.year), ...compare(guess.year, answer.year, 2) },
    { label: 'Genere', value: guess.genres.join(', '), heat: overlap(guess.genres, answer.genres) },
    { label: 'Piattaforma', value: guess.platforms.join(', '), heat: overlap(guess.platforms, answer.platforms) },
    { label: 'Sviluppatore', value: guess.developer, heat: guess.developer === answer.developer ? 'yes' : 'no' },
    { label: 'Voto', value: SCORE_LABEL[guess.score]!, ...compare(guess.score, answer.score, 1) },
  ];
}

export const statusOf = (guesses: readonly string[], answer: Game, mode: Mode): 'playing' | 'won' | 'lost' =>
  guesses.includes(answer.id) ? 'won' : guesses.length >= ATTEMPTS[mode] ? 'lost' : 'playing';

/** Meno tentativi, più punti. */
export const scoreFor = (attempts: number, mode: Mode): number => Math.round((100 * (ATTEMPTS[mode] - attempts + 1)) / ATTEMPTS[mode]);

import { expect, it } from 'vitest';
import mazzo from '../../data/quiz/mazzo.json';
import type { Deck, Survey } from '../../core/quiz/types';
import { pointsOf, reduce, safe, start, type State } from './logic';

const q = (mazzo as unknown as Deck).questions.find((x): x is Survey => x.id === 'mezzanotte-aprire')!;
const play = (answers: string[]): State => answers.reduce((s, text) => reduce(reduce(s, { type: 'open' }), { type: 'answer', text }), start(answers.map((_, i) => `G${i}`), q));

it('unisce prima gli alias, poi le stesse parole, e tratta uguali gli ex aequo', () => {
  const s = reduce(play(['le patatine', 'busta di patatine', 'un baule antico', 'Baule antico', 'frigo']), { type: 'reveal' });
  expect(s.groups.map((g) => g.who)).toEqual([[0, 1], [2, 3], [4]]);
  expect(reduce(s, { type: 'count' }).points).toEqual([1, 1, 1, 1, 0]);
});
it('il tavolo unisce e separa a mano, e i punti si contano una volta sola', () => {
  let s = reduce(play(['frigo', 'zanzariera', 'zanza']), { type: 'reveal' });
  s = reduce(s, { type: 'merge', a: 1, b: 2 });
  expect(pointsOf(s.groups, 3)).toEqual([0, 1, 1]);
  expect(reduce(s, { type: 'merge', a: 0, b: 0 })).toBe(s);
  expect(pointsOf(reduce(s, { type: 'split', group: 0 }).groups, 3)).toEqual([0, 0, 0]);
  const done = reduce(s, { type: 'count' });
  expect(reduce(done, { type: 'count' })).toBe(done);
  expect(reduce(done, { type: 'next', question: q })).toMatchObject({ roundNo: 2, scores: [0, 1, 1], answers: [] });
});
it('risposte vuote no, e riaprendo si torna sempre al passaggio', () => {
  const s = reduce(start(['a', 'b', 'c'], q), { type: 'open' });
  expect(reduce(s, { type: 'answer', text: '  ' })).toBe(s);
  expect(safe(s).phase).toBe('pass');
});

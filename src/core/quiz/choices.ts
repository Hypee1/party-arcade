import { shuffle } from '../random.ts';
import { seeded } from './rng.ts';
import type { Picked } from './select.ts';

// Quattro nomi reali, nessun distrattore inventato. Il codice della sfida conserva
// ordine e gesti: ne ricaviamo la stessa selezione su ogni telefono.
export function dealOptions(rounds: Picked[]): Picked[] {
  const seed = rounds.map(({question, gesture}) => question.id + '/' + gesture).join('|');
  return rounds.map(({ question: q, gesture }) => {
    if (q.packs.length || (q.type !== 'timeline' && q.type !== 'target')) return { question: q, gesture };
    const rng = seeded(seed + ':' + q.id);
    const seen = new Set<number>();
    function distinct(value: number) {
      if (seen.has(value)) return false;
      seen.add(value);
      return true;
    }
    if (q.type === 'timeline') {
      const items = shuffle(q.items, rng).filter(i => distinct(i.year)).slice(0, 4);
      const text = q.text.replace(/\{([^|]+)\|([^}]+)\}/, (_, first, last) => gesture === 'antico' ? first : last);
      return { question: { ...q, items, text, choices: true }, gesture };
    }
    // Almeno una risposta vicina al bersaglio. Mai avere due vincitori con lo stesso scarto.
    const delta = (n: number) => Math.round(Math.abs(n - q.target) * 1e6);
    const sorted = shuffle(q.items, rng).sort((a,b) => delta(a.value) - delta(b.value));
    const pool = sorted.filter(i => distinct(delta(i.value)));
    const winner = pool[0]!;
    const items = shuffle([winner, ...shuffle(pool.slice(1), rng).slice(0, 3)], rng);
    return { question: { ...q, items, choices: true }, gesture };
  });
}

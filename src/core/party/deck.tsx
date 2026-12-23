import { useState, type FormEvent } from 'react';
import { drawFresh, type Rng } from '../random';
import type { GameStorage } from '../storage/storage';
import { Button } from '../ui/ui';

export interface Deck<T> {
  draw: () => T; total: number; left: number;
  custom: T[]; setCustom: (cards: T[]) => void;
}

/** Mazzo che non ripete finché ci sono carte nuove e tiene insieme quelle di serie e quelle scritte dal gruppo. */
export function useDeck<T>(storage: GameStorage, base: readonly T[], idOf: (t: T) => string, rng: Rng, key = ''): Deck<T> {
  const [custom, setCards] = useState<T[]>(() => storage.get<T[]>(`custom${key}`, []));
  const usedKey = `used${key}`;
  const used = storage.get<string[]>(usedKey, []);
  const all = [...custom, ...base];
  const isNew = (c: T) => !storage.get<string[]>(usedKey, []).includes(idOf(c));
  return {
    total: all.length,
    left: all.filter((c) => !used.includes(idOf(c))).length,
    custom,
    setCustom: (cards) => { setCards(cards); storage.set(`custom${key}`, cards); },
    draw() {
      // Le vostre escono presto: chi le ha scritte vuole vederle stasera, non tra cento giri.
      const own = custom.filter(isNew);
      const from = own.length && rng() < 0.5 ? own : all;
      const d = drawFresh(from, idOf, storage.get<string[]>(usedKey, []), rng);
      storage.set(usedKey, d.used);
      return d.item;
    },
  };
}

export function DeckInfo({ left, total, what }: { left: number; total: number; what: string }) {
  return <p className="mt-4 text-sm text-dust">{left ? `${left} ${what} mai uscite su ${total}.` : `Le avete viste tutte e ${total}: si ricomincia dal mazzo rimescolato.`}</p>;
}

/** Carte scritte dal gruppo: un campo o due (per le scale con due estremi). */
export function CustomCards({ title, labels, cards, onChange, max = 110 }: { title: string; labels: [string] | [string, string]; cards: string[][]; onChange: (c: string[][]) => void; max?: number }) {
  const empty = labels.map(() => '');
  const [draft, setDraft] = useState<string[]>(empty);
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const card = draft.map((x) => x.trim());
    if (card.some((x) => !x)) return setError('Manca un pezzo.');
    if (cards.some((c) => c[0]!.toLowerCase() === card[0]!.toLowerCase())) return setError('Questa c\'è già.');
    onChange([card, ...cards]);
    setDraft(empty);
    setError('');
  };
  return (
    <details className="mt-7">
      <summary className="min-h-11 cursor-pointer py-2 font-display text-lg font-bold">{title}{cards.length > 0 && ` (${cards.length})`}</summary>
      <form onSubmit={submit} className="mt-2 space-y-2">
        {labels.map((l, i) => <input key={l} className="field" aria-label={l} placeholder={l} maxLength={max} value={draft[i]} onChange={(e) => { setDraft(draft.map((x, k) => (k === i ? e.target.value : x))); setError(''); }} />)}
        <p role="alert" className="text-sm font-semibold text-hot">{error}</p>
        <Button type="submit" tone="quiet">Aggiungi al mazzo</Button>
      </form>
      <ul className="mt-3 divide-y divide-ash">
        {cards.map((c) => (
          <li key={c[0]} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1 break-words">{c.join(' / ')}</span>
            <button type="button" aria-label={`Togli ${c[0]}`} className="size-11 shrink-0 text-2xl text-dust" onClick={() => onChange(cards.filter((x) => x !== c))}>×</button></li>
        ))}
      </ul>
    </details>
  );
}
export const asCards = (d: Deck<string>) => ({ cards: d.custom.map((x) => [x]), onChange: (c: string[][]) => d.setCustom(c.map((x) => x[0]!)) });

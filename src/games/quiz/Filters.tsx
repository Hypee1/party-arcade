import { useEffect, useRef, useState } from 'react';
import { loadFullDeck } from '../../core/quiz/deck';
import { previousPacks } from '../../core/quiz/store';
import { EVERYONE, isStandard, PACKS, THEMES, type Deck, type PackId, type Profile, type ThemeId } from '../../core/quiz/types';
import { Button } from '../../core/ui/ui';

export const profileLabel = (p: Profile): string => {
  if (isStandard(p)) return 'Per tutti';
  const bits = [p.exclude.length ? `senza ${p.exclude.length === 1 ? THEMES[p.exclude[0]!].toLowerCase() : `${p.exclude.length} temi`}` : '', p.packs.length ? `più ${p.packs.length === 1 ? PACKS[p.packs[0]!] : `${p.packs.length} pacchetti`}` : ''];
  return `Su misura: ${bits.filter(Boolean).join(', ')}`;
};

function Chip({ on, label, count, onClick }: { on: boolean; label: string; count?: number; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-left font-semibold ${on ? 'border-cream bg-cream text-night' : 'border-ash text-dust'}`}>
      <span aria-hidden="true">{on ? '✓' : '+'}</span>{label}{count !== undefined && <span className="tabular-nums opacity-70">{count}</span>}
    </button>
  );
}
export function PackChips({ value, onChange, counts }: { value: PackId[]; onChange: (p: PackId[]) => void; counts?: Record<string, number> }) {
  return <div className="flex flex-wrap gap-2">{(Object.keys(PACKS) as PackId[]).map((p) => <Chip key={p} label={PACKS[p]} count={counts?.[p]} on={value.includes(p)} onClick={() => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])} />)}</div>;
}
export function countPacks(deck: Deck): Record<string, number> {
  const out: Record<string, number> = {};
  for (const q of deck.questions) for (const k of q.packs.length ? q.packs : [`tema:${q.theme}`]) out[k] = (out[k] ?? 0) + 1;
  return out;
}

/** Temi, pacchetti e quante domande ci sono dentro: è anche il catalogo. */
export function FilterSheet({ value, onChange, onClose }: { value: Profile; onChange: (p: Profile) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [old] = useState(previousPacks);
  useEffect(() => { ref.current?.showModal(); void loadFullDeck().then((d) => setCounts(countPacks(d))); }, []);
  const flip = (t: ThemeId) => onChange({ ...value, exclude: value.exclude.includes(t) ? value.exclude.filter((x) => x !== t) : [...value.exclude, t] });
  return (
    <dialog ref={ref} aria-labelledby="filtri" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} className="sheet">
      <div className="flex max-h-[88dvh] flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-2">
          <h2 id="filtri" className="font-display text-2xl font-black">Filtri e catalogo</h2>
          <p className="mt-2 text-dust">Valgono per tutti i quiz, tranne la sfida del giorno. Il numero dice quante domande ci sono.</p>
          <h3 className="mt-6 mb-3 text-lg font-bold">Temi per tutti</h3>
          <div className="flex flex-wrap gap-2">{(Object.keys(THEMES) as ThemeId[]).map((t) => <Chip key={t} label={THEMES[t]} count={counts[`tema:${t}`]} on={!value.exclude.includes(t)} onClick={() => flip(t)} />)}</div>
          <h3 className="mt-7 mb-1 text-lg font-bold">Archivio facoltativo</h3>
          <p className="mb-3 text-dust">Domande delle vecchie edizioni, anche specialistiche. Entrano in partita solo se abiliti tutti i pacchetti richiesti.</p>
          <PackChips value={value.packs} counts={counts} onChange={(packs) => onChange({ ...value, packs })} />
          <div className="mt-6 space-y-2">
            {!isStandard(value) && <Button tone="quiet" onClick={() => onChange(EVERYONE)}>Torna a «Per tutti»</Button>}
            {old && <Button tone="quiet" onClick={() => onChange({ exclude: [], packs: old })}>Le tue scelte di prima</Button>}
          </div>
        </div>
        <div className="p-6 pt-3 pb-[calc(1.25rem+var(--sab))]"><Button tone="cream" onClick={() => ref.current?.close()}>Fatto</Button></div>
      </div>
    </dialog>
  );
}

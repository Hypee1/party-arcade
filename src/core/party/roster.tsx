import { Face } from '../ui/Face';
import { Button } from '../ui/ui';
import { storageFor } from '../storage/storage';

/** I nomi valgono per tutti i party game: si scrivono una volta sola a serata. */
const store = storageFor('party');
export const loadRoster = (): string[] => {
  const saved = store.get<string[]>('roster', []);
  if (saved.length) return saved;
  // I nomi scritti con la 0.2 stavano dentro l'Impostore.
  return storageFor('impostor').get<{ players?: string[] }>('settings', {}).players ?? ['', '', '', ''];
};
export const saveRoster = (names: string[]): void => store.set('roster', names);
/** Le righe lasciate vuote non contano: non serve toglierle a mano. */
export const cleanNames = (names: string[]): string[] => names.map((n) => n.trim()).filter(Boolean);

export function rosterError(names: string[], min: number, max: number): string | null {
  const clean = cleanNames(names);
  if (clean.length < min) return `Servono almeno ${min} nomi.`;
  if (clean.length > max) return `Al massimo ${max} giocatori.`;
  if (new Set(clean.map((n) => n.toLowerCase())).size < clean.length) return 'Due giocatori hanno lo stesso nome.';
  return null;
}

export function PlayerList({ players, min, max, onChange }: { players: string[]; min: number; max: number; onChange: (p: string[]) => void }) {
  return (
    <section className="mt-7">
      <h2 className="font-display text-lg font-bold">Giocatori</h2>
      <p className="mb-3 text-sm text-dust">Nell'ordine in cui siete seduti: il telefono gira così.</p>
      <ul className="space-y-2">
        {players.map((name, i) => (
          <li key={i} className="flex items-center gap-3">
            <Face index={i} />
            <input
              className="field" value={name} maxLength={16} placeholder={`Nome ${i + 1}`} aria-label={`Nome del giocatore ${i + 1}`}
              autoCapitalize="words" autoComplete="off" enterKeyHint="next"
              onChange={(e) => onChange(players.map((p, k) => (k === i ? e.target.value : p)))}
            />
            {players.length > min && (
              <button type="button" aria-label={`Togli ${name || `giocatore ${i + 1}`}`} className="size-11 shrink-0 text-2xl text-dust"
                onClick={() => onChange(players.filter((_, k) => k !== i))}>×</button>
            )}
          </li>
        ))}
      </ul>
      {players.length < max && (
        <div className="mt-3"><Button tone="quiet" onClick={() => onChange([...players, ''])}>Aggiungi giocatore</Button></div>
      )}
    </section>
  );
}

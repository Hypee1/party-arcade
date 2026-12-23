import { useMemo, useState } from 'react';
import rawGames from '../../data/gamedle.json';
import { normalize } from '../../core/matcher/normalize';
import { BackBar } from '../../core/party/party';
import { drawFresh } from '../../core/random';
import { getStats } from '../../core/storage/stats';
import { Button, Screen, Segmented } from '../../core/ui/ui';
import type { GameProps } from '../types';
import { ATTEMPTS, clues, scoreFor, statusOf, type Game, type Heat, type Mode } from './logic';

const GAMES = rawGames as Game[];
const byId = new Map(GAMES.map((g) => [g.id, g]));
const HEAT: Record<Heat, string> = { yes: 'bg-hot text-ember', partial: 'bg-[#f2c14b] text-[#332400]', no: 'bg-ash' };
const RULES: Record<Mode, string> = {
  classic: 'Ogni tentativo confronta i dati: verde giusto, giallo quasi, grigio no. La freccia dice dove cercare.',
  keywords: 'Un indizio alla volta, dal più vago al più chiaro. Ogni errore ne sblocca uno.',
  emoji: 'Quattro emoji, una alla volta. Ogni errore ne scopre un\'altra.',
};
interface Saved { answer: string; guesses: string[] }

export default function Gamedle({ title, storage, rng, onFinish, onExit }: GameProps) {
  const [mode, setMode] = useState<Mode>(() => storage.get<Mode>('mode', 'classic'));
  const fresh = (m: Mode): Saved => {
    const { item, used } = drawFresh(GAMES, (g) => g.id, storage.get<string[]>(`used-${m}`, []), rng);
    storage.set(`used-${m}`, used);
    const s = { answer: item.id, guesses: [] };
    storage.set(`game-${m}`, s);
    return s;
  };
  const load = (m: Mode): Saved => { const s = storage.get<Saved | null>(`game-${m}`, null); return s && byId.has(s.answer) ? s : fresh(m); };
  const [state, setState] = useState<Saved>(() => load(mode));
  const [query, setQuery] = useState('');
  const answer = byId.get(state.answer)!;
  const status = statusOf(state.guesses, answer, mode);
  const stats = getStats().modes[`gamedle/${mode}`];

  const options = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return GAMES.filter((g) => !state.guesses.includes(g.id) && [g.name, ...g.aliases].some((n) => normalize(n).includes(q)))
      .sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)) || a.name.localeCompare(b.name)).slice(0, 6);
  }, [query, state.guesses]);

  const guess = (id: string) => {
    const next = { ...state, guesses: [...state.guesses, id] };
    setState(next);
    setQuery('');
    storage.set(`game-${mode}`, next);
    const s = statusOf(next.guesses, answer, mode);
    if (s !== 'playing') onFinish({ gameId: 'gamedle', mode, score: s === 'won' ? scoreFor(next.guesses.length, mode) : 0, endedAt: Date.now(), won: s === 'won' });
  };
  const change = (m: Mode) => { setMode(m); storage.set('mode', m); setState(load(m)); setQuery(''); };
  const left = ATTEMPTS[mode] - state.guesses.length;
  const shown = status === 'playing' ? state.guesses.length + 1 : 99;

  return (
    <Screen key={`${mode}-${state.answer}`} top={<BackBar onExit={onExit} />} footer={status !== 'playing' && <Button autoFocus onClick={() => setState(fresh(mode))}>Prossimo gioco</Button>}>
      <h1 className="font-display text-3xl font-black">{title}</h1>
      <div className="mt-4"><Segmented label="Modalità" value={mode} onChange={change} options={[{ value: 'classic', label: 'Classic' }, { value: 'keywords', label: 'Keywords' }, { value: 'emoji', label: 'Emoji' }]} /></div>

      {status === 'playing' ? (
        <>
          <p className="mt-3 text-sm text-dust">{RULES[mode]}</p>
          {mode !== 'classic' && <Hints game={answer} mode={mode} shown={shown} />}
          <div className="relative mt-5">
            <input className="field" role="combobox" aria-expanded={options.length > 0} aria-controls="gamedle-options" aria-label="Cerca un videogioco" placeholder="Cerca un videogioco" value={query} autoComplete="off" autoCorrect="off" spellCheck={false}
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && options[0]) guess(options[0].id); }} />
            {options.length > 0 && (
              <ul id="gamedle-options" role="listbox" className="mt-2 divide-y divide-ash overflow-hidden rounded-xl bg-coal">
                {options.map((g) => <li key={g.id} role="option" aria-selected="false"><button type="button" className="min-h-12 w-full px-4 text-left font-semibold active:bg-ash" onClick={() => guess(g.id)}>{g.name}</button></li>)}
              </ul>
            )}
            {query.trim() && !options.length && <p className="mt-2 text-sm text-dust">Nessun gioco con questo nome tra i {GAMES.length} in archivio.</p>}
          </div>
          <p className="mt-3 font-semibold">{left === 1 ? 'Ultimo tentativo' : `${left} tentativi`}</p>
        </>
      ) : (
        <div className="pop mt-5 rounded-3xl bg-hot p-5 text-ember">
          <p className="font-semibold">{status === 'won' ? (state.guesses.length === 1 ? 'Al primo colpo!' : `Preso in ${state.guesses.length} tentativi`) : 'Niente da fare, era'}</p>
          <p className="font-display text-3xl leading-tight font-black break-words">{answer.name}</p>
          <p className="mt-2 font-semibold">{answer.developer}, {answer.year}</p>
          <p className="mt-3 text-3xl">{answer.emoji.join(' ')}</p>
          <p className="mt-3">Serie: {stats?.streak ?? 0}. Migliore: {stats?.bestStreak ?? 0}. Vinte {stats?.wins ?? 0} su {stats?.plays ?? 0}.</p>
        </div>
      )}

      {mode === 'classic' ? (
        <ol className="mt-5 space-y-4">
          {[...state.guesses].reverse().map((id) => {
            const g = byId.get(id)!;
            return (
              <li key={id}>
                <p className="mb-1.5 font-bold">{g.name}</p>
                <dl className="grid grid-cols-6 gap-1.5">
                  {clues(g, answer).map((c, i) => (
                    <div key={c.label} className={`rounded-lg px-2.5 py-2 ${HEAT[c.heat]} ${i < 3 ? 'col-span-2' : i === 3 ? 'col-span-4' : 'col-span-2'}`}>
                      <dt className="text-xs opacity-80">{c.label}<span className="sr-only">: {c.heat === 'yes' ? 'giusto' : c.heat === 'partial' ? 'quasi' : 'sbagliato'}</span></dt>
                      <dd className="text-sm leading-tight font-bold break-words">{c.value} {c.arrow}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ol>
      ) : (
        <>
          {status !== 'playing' && <Hints game={answer} mode={mode} shown={shown} />}
          {state.guesses.length > 0 && <p className="mt-5 text-dust">Già provati: {state.guesses.map((id) => byId.get(id)!.name).join(', ')}</p>}
        </>
      )}
    </Screen>
  );
}

function Hints({ game, mode, shown }: { game: Game; mode: Mode; shown: number }) {
  if (mode === 'emoji') {
    return <p className="mt-6 flex justify-between text-5xl">{game.emoji.map((e, i) => <span key={i} className={`grid size-[4.6rem] place-items-center rounded-2xl bg-coal ${i < shown ? 'pop' : 'text-dust'}`}>{i < shown ? e : '?'}</span>)}</p>;
  }
  return (
    <ol className="mt-5 space-y-2">
      {game.hints.map((h, i) => <li key={i} className={`rounded-xl px-4 py-2.5 font-semibold ${i < shown ? 'bg-coal' : 'border border-dashed border-ash text-dust'}`}>{i < shown ? h[0]!.toUpperCase() + h.slice(1) : `Indizio ${i + 1}`}</li>)}
    </ol>
  );
}

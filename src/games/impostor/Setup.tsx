import { useState } from 'react';
import { BackBar } from '../../core/party/party';
import { PlayerList } from '../../core/party/roster';
import { Button, Dialog, Screen, Segmented, Toggle } from '../../core/ui/ui';
import { CATEGORIES, MAX_PLAYERS, MIN_FOR_TWO_IMPOSTORS, MIN_PLAYERS, TEXT_UNIT, validate, type Pair, type Settings } from './logic';

const UNITS = [
  { value: '€', label: '€' }, { value: 'numero', label: 'Numero' }, { value: '/10', label: '1-10' }, { value: TEXT_UNIT, label: 'Testo' },
];

function CustomPairs({ pairs, onChange }: { pairs: Pair[]; onChange: (p: Pair[]) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [unit, setUnit] = useState('€');
  const ready = a.trim() && b.trim() && a.trim().toLowerCase() !== b.trim().toLowerCase();
  const add = () => {
    onChange([...pairs, { id: `nostre-${Date.now()}`, category: 'nostre', unit, a: a.trim(), b: b.trim() }]);
    setA('');
    setB('');
  };
  return (
    <div className="space-y-3">
      <p className="text-dust">Due domande diverse con risposte dello stesso tipo, sennò l'impostore si becca subito.</p>
      <input aria-label="Prima domanda" className="field" placeholder="Quanto spendi in sushi?" maxLength={120} value={a} onChange={(e) => setA(e.target.value)} />
      <input aria-label="Seconda domanda" className="field" placeholder="Quanto spendi in benzina?" maxLength={120} value={b} onChange={(e) => setB(e.target.value)} />
      <Segmented label="Tipo di risposta" value={unit} options={UNITS} onChange={setUnit} />
      <Button tone="quiet" disabled={!ready} onClick={add}>Aggiungi coppia</Button>
      <ul className="divide-y divide-ash">
        {pairs.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 text-sm break-words">{p.a}<br /><span className="text-dust">{p.b}</span></span>
            <button type="button" className="min-h-11 px-3 font-semibold text-hot" onClick={() => onChange(pairs.filter((x) => x.id !== p.id))}>Togli</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Setup({ title, settings, onChange, pool, custom, onCustom, canResume, onResume, onStart, onExit }: {
  title: string; settings: Settings; onChange: (s: Settings) => void; pool: Pair[]; custom: Pair[]; onCustom: (p: Pair[]) => void;
  canResume: boolean; onResume: () => void; onStart: () => void; onExit: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const set = (patch: Partial<Settings>) => { setError(null); onChange({ ...settings, ...patch }); };
  const { players, categories } = settings;
  const two = players.length >= MIN_FOR_TWO_IMPOSTORS;

  return (
    <Screen
      top={<BackBar onExit={onExit} />}
      footer={<>
        {error && <p role="alert" className="font-semibold text-hot">{error}</p>}
        <Button onClick={() => { const e = validate(settings, pool); if (e) setError(e); else if (canResume) setAsking(true); else onStart(); }}>Inizia</Button>
      </>}
    >
      <h1 className="font-display text-3xl leading-tight font-black">{title}</h1>
      {canResume && (
        <div className="mt-5"><Button tone="cream" onClick={onResume}>Riprendi la partita interrotta</Button></div>
      )}

      <PlayerList players={players} min={MIN_PLAYERS} max={MAX_PLAYERS}
        onChange={(p) => set({ players: p, ...(p.length < MIN_FOR_TWO_IMPOSTORS ? { impostors: 1 as const } : {}) })} />

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Impostori</h2>
        <Segmented label="Numero di impostori" value={two ? settings.impostors : 1} onChange={(v) => set({ impostors: v })}
          options={[{ value: 1 as 1 | 2, label: 'Uno' }, { value: 2, label: 'Due', disabled: !two }]} />
        {!two && <p className="mt-2 text-sm text-dust">Due impostori da {MIN_FOR_TWO_IMPOSTORS} giocatori in su.</p>}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Categorie</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.filter((c) => c.id !== 'nostre' || custom.length > 0).map((c) => {
            const on = categories.includes(c.id);
            return (
              <button key={c.id} type="button" aria-pressed={on} className={`min-h-11 rounded-full px-4 font-semibold ${on ? 'bg-cream text-night' : 'bg-coal text-dust'}`}
                onClick={() => set({ categories: on ? categories.filter((x) => x !== c.id) : [...categories, c.id] })}>{c.label}</button>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Discussione</h2>
        <Segmented label="Durata della discussione" value={settings.discussionSec} onChange={(v) => set({ discussionSec: v })}
          options={[{ value: 0, label: 'No' }, { value: 60, label: '1 min' }, { value: 120, label: '2 min' }, { value: 180, label: '3 min' }, { value: 300, label: '5 min' }]} />
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-bold">Voto</h2>
        <Segmented label="Tipo di voto" value={settings.vote} onChange={(v) => set({ vote: v })}
          options={[{ value: 'segreto' as Settings['vote'], label: 'Segreto' }, { value: 'gruppo', label: 'A voce' }]} />
        <p className="mt-2 text-sm text-dust">{settings.vote === 'segreto' ? 'Il telefono gira di nuovo e ognuno accusa qualcuno.' : 'Decidete insieme e toccate il nome. Più veloce.'}</p>
      </section>

      <section className="mt-6 space-y-2">
        <Toggle label="Avvisa l'impostore" hint="Spento: lo scopre solo quando esce la domanda vera." checked={settings.aware} onChange={(aware) => set({ aware })} />
        <Toggle label="Risposte senza nome" hint="Mescolate: nessuno sa chi ha scritto cosa." checked={settings.anonymous} onChange={(anonymous) => set({ anonymous })} />
      </section>

      <details className="mt-6 mb-2">
        <summary className="min-h-11 cursor-pointer py-2 font-display text-lg font-bold">Aggiungi domande vostre</summary>
        <CustomPairs pairs={custom} onChange={(p) => {
          onCustom(p);
          if (p.length > custom.length && !categories.includes('nostre')) set({ categories: [...categories, 'nostre'] });
          if (!p.length) set({ categories: categories.filter((c) => c !== 'nostre') });
        }} />
      </details>
      {asking && <Dialog title="C'è una partita a metà" body="Se ne inizi un'altra, quella si perde." confirm="Inizia la nuova" cancel="Riprendi quella" onConfirm={onStart} onCancel={() => { setAsking(false); onResume(); }} />}
    </Screen>
  );
}

export type Mood = 'calmo' | 'pensa' | 'felice' | 'boh' | 'giu';

const EYES: Record<Mood, React.ReactNode> = {
  calmo: <><circle cx="-9" cy="-3" r="3.4" /><circle cx="9" cy="-3" r="3.4" /></>,
  pensa: <><circle cx="-6" cy="-7" r="3.4" /><circle cx="12" cy="-7" r="3.4" /></>,
  felice: <g fill="none" stroke="#201c24" strokeWidth="3.4" strokeLinecap="round"><path d="M-14-2q5-7 10 0M4-2q5-7 10 0" /></g>,
  boh: <><circle cx="-9" cy="-3" r="3.4" /><path d="M4-3h10" stroke="#201c24" strokeWidth="3.4" strokeLinecap="round" /></>,
  giu: <g fill="none" stroke="#201c24" strokeWidth="3.4" strokeLinecap="round"><path d="M-14-4q5 5 10 0M4-4q5 5 10 0" /></g>,
};
const MOUTH: Record<Mood, string> = { calmo: 'M-9 9q9 7 18 0', pensa: 'M-3 11h9', felice: 'M-11 7q11 13 22 0', boh: 'M-7 11q6-4 14 0', giu: 'M-8 13q8-7 16 0' };

/** Il vinile sorridente di Party Arcade: i solchi girano, l'etichetta con la faccia resta dritta. */
export function Vinyl({ mood = 'calmo', color = 'var(--color-hot)', spin = false, className = '' }: { mood?: Mood; color?: string; spin?: boolean; className?: string }) {
  return (
    <svg viewBox="-64 -64 128 128" className={className} aria-hidden="true">
      <circle r="62" fill={color} />
      <g className={spin ? 'spin' : undefined}>
        <g fill="none" stroke="#201c24" strokeOpacity=".3" strokeWidth="1.6"><circle r="55" /><circle r="49" /><circle r="43" /><circle r="37" /></g>
        {/* Le tracce: archi di lunghezza diversa, così si vede che gira. */}
        <g fill="none" stroke="#fff4d8" strokeWidth="3" strokeLinecap="round" strokeOpacity=".8"><path d="M-46-28A54 54 0 0 1-22-49" /><path d="M43 24A49 49 0 0 1 26 41" /><path d="M-18 38A42 42 0 0 1-33 26" /></g>
      </g>
      <circle r="28" fill="#fff4d8" />
      <g fill="#201c24">{EYES[mood]}</g>
      <path d={MOUTH[mood]} fill={mood === 'felice' ? '#201c24' : 'none'} stroke="#201c24" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Indicatore di livello a cinque barre: 5 = lo dicono tutti, 1 = quasi nessuno. */
export function Level({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex h-7 items-end gap-1 ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`level w-2.5 rounded-sm ${i <= value ? 'bg-current' : 'bg-current opacity-20'}`} style={{ height: `${20 + i * 16}%`, animationDelay: `${i * 35}ms` }} />)}
    </span>
  );
}

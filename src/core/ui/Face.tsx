export const PLAYER_COLORS = [
  '#ffb52e', '#4fc3a1', '#6aa8ff', '#f58ac0', '#b7d94c', '#c79bff',
  '#ff9166', '#5fd4e8', '#e8d48a', '#8f9dff', '#7fd67a', '#e3a5a0',
];
export const colorOf = (i: number): string => PLAYER_COLORS[i % PLAYER_COLORS.length]!;

const MOUTHS = ['M20 41q12 9 24 0', 'M22 43h20', 'M24 42q8 5 16-2', 'M25 40q7 10 14 0'];

/** Il faccino di ogni giocatore. Quello losco ha le sopracciglia e guarda di lato. */
export function Face({ index, color, sly = false, size = 44, className = '' }: {
  index: number; color?: string; sly?: boolean; size?: number; className?: string;
}) {
  const ink = '#201c24';
  const dx = sly ? 3 : 0;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect x="2" y="2" width="60" height="60" rx={22 + (index % 3) * 4} fill={color ?? colorOf(index)} />
      <g className={sly ? 'shifty' : undefined} fill={ink}>
        <circle cx={23 + dx} cy="27" r="4.2" />
        <circle cx={41 + dx} cy="27" r="4.2" />
      </g>
      <g fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round">
        {sly && <path d="M15 17l13 4M49 17l-13 4" />}
        <path d={sly ? 'M24 43q10 1 17-5' : MOUTHS[index % MOUTHS.length]} />
      </g>
    </svg>
  );
}

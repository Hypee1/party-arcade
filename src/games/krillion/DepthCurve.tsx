import { useState } from 'react';
import type { RunResult } from '../../core/trivia/TriviaRun';

/** Profondità raggiunta dopo ogni risposta. Si tocca un punto per sapere quale domanda era. */
export function DepthCurve({ results }: { results: RunResult[] }) {
  const [active, setActive] = useState<number | null>(null);
  let sum = 0;
  const depths = [0, ...results.map((r) => (sum += r.points * 10))];
  const max = Math.max(sum, 100);
  const W = 340, H = 170, L = 6, R = 334, T = 14, B = 150;
  const x = (i: number) => L + 8 + ((R - L - 16) * i) / (depths.length - 1);
  const y = (d: number) => T + ((B - T) * d) / max;
  const path = depths.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d)}`).join('');
  const shown = active === null ? null : results[active - 1]!;
  return (
    <figure className="mt-7">
      <figcaption className="mb-2 font-display text-lg font-bold">La tua discesa</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Profondità dopo ogni risposta: ${depths.slice(1).join(', ')} metri`}>
        {[0, 0.5, 1].map((f) => <line key={f} x1={L} x2={R} y1={y(max * f)} y2={y(max * f)} stroke="var(--color-ash)" strokeWidth="1" />)}
        <path d={`${path}L${x(depths.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--color-hot)" opacity="0.1" />
        <path d={path} fill="none" stroke="var(--color-hot)" strokeWidth="2" strokeLinejoin="round" />
        {depths.map((d, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(d)} r={active === i ? 6 : 4.5} fill="var(--color-hot)" stroke="var(--color-night)" strokeWidth="2" />
            {i > 0 && <rect x={x(i) - 18} y="0" width="36" height={H} fill="transparent" onPointerEnter={() => setActive(i)} onClick={() => setActive(i)} />}
          </g>
        ))}
        <text x={R} y={y(max) + 16} textAnchor="end" fill="var(--color-cream)" fontSize="13" fontWeight="600">{sum.toLocaleString('it')} m</text>
      </svg>
      <p className="min-h-12 text-sm text-dust" aria-live="polite">
        {shown ? `${depths[active!]!.toLocaleString('it')} m dopo "${shown.prompt.text}" (+${shown.points * 10} m)` : 'Tocca un punto per vedere la domanda.'}
      </p>
    </figure>
  );
}

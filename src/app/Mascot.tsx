/** Ogni gioco è la stessa faccia con un vestito diverso. */
export function Mascot({ id, className = '' }: { id: string; className?: string }) {
  const ink = '#17120f', skin = '#f8ecd9';
  const eyes = (l = 24, r = 40, y = 30) => <g fill={ink}><circle cx={l} cy={y} r="3.8" /><circle cx={r} cy={y} r="3.8" /></g>;
  const line = (d: string, c = ink, w = 3.6) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  const head = <rect x="8" y="8" width="48" height="48" rx="19" fill={skin} />;
  const art: Record<string, React.ReactNode> = {
    impostor: <>{head}<g className="shifty">{eyes(27, 43)}</g>{line('M18 21l11 4M50 21l-11 4M26 44q9 1 15-4')}</>,
    quanti: <><rect x="26" y="4" width="36" height="36" rx="14" fill={skin} opacity=".55" /><rect x="4" y="18" width="42" height="42" rx="16" fill={skin} />{eyes(17, 33, 36)}{line('M20 47q5 5 10 0')}{line('M51 16l3 3 6-7')}</>,
    bomba: <>{line('M42 13q4-10 13-7', ink, 3)}<circle cx="57" cy="7" r="4.5" fill="#ff5436" /><circle cx="31" cy="36" r="24" fill={ink} /><g fill="#ffd62e"><circle cx="23" cy="33" r="3.8" /><circle cx="39" cy="33" r="3.8" /></g>{line('M24 46q7-6 14 0', '#ffd62e')}</>,
    asta: <>{head}{eyes()}{line('M24 42q8 7 16 0')}<g transform="rotate(28 50 14)"><rect x="38" y="5" width="22" height="12" rx="3" fill={ink} /><rect x="46" y="17" width="5" height="20" rx="2" fill={ink} /></g></>,
    falso: <>{head}{eyes(23, 41)}<g fill="none" stroke={ink} strokeWidth="2.8"><circle cx="23" cy="30" r="8.5" /><circle cx="41" cy="30" r="8.5" /></g><path d="M32 41q-9-5-14 4 8 3 14-1 6 4 14 1-5-9-14-4z" fill={ink} /></>,
    sintonia: <>{line('M24 10L17 2M40 10l7-8', skin, 3)}{head}{eyes()}{line('M22 43h20')}{line('M35 38v10', '#ff5436', 4.5)}</>,
    tribunale: <><path d="M6 46V26Q6 4 32 4t26 22v20h-9V26H15v20z" fill="#fff" /><rect x="13" y="13" width="38" height="44" rx="16" fill={skin} />{eyes(25, 39, 33)}{line('M20 26h9M35 26h9M26 47h12')}</>,
    krillion: <><path d="M10 36Q8 14 34 14q22 0 22 19T36 52H22l-9 8 1-12Q10 44 10 36z" fill={skin} />{eyes(30, 45, 31)}{line('M33 42q5 3 9 0')}{line('M42 15q3-10 12-10M35 14Q35 5 42 3', skin, 2.6)}<circle cx="8" cy="18" r="3" fill="none" stroke={skin} strokeWidth="2" /><circle cx="14" cy="8" r="2" fill="none" stroke={skin} strokeWidth="2" /></>,
    jetish: <>{head}<path d="M8 26q0-18 24-18t24 18z" fill={ink} /><rect x="11" y="22" width="19" height="15" rx="7" fill="#8fd3ff" stroke={ink} strokeWidth="3" /><rect x="34" y="22" width="19" height="15" rx="7" fill="#8fd3ff" stroke={ink} strokeWidth="3" />{line('M24 45q8 6 16 0')}</>,
    wonderhop: <g shapeRendering="crispEdges"><path d="M16 8h32v8h8v32h-8v8H16v-8H8V16h8z" fill={skin} /><path d="M20 24h8v8h-8zM36 24h8v8h-8zM20 40h4v4h16v-4h4v8H20z" fill={ink} /></g>,
    gamedle: <><rect x="2" y="16" width="60" height="36" rx="17" fill={skin} />{line('M12 34h12M18 28v12')}<circle cx="42" cy="38" r="3.8" fill={ink} /><circle cx="50" cy="30" r="3.8" fill={ink} />{line('M28 44q4 3 8 0', ink, 3)}</>,
  };
  return <svg viewBox="0 0 64 64" className={className} aria-hidden="true">{art[id]}</svg>;
}

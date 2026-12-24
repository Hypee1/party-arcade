/** Ogni gioco è la stessa faccia con un vestito diverso. */
export function Mascot({ id, className = '' }: { id: string; className?: string }) {
  const ink = '#201c24', skin = '#fff4d8';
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
    mix: <><circle cx="32" cy="32" r="26" fill="#ff7753" /><g fill="none" stroke={ink} strokeOpacity=".3" strokeWidth="1.5"><circle cx="32" cy="32" r="21" /><circle cx="32" cy="32" r="17" /></g><circle cx="32" cy="32" r="13" fill={skin} /><g fill={ink}><circle cx="27.5" cy="30" r="2" /><circle cx="36.5" cy="30" r="2" /></g>{line('M27 35.5q5 4 10 0', ink, 2.2)}</>,
    coro: <><circle cx="14" cy="38" r="13" fill={skin} opacity=".6" /><circle cx="50" cy="38" r="13" fill={skin} opacity=".6" /><circle cx="32" cy="34" r="20" fill={skin} />{eyes(25, 39, 29)}<ellipse cx="32" cy="42" rx="6" ry="7" fill={ink} /></>,
    'fuori-coro': <><g fill={skin} opacity=".55"><circle cx="12" cy="20" r="9" /><circle cx="12" cy="44" r="9" /><circle cx="33" cy="54" r="9" /></g><rect x="24" y="6" width="36" height="36" rx="14" fill={skin} transform="rotate(12 42 24)" />{line('M34 21q3-4 6 0M45 24q3-4 6 0', ink, 3.2)}{line('M36 32q6 5 11 1')}</>,
    'a-un-soffio': <><circle cx="30" cy="34" r="25" fill={skin} /><circle cx="30" cy="34" r="16" fill="none" stroke={ink} strokeWidth="3" strokeOpacity=".35" /><g fill={ink}><circle cx="23" cy="30" r="3.4" /><circle cx="37" cy="30" r="3.4" /></g>{line('M26 41h9')}{line('M61 6L48 19M61 6l-7 1M61 6l-1 7', ink, 3.4)}</>,
    riavvolgi: <><rect x="3" y="13" width="58" height="40" rx="9" fill={skin} /><rect x="11" y="21" width="42" height="17" rx="8.5" fill={ink} /><g fill={skin}><circle cx="20" cy="29.5" r="5" /><circle cx="44" cy="29.5" r="5" /></g><g fill={ink}><circle cx="18.5" cy="29.5" r="2" /><circle cx="42.5" cy="29.5" r="2" /></g>{line('M25 45q7 4 14 0', ink, 3.2)}</>,
    intenditori: <>{head}{line('M18 27q5-4 9 0M37 27q5-4 9 0', ink, 3.2)}<circle cx="42" cy="31" r="9" fill="none" stroke={ink} strokeWidth="2.8" />{line('M51 34q4 9 0 18', ink, 2.2)}{line('M25 45q7 3 13-1')}</>,
    'buco-nero': <><ellipse cx="32" cy="34" rx="30" ry="11" fill="none" stroke={skin} strokeWidth="4" transform="rotate(-18 32 34)" /><circle cx="32" cy="33" r="20" fill={ink} /><g fill={skin}><circle cx="25" cy="30" r="3.8" /><circle cx="40" cy="30" r="3.8" /></g>{line('M24 39q8 9 17 0z', skin, 3.2)}</>,
    tavolo: <><ellipse cx="32" cy="38" rx="28" ry="17" fill={skin} /><path d="M14 52v8M50 52v8" stroke={skin} strokeWidth="6" strokeLinecap="round" />{eyes(24, 40, 35)}{line('M25 43q7 6 14 0')}<g fill={skin} opacity=".7"><circle cx="12" cy="13" r="8" /><circle cx="32" cy="9" r="8" /><circle cx="52" cy="13" r="8" /></g></>,
    gamedle: <><rect x="2" y="16" width="60" height="36" rx="17" fill={skin} />{line('M12 34h12M18 28v12')}<circle cx="42" cy="38" r="3.8" fill={ink} /><circle cx="50" cy="30" r="3.8" fill={ink} />{line('M28 44q4 3 8 0', ink, 3)}</>,
  };
  return <svg viewBox="0 0 64 64" className={className} aria-hidden="true">{art[id]}</svg>;
}

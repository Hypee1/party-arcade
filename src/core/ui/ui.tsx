import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

/** Schermata a tutta altezza: il contenuto scorre, le azioni restano sotto il pollice. */
export function Screen({ top, footer, center, className = '', children }: {
  top?: ReactNode; footer?: ReactNode; center?: boolean; className?: string; children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  return (
    <div className={`flex h-[var(--app-h,100dvh)] flex-col pt-[var(--sat)] ${className}`}>
      {top}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className={`rise mx-auto flex min-h-full w-full max-w-lg flex-col px-5 py-5 ${center ? 'justify-center' : ''}`}>
          {children}
        </main>
      </div>
      {footer && (
        <footer className="mx-auto w-full max-w-lg space-y-3 px-5 pt-3 pb-[calc(1rem+var(--sab))]">{footer}</footer>
      )}
    </div>
  );
}

const TONES = {
  hot: 'bg-hot text-ember',
  cream: 'bg-cream text-night',
  quiet: 'bg-ash text-cream',
  ghost: 'text-dust',
} as const;

export function Button({ tone = 'hot', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      className={`min-h-14 w-full rounded-2xl px-5 py-3 text-lg font-bold transition-transform active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100 ${TONES[tone]} ${className}`}
      {...rest}
    />
  );
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-2xl bg-coal p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-xl px-2 font-semibold transition-colors disabled:opacity-35 ${o.value === value ? 'bg-cream text-night' : 'text-dust'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-4 py-2 text-left">
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-dust">{hint}</span>
      </span>
      <span className={`h-8 w-14 shrink-0 rounded-full p-1 transition-colors ${checked ? 'bg-hot' : 'bg-ash'}`}>
        <span className={`block size-6 rounded-full bg-cream transition-transform ${checked ? 'translate-x-6' : ''}`} />
      </span>
    </button>
  );
}

export function Dialog({ title, body, confirm, cancel, onConfirm, onCancel }: {
  title: string; body: string; confirm: string; cancel: string; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog
      ref={ref} onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[min(22rem,calc(100%-2.5rem))] rounded-3xl bg-coal p-6 text-cream backdrop:bg-black/70"
    >
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="mt-2 mb-5 text-dust">{body}</p>
      <div className="space-y-2">
        <Button onClick={onConfirm}>{confirm}</Button>
        <Button tone="quiet" onClick={onCancel}>{cancel}</Button>
      </div>
    </dialog>
  );
}

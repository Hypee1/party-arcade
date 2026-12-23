let ctx: AudioContext | null = null;
/** Da chiamare dentro un tocco: i browser sbloccano l'audio solo così. */
export function unlockAudio(): void {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { ctx = null; }
}
export function beep(freq: number, ms: number, type: OscillatorType = 'square', volume = 0.12): void {
  if (!ctx) return;
  // Una chiamata o un cambio di app mette in pausa l'audio dell'iPhone.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + ms / 1000);
}
export function boom(): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ctx.createBufferSource();
  const low = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = buffer;
  low.type = 'lowpass';
  low.frequency.setValueAtTime(1800, t);
  low.frequency.exponentialRampToValueAtTime(80, t + 1);
  g.gain.value = 0.9;
  src.connect(low).connect(g).connect(ctx.destination);
  src.start(t);
}

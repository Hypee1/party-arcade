// Schermate d'avvio per iPhone: Safari vuole un'immagine esatta per ogni schermo, sennò all'apertura si vede bianco.
// Serve Playwright (non è tra le dipendenze). Uso: node scripts/make-splash.mjs, poi copia i <link> in index.html.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const SCREENS = [[375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
const font = readFileSync('node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2').toString('base64');
const html = `<style>@font-face{font-family:U;src:url(data:font/woff2;base64,${font});font-weight:200 900}
body{margin:0;height:100vh;background:#17120f;color:#f8ecd9;display:grid;place-content:center;justify-items:center;font:900 44px/.95 U;letter-spacing:-.02em;text-align:center}</style>
<svg viewBox="0 0 64 64" width="150" style="margin-bottom:28px"><rect x="8" y="8" width="48" height="48" rx="19" fill="#ff5436"/><circle cx="27" cy="30" r="3.8" fill="#17120f"/><circle cx="43" cy="30" r="3.8" fill="#17120f"/><path d="M18 21l11 4M50 21l-11 4M26 44q9 1 15-4" fill="none" stroke="#17120f" stroke-width="3.6" stroke-linecap="round"/></svg>Party<br>Arcade`;
mkdirSync('public/splash', { recursive: true });
const b = await chromium.launch();
for (const [width, height, deviceScaleFactor] of SCREENS) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `public/splash/${width}x${height}@${deviceScaleFactor}.png` });
  await p.close();
  console.log(`    <link rel="apple-touch-startup-image" media="(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${deviceScaleFactor}) and (orientation: portrait)" href="./splash/${width}x${height}@${deviceScaleFactor}.png" />`);
}
await b.close();

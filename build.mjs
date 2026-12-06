import { build } from 'esbuild';
import QRCode from 'qrcode';
import fs from 'fs';
import { GH, LI, FB } from './src/data.js';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'none' });
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

const icon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  PIN: icon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
  PHONE: icon('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>'),
  MAIL: icon('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
  GH: icon('<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>'),
  LI: icon('<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>'),
  FB: icon('<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>'),
  DL: icon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'),
};

let qr = await QRCode.toString(GH,{ type: 'svg', margin: 0, color: { dark: '#0f172a', light: '#0000' } });
qr = qr.replace('<svg ', '<svg class="qr" ');

// decorative barcode (deterministic)
let seed = 7, bars = '', y = 0;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
while (y < 74) { const h = 1 + Math.floor(rnd() * 3.2); if (Math.floor(y / 2) % 2 === 0 || rnd() > 0.4) bars += `<rect x="0" y="${y}" width="12" height="${h}" fill="#0f172a"/>`; y += h + 1.6; }
const bar = `<svg class="bar" viewBox="0 0 12 74" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;

const face = (w, f) => `@font-face{font-family:Inter;font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync('assets/fonts/' + f).toString('base64')}) format("woff2")}`;
const fonts = [face(400, 'Inter-Regular.woff2'), face(500, 'Inter-Medium.woff2'), face(600, 'Inter-SemiBold.woff2'), face(700, 'Inter-Bold.woff2')].join('\n');

let html = fs.readFileSync('src/template.html', 'utf8');
html = html.replace('/*FONTS*/', () => fonts)
  .replace('/*I_PIN*/', () => I.PIN).replace('/*I_PHONE*/', () => I.PHONE).replace('/*I_MAIL*/', () => I.MAIL).replace('/*I_GH*/', () => I.GH)
  .replace('/*I_LI*/', () => I.LI).replace('/*I_FB*/', () => I.FB).replace('/*I_DL*/', () => I.DL)
  .replace('/*GLB*/', () => fs.readFileSync('assets/mannequin_avatar.glb').toString('base64'))
  .replace(/\/\*URL_GH\*\//g, () => GH).replace(/\/\*URL_LI\*\//g, () => LI).replace(/\/\*URL_FB\*\//g, () => FB)
  .replace('/*AVATAR*/', () => fs.readFileSync('assets/avatar.jpg').toString('base64'))
  .replace('/*QR*/', () => qr).replace('/*BAR*/', () => bar)
  .replace('/*JS*/', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
for (const f of ['CV_Huynh_Anh_Quoc_VI.pdf', 'CV_Huynh_Anh_Quoc_EN.pdf', 'jobfusion-demo.mp4', 'jobfusion-demo.jpg']) fs.copyFileSync('assets/' + f, 'dist/' + f);
if (fs.existsSync('assets/og.png')) fs.copyFileSync('assets/og.png', 'dist/og.png');
fs.writeFileSync('dist/_headers', '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/*.pdf\n  Cache-Control: public, max-age=3600\n/*.mp4\n  Cache-Control: public, max-age=86400\n');
console.log('built', (html.length / 1024).toFixed(0) + ' KB');

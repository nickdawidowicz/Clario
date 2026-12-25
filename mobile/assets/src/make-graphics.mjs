// Generuje ikony aplikacji i grafiki do Google Play ze znaku mark.svg.
//
// Uruchom (z głównego folderu projektu):
//   mkdir -p /tmp/icon && (cd /tmp/icon && npm i @resvg/resvg-js@2)
//   node mobile/assets/src/make-graphics.mjs
//
// Hasło aplikacji zmieniasz w stałej TAGLINE poniżej (i w mobile/src/config.ts).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Resvg } = await import('/tmp/icon/node_modules/@resvg/resvg-js/index.js');

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.resolve(here, '..');
const store = path.resolve(here, '../../../docs/google-play');

const TAGLINE = ['Twoja zdrowa baza', 'jedzenia i kosmetyków'];
const G = '#2E7D32';

const mark = fs.readFileSync(path.join(here, 'mark.svg'), 'utf8');
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const render = (s, out) => fs.writeFileSync(out, new Resvg(s, { font: { loadSystemFonts: true } }).render().asPng());
const scaled = (scale, tx, ty, m = mark) => `<g transform="translate(${tx} ${ty}) scale(${scale})">${m}</g>`;
const text = (x, y, size, color, value, bold = false) =>
  `<text x="${x}" y="${y}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${size}"${bold ? ' font-weight="bold"' : ''} fill="${color}">${value}</text>`;

// Ikony aplikacji
render(svg(1024, 1024, `<rect width="1024" height="1024" fill="${G}"/>` + scaled(1, 0, 0)), path.join(assets, 'icon.png'));
render(svg(1024, 1024, scaled(0.66, 174, 174)), path.join(assets, 'android-icon-foreground.png'));
render(svg(1024, 1024, `<rect width="1024" height="1024" fill="${G}"/>`), path.join(assets, 'android-icon-background.png'));
render(svg(1024, 1024, scaled(0.66, 174, 174, mark.replaceAll('#2E7D32', '#000000'))), path.join(assets, 'android-icon-monochrome.png'));
render(svg(1024, 1024, `<circle cx="512" cy="512" r="420" fill="${G}"/>` + scaled(0.8, 102, 102)), path.join(assets, 'splash-icon.png'));
render(svg(48, 48, `<rect width="48" height="48" rx="10" fill="${G}"/>` + scaled(48 / 1024, 0, 0)), path.join(assets, 'favicon.png'));

// Google Play: ikona 512×512 i grafika promocyjna 1024×500
fs.mkdirSync(store, { recursive: true });
render(svg(512, 512, `<rect width="512" height="512" fill="${G}"/>` + scaled(0.5, 0, 0)), path.join(store, 'ikona-512.png'));
render(
  svg(
    1024,
    500,
    `<rect width="1024" height="500" fill="${G}"/>` +
      scaled(0.42, 70, 35) +
      text(500, 225, 96, '#fff', 'Clario', true) +
      text(502, 295, 36, '#E8F5E9', TAGLINE[0]) +
      text(502, 343, 36, '#E8F5E9', TAGLINE[1]),
  ),
  path.join(store, 'grafika-1024x500.png'),
);
console.log('Gotowe: ikony w mobile/assets, grafiki w docs/google-play');

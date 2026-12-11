import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildGeoAtlas} from './build-geo-atlas.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');

fs.rmSync(distDir, {recursive: true, force: true});
fs.mkdirSync(assetsDir, {recursive: true});

// Copy crisp self-hosted modern variable WOFF2 fonts (Space Grotesk display, Plus Jakarta Sans UI, JetBrains Mono data)
const fontCopies = [
  {
    src: path.join(rootDir, 'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2'),
    out: 'plus-jakarta-sans-latin-wght.woff2',
  },
  {
    src: path.join(rootDir, 'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2'),
    out: 'space-grotesk-latin-wght.woff2',
  },
  {
    src: path.join(rootDir, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
    out: 'inter-latin-wght.woff2',
  },
  {
    src: path.join(rootDir, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
    out: 'jetbrains-mono-400.woff2',
  },
  {
    src: path.join(rootDir, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2'),
    out: 'jetbrains-mono-500.woff2',
  },
  {
    src: path.join(rootDir, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'),
    out: 'jetbrains-mono-700.woff2',
  },
];

for (const f of fontCopies) {
  if (fs.existsSync(f.src)) {
    fs.copyFileSync(f.src, path.join(assetsDir, f.out));
  }
}

const fontFaceCss = `@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-display: swap;
  font-weight: 200 800;
  src: url('./assets/plus-jakarta-sans-latin-wght.woff2') format('woff2-variations'),
       url('./assets/plus-jakarta-sans-latin-wght.woff2') format('woff2');
}
@font-face {
  font-family: 'Space Grotesk';
  font-style: normal;
  font-display: swap;
  font-weight: 300 700;
  src: url('./assets/space-grotesk-latin-wght.woff2') format('woff2-variations'),
       url('./assets/space-grotesk-latin-wght.woff2') format('woff2');
}
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url('./assets/inter-latin-wght.woff2') format('woff2-variations'),
       url('./assets/inter-latin-wght.woff2') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url('./assets/jetbrains-mono-400.woff2') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-display: swap;
  font-weight: 500 600;
  src: url('./assets/jetbrains-mono-500.woff2') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-display: swap;
  font-weight: 700;
  src: url('./assets/jetbrains-mono-700.woff2') format('woff2');
}
`;

// Minify CSS using esbuild transform
const rawStyles = fs.readFileSync(path.join(rootDir, 'src/ui/styles.css'), 'utf8');
const cssResult = await esbuild.transform(fontFaceCss + '\n' + rawStyles, {
  loader: 'css',
  minify: true,
});
fs.writeFileSync(path.join(distDir, 'app.css'), cssResult.code);

// Bundle & minify JavaScript (main app + off-main-thread Rust WASM search worker)
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15', 'chrome90', 'firefox90'],
  outfile: path.join(distDir, 'app.js'),
  legalComments: 'none',
});

await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/engine/spouse-worker.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15', 'chrome90', 'firefox90'],
  outfile: path.join(distDir, 'spouse-worker.js'),
  legalComments: 'none',
});

// Copy compiled Rust -> WebAssembly synastry & OLS linear regression binary
const wasmSrc = path.join(rootDir, 'src/wasm/synastry_search.wasm');
if (fs.existsSync(wasmSrc)) {
  fs.copyFileSync(wasmSrc, path.join(assetsDir, 'synastry_search.wasm'));
}

// Validate & emit minified lazy-loaded multi-lingual packs into dist/assets/locales/
const localesSrcDir = path.join(rootDir, 'src/i18n/locales');
const localesOutDir = path.join(assetsDir, 'locales');
if (fs.existsSync(localesSrcDir)) {
  fs.mkdirSync(localesOutDir, {recursive: true});
  let totalLocaleBytes = 0;
  let localeCount = 0;
  for (const file of fs.readdirSync(localesSrcDir)) {
    if (!file.endsWith('.json')) continue;
    const parsed = JSON.parse(fs.readFileSync(path.join(localesSrcDir, file), 'utf8'));
    const minified = JSON.stringify(parsed);
    fs.writeFileSync(path.join(localesOutDir, file), minified);
    totalLocaleBytes += Buffer.byteLength(minified, 'utf8');
    localeCount += 1;
  }
  console.log(`Built ${localeCount} lazy locale packs (${(totalLocaleBytes / 1024).toFixed(1)} KB total across all scripts)`);
}

// Compile open-source Natural Earth coastlines + global countries/states/prefectures/districts atlas
buildGeoAtlas(rootDir, assetsDir);

// Emit SVG favicon (Kala-Chakra Dharma Wheel emblem)
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#c83e1d"/>
  <circle cx="32" cy="32" r="22" fill="none" stroke="#fffdf9" stroke-width="3.2"/>
  <circle cx="32" cy="32" r="6" fill="#fffdf9"/>
  <g stroke="#fffdf9" stroke-width="2.6" stroke-linecap="round">
    <line x1="32" y1="7" x2="32" y2="57"/>
    <line x1="7" y1="32" x2="57" y2="32"/>
    <line x1="14.3" y1="14.3" x2="49.7" y2="49.7"/>
    <line x1="49.7" y1="14.3" x2="14.3" y2="49.7"/>
  </g>
</svg>`;
fs.writeFileSync(path.join(distDir, 'favicon.svg'), faviconSvg);

// Emit Web App Manifest for Android Tablet / iPad / Mobile Home Screen installability
const manifest = {
  name: 'Kala-Chakra · Jyotisha Observatory',
  short_name: 'Kala-Chakra',
  description: 'Deterministic Sidereal Indian Astrology (Jyotisha) Observatory with interactive place/map picker, Kala-Chakra wheel, multi-scale life timeline, Vedic calendar, and spouse synastry.',
  start_url: './',
  display: 'standalone',
  background_color: '#f3f0e8',
  theme_color: '#c83e1d',
  icons: [
    {
      src: './favicon.svg',
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any maskable',
    },
  ],
};
fs.writeFileSync(path.join(distDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// Ensure GitHub Pages serves everything cleanly without Jekyll interference
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

// Emit clean responsive static index.html
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
  <meta name="color-scheme" content="light dark"/>
  <script>try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){document.querySelector('meta[name="color-scheme"]').content=s;}}catch(e){}</script>
  <meta name="theme-color" content="#0b101d"/>
  <meta name="description" content="Deterministic Indian Astrology (Jyotisha) Observatory — Sidereal Kala-Chakra wheel, interactive map & Indian district picker, detailed Double-Transit life events, multi-scale timeline, Vedic calendar, and Spouse / Partner synastry."/>
  <meta name="apple-mobile-web-app-capable" content="yes"/>
  <meta name="apple-mobile-web-app-status-bar-style" content="default"/>
  <title>Kala-Chakra · Jyotisha Observatory</title>
  <link rel="icon" type="image/svg+xml" href="./favicon.svg"/>
  <link rel="manifest" href="./manifest.webmanifest"/>
  <link rel="stylesheet" href="./app.css"/>
</head>
<body>
  <div id="app"></div>
  <script src="./app.js" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(distDir, 'index.html'), html);

const jsSize = (fs.statSync(path.join(distDir, 'app.js')).size / 1024).toFixed(1);
const cssSize = (fs.statSync(path.join(distDir, 'app.css')).size / 1024).toFixed(1);
console.log(`Built dist/ successfully — app.js: ${jsSize} KB, app.css: ${cssSize} KB`);

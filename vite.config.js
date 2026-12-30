import fs from 'node:fs';
import crypto from 'node:crypto';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { releasePrint, versionsPlugin } from './tools/prints.mjs';
import { readerPlugin } from './tools/reader-plugin.mjs';
const READER = JSON.parse(fs.readFileSync('reader/lock.json', 'utf8')).id;
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
/* The calculator's modules were written for a page and for Node. In a bundle they must take their browser branch and attach to `self`. */
const engine = {
  name: 'engine-as-in-the-browser',
  enforce: 'pre',
  transform(code, id) {
    if (/[\\/]src[\\/]engine[\\/](?!self)[a-z]+\.js$/.test(id.split('?')[0]))
      return {
        code:
          code.replace(
            /typeof module\s*===\s*'object'\s*&&\s*module\.exports\)\s*module\.exports\s*=\s*(?:factory\((?:require\('[^']+'\))?\)|api)/,
            'false) 0',
          ) + '\nexport {};',
        map: null,
      };
  },
};
/* The public test version: npm run build:web, into dist-web/. It is a web page, so it asks search engines to stay away, may load and send nothing outside its own address, and keeps a copy of itself for use with no signal. */
const HEAD = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">
<title>Colloquy test version</title>
<meta name="robots" content="noindex, nofollow">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="./favicon.svg">
<link rel="apple-touch-icon" href="./icon-180.png">
<link rel="alternate" type="text/html" href="../review/" title="The main screens described in plain text">
<meta name="apple-mobile-web-app-title" content="Colloquy test">
<meta name="mobile-web-app-capable" content="yes">
<style>.wait{margin:24px;max-width:40em;font:17px/1.55 sans-serif;animation:wait 0s 1.5s backwards}@keyframes wait{from{visibility:hidden}}#app:not(:empty)+.wait{display:none}</style>`;
/* Shown when the app has not opened after a moment: a slow connection, an old browser or no JavaScript. It stands outside #app, or it would stay on the page once the app has started. */
const WAIT =
  '<p class="wait">Colloquy is loading. It needs JavaScript and a recent browser. If nothing opens, <a href="../review/" target="_top">read the main screens as plain pages</a>.</p>';
const webTest = {
  name: 'public-test-version',
  transformIndexHtml: {
    order: 'post',
    handler: h =>
      h.replace('<title>Colloquy</title>', HEAD).replace('<div id="app"></div>', '<div id="app"></div>' + WAIT),
  },
  closeBundle() {
    const files = fs
        .readdirSync('dist-web', { recursive: true, withFileTypes: true })
        .filter(f => f.isFile() && !/\.woff$|^(sw\.js|version\.json)$/.test(f.name))
        .map(f => (f.parentPath + '/' + f.name).replace(/\\/g, '/').replace(/^dist-web\//, ''))
        .filter(f => !f.startsWith('reader/')) // 119 MB, which come over when a reader is first used (src/reader/files.mjs)
        .sort(),
      page = fs.readFileSync('dist-web/index.html', 'utf8'),
      worker = fs.readFileSync('web/sw.js', 'utf8'),
      hash = crypto.createHash('sha256').update(worker);
    files.forEach(f => hash.update(f).update(fs.readFileSync('dist-web/' + f)));
    fs.writeFileSync(
      'dist-web/sw.js',
      worker
        .replace("'READER'", `'colloquy2-${'reader-' + READER}'`)
        .replace("'KEY'", `'colloquy2-${hash.digest('hex').slice(0, 12)}'`)
        .replace("['FILES']", JSON.stringify(['./', ...files.filter(f => f !== 'index.html')]))
        .replace("['MAIN']", JSON.stringify(files.filter(f => f.startsWith('assets/') && page.includes(f)))),
    );
    /* A running copy asks for this file to learn whether another one has been published (src/app/update.js). The browser never keeps it. */
    fs.writeFileSync(
      'dist-web/version.json',
      JSON.stringify({ version, release: releasePrint(import.meta.dirname).all }) + '\n',
    );
  },
};
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'web' ? 'web/app' : 'public',
  resolve: {
    alias: {
      /* jsPDF options this app does not use */
      html2canvas: '/src/app/empty.js',
      canvg: '/src/app/empty.js',
      dompurify: '/src/app/empty.js',
    },
  },
  plugins: [
    engine,
    versionsPlugin(import.meta.dirname),
    readerPlugin(mode, import.meta.dirname),
    preact(),
    ...(mode === 'web' ? [webTest] : []),
  ],
  /* Only the web version has an address where it can ask for a newer copy (src/app/update.js). */
  define: {
    __WEB_TEST__: JSON.stringify(mode === 'web'),
    __UPDATES__: JSON.stringify(mode === 'web'),
    __VERSION__: JSON.stringify(version),
  },
  build: {
    outDir: mode === 'web' ? 'dist-web' : 'dist',
    target: ['es2020', 'safari15'],
    chunkSizeWarningLimit: 4000,
  },
  server: { port: 4178, strictPort: true },
}));

/* Draws the app icon and splash from one mark: the sentencing range on its scale, bent into a C.
   usage: node tools/icons.mjs, then npx capacitor-assets generate. That second step rewrites the Android adaptive icon as small pictures:
   put back mipmap-anydpi-v26 and remove the new ic_launcher_foreground.png and ic_launcher_background.png files, because this project draws it as a vector.
   Remove the splash.png files it adds under android too: drawable/launch.xml is the Android launch screen. */
import { chromium } from 'playwright';
const mark = (c, dim) =>
  `<g fill="none" stroke="${c}" stroke-width="128"><path stroke-linecap="round" opacity="${dim}" d="M687.3 706.7A262 262 0 1 1 687.3 317.3"/><path d="M260.1 439.8A262 262 0 0 1 502.9 250.2"/></g>`;
const b = await chromium.launch(),
  p = await b.newPage();
const draw = async (name, size, svg, clear) => {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  await p.screenshot({ path: 'assets/' + name + '.png', omitBackground: !!clear });
};
const full = (bg, c, k = 1, dim = 0.4) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100vw" height="100vh">${
    bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''
  }<g transform="translate(${512 * (1 - k)} ${512 * (1 - k)}) scale(${k})">${mark(c, dim)}</g></svg>`;
await draw('icon-only', 1024, full('#0e5c54', '#fff'));
await draw('icon-foreground', 1024, full('', '#fff', 0.68), true);
await draw(
  'icon-background',
  1024,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="100vw" height="100vh"><rect width="1" height="1" fill="#0e5c54"/></svg>`,
);
await draw('splash', 2732, full('#f1f4f4', '#0e5c54', 0.26));
await draw('splash-dark', 2732, full('#0b0f10', '#7bd0c1', 0.26));
await b.close();

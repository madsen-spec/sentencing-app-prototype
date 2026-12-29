/* Walks through the built app as a person would, takes the pictures and writes down what a screen reader is given. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import sharp from 'sharp';
import { webkit } from 'playwright';
import * as lists from '../../web/site/screens.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
/* A small file server for one folder, under one path. */
export async function serve(root, base = '/') {
  const srv = http.createServer((q, r) => {
    let at = decodeURI(q.url.split('?')[0]);
    if (!at.startsWith(base)) return r.writeHead(404).end('Not found');
    at = path.join(root, at.slice(base.length));
    if (fs.existsSync(at) && fs.statSync(at).isDirectory()) at = path.join(at, 'index.html');
    fs.readFile(at, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(at)] || 'application/octet-stream' });
      r.end(e ? 'Not found' : d);
    });
  });
  await new Promise(done => srv.listen(0, '127.0.0.1', done));
  return {
    url: `http://127.0.0.1:${srv.address().port}${base}`,
    close: () => {
      srv.close();
      srv.closeAllConnections();
    },
  };
}

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, colorScheme: 'light' },
  tablet: { viewport: { width: 1180, height: 820 }, colorScheme: 'light' },
  dark: { viewport: { width: 390, height: 844 }, colorScheme: 'dark' },
};
/* The tree a screen reader is given. Left out: marks that only guide line breaks, and words a control repeats inside its own name. */
const CONTROL = /^\s*- '?(button|link|switch|radio|checkbox) "/;
function tidy(s) {
  const lines = s
      .replace(/[\u2060\u200b]/g, '')
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .filter(l => !/^\s*- (img|\/url: .*)$/.test(l)),
    deep = l => /^\s*/.exec(l)[0].length,
    out = [];
  let inside = -1;
  lines.forEach((l, i) => {
    if (inside >= 0 && deep(l) > inside) return;
    inside = CONTROL.test(l) && !/ "[^"]*"( \[[^\]]+\])*: \S/.test(l) ? deep(l) : -1;
    const next = /^\s*- '?switch "(.*?)"/.exec(lines[i + 1] || '');
    if (next && l.includes(next[1])) return;
    out.push(
      l
        .replace(/^(\s*)- /, '$1')
        .replace(/^(\s*)'(.*?)'?(:?)$/, '$1$2')
        .replace(/:$/, ''),
    );
  });
  return out.join('\n');
}
/* The matrix as text, for a reader who cannot see the official one, which is a picture. It comes from the data the app draws it from, and the build stops if a cell on the screen says anything else. */
function matrixText(cells, notes) {
  const { rows } = JSON.parse(fs.readFileSync(new URL('../../src/data/matrix.json', import.meta.url), 'utf8')),
    SCORES = [0, 1, 2, 3, 4],
    shown = rows.map((r, i) =>
      SCORES.map(p => {
        const { text, level } = r.cells[p],
          c = cells[i * SCORES.length + p] || {},
          /* The hours of community service stand in the sheet of a cell, and a dash is a dash of any length. */
          bare = t =>
            String(t)
              .replace(/ \(\d+-\d+\)$/, '')
              .replace(/[\s\u2060–-]+/g, '');
        if (c.id !== `m${r.ogs}-${p}` || c.level !== level || bare(c.text) !== bare(text))
          throw new Error(`The matrix shows “${c.level} ${c.text}” where its data has “${level} ${text}”`);
        return `${text}, level ${level}${c.mark && ', charge ' + c.mark}`;
      }),
    );
  if (cells.length !== rows.length * SCORES.length) throw new Error('The matrix shows ' + cells.length + ' cells');
  return [
    'Rows: the offense gravity score (OGS). Columns: the prior record score (PRS). A range is in months. Numbers in parentheses at levels A and B are hours of community service.',
    '',
    ['OGS', ...SCORES.map(p => 'PRS ' + p)].join(' | '),
    ...rows.map((r, i) => [r.ogs, ...shown[i]].join(' | ')),
    '',
    ...notes,
  ].join('\n');
}

/* The first lines of a long list, and how many follow. */
const start = (text, few) => {
  const l = text.split('\n');
  return few && l.length > few
    ? [...l.slice(0, few), `… and ${l.length - few} more lines of the same kind`].join('\n')
    : text;
};

export async function makeScreens(app, out) {
  const site = await serve(app),
    browser = await webkit.launch(),
    problems = [];
  fs.mkdirSync(out, { recursive: true });
  const walk = async kind => {
    const context = await browser.newContext({
        ...SIZES[kind],
        deviceScaleFactor: 2,
        hasTouch: true,
        reducedMotion: 'reduce',
      }),
      p = await context.newPage(),
      done = [];
    p.setDefaultTimeout(10000);
    p.on('pageerror', e => problems.push(kind + ': ' + e.message));
    p.on('console', m => m.type() === 'error' && problems.push(kind + ': ' + m.text()));
    await p.goto(site.url);
    await p.waitForSelector('.tabs');
    await p.evaluate(() => document.fonts.ready);
    for (const s of lists[kind]) {
      try {
        await s.go(p);
      } catch (e) {
        throw new Error(`Screen “${s.id}”: ${e.message}`);
      }
      await p.waitForSelector('.toast', { state: 'detached' });
      const scroller = await p.evaluateHandle(sel => {
        const n = sel && document.querySelector(sel);
        return (
          (n &&
            [n, ...n.querySelectorAll('*')].find(
              x => x.scrollHeight > x.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(x).overflowY),
            )) ||
          document.scrollingElement
        );
      }, s.sel || null);
      const at = await scroller.evaluate((e, words) => {
        e.scrollTop = 0;
        if (!words) return 0;
        const h = [...e.querySelectorAll('h2, h3')].find(x => x.textContent.trim() === words);
        if (!h) throw new Error('No heading “' + words + '”');
        e.scrollTop = Math.max(0, h.getBoundingClientRect().top - 90);
        return e.scrollTop;
      }, s.at || null);
      const pictures = [];
      let last = -1;
      for (let i = 0; i < (s.parts || 1); i++) {
        const top = await scroller.evaluate(
          (e, [from, n]) => {
            e.scrollTop = from + n * e.clientHeight * 0.74;
            return e.scrollTop;
          },
          [at, i],
        );
        if (top < last + 60 && i) break;
        last = top;
        await p.waitForTimeout(120);
        const file = s.id + (i ? '-' + (i + 1) : '') + '.png';
        await sharp(await p.screenshot())
          .png({ compressionLevel: 9, effort: 10 })
          .toFile(path.join(out, file));
        pictures.push(file);
      }
      await scroller.evaluate((e, from) => (e.scrollTop = from), at);
      const words = s.words || s.sel;
      done.push({
        ...s,
        kind,
        pictures,
        text: !words
          ? ''
          : s.table
          ? matrixText(
              await p.locator('.mx button').evaluateAll(l =>
                l.map(b => {
                  const part = s => b.querySelector(s)?.innerText.trim() || '',
                    text = [...b.childNodes].filter(n => !/^(?:I|EM)$/.test(n.nodeName)).map(n => n.textContent);
                  return { id: b.dataset.id, level: part('.lvl'), text: text.join(''), mark: part('em') };
                }),
              ),
              await p.evaluate(() => {
                const flat = n => n.innerText.trim().replace(/[\u2060\u200b]/g, '');
                return [
                  ...[...document.querySelectorAll('.legend li')].map(
                    l => 'Level ' + flat(l).replace(/\s*\n\s*/g, '. '),
                  ),
                  flat(document.querySelector('.matrix-screen > .foot')).replace(/\s+/g, ' '),
                ];
              }),
            )
          : start(tidy(await p.locator(words).first().ariaSnapshot()), s.few),
      });
    }
    await context.close();
    return done;
  };
  const [phone, tablet, dark] = await Promise.all(['phone', 'tablet', 'dark'].map(walk));
  await browser.close();
  site.close();
  if (problems.length) throw new Error('The app reported problems: ' + problems.join(' | '));
  return { phone, tablet, dark };
}

/* The three sample reports, made through the app's own buttons: the report, its preview, then “Save test PDF.” */
export async function makeSamples(app, out) {
  const site = await serve(app),
    { chromium } = await import('playwright'),
    browser = await chromium.launch(),
    p = await browser.newPage({ viewport: { width: 1180, height: 820 }, acceptDownloads: true });
  fs.mkdirSync(out, { recursive: true });
  p.setDefaultTimeout(15000);
  await p.goto(site.url);
  /* A search for retail theft leads with the summary offense, as a question. The sample is about merchandise worth more than $1,000, so its line is named. */
  for (const [q, line] of [
    ['2702(a)(1)', ''],
    ['dui 2nd offense highest', ''],
    ['retail theft', '$1,000, or a firearm'],
  ]) {
    await p.fill('input[type=search]', q);
    /* A long list asks a question first. */
    const all = p.locator('[data-id=show-all]');
    if (await all.count()) await all.click();
    await p.locator('.results .line', { hasText: line }).first().locator('.add').click();
  }
  await p.locator('.tabs button', { hasText: 'Case' }).click();
  /* With more than one charge, a sheet first says what a new score would change. */
  await p.locator('.prs button').nth(1).click();
  await p
    .locator('.sheet .btn', { hasText: /^Change / })
    .last()
    .click();
  await p.waitForSelector('.sheet', { state: 'detached' });
  await p.fill('input[type=text]', 'Made-up example');
  await p.locator('button.row', { hasText: 'About the defendant' }).click();
  for (const x of ['Owns or keeps firearms', 'Licensed or regulated work']) await lists.yesTo(p, x);
  await p.locator('.sheet [data-id=ask-noncitizen]').getByRole('radio', { name: 'No', exact: true }).click();
  await lists.license(p, 'nursing');
  await lists.save(p);
  const files = [];
  for (const [name, file] of [
    ['Short report', 'short-report.pdf'],
    ['Full report', 'full-report.pdf'],
    ['Client summary', 'client-summary.pdf'],
  ]) {
    await p.locator('button.row', { hasText: name }).click();
    const saved = p.waitForEvent('download');
    await p.locator('.sheet .btn', { hasText: 'Save test PDF' }).click();
    await (await saved).saveAs(path.join(out, file));
    await p.waitForSelector('.sheet', { state: 'detached' });
    files.push([name, file]);
  }
  await browser.close();
  site.close();
  return files;
}

/* Several phone pictures on one sheet, with a caption under each, for a reviewer who takes files and not links. */
export async function contactSheet(pictures, from, to, { width = 390, height = 844, across = 4 } = {}) {
  const gap = 28,
    foot = 40,
    down = Math.ceil(pictures.length / across),
    W = across * (width + gap) + gap,
    H = down * (height + foot + gap) + gap,
    at = i => [gap + (i % across) * (width + gap), gap + Math.floor(i / across) * (height + foot + gap)],
    label = pictures
      .map(
        ([, words], i) =>
          `<text x="${at(i)[0]}" y="${at(i)[1] + height + 27}" font-family="Arial" font-size="19" fill="#111819">${words
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')}</text>`,
      )
      .join('');
  await sharp({ create: { width: W, height: H, channels: 3, background: '#cfd6d6' } })
    .composite([
      ...(await Promise.all(
        pictures.map(async ([file], i) => ({
          input: await sharp(path.join(from, file)).resize(width, height).toBuffer(),
          left: at(i)[0],
          top: at(i)[1],
        })),
      )),
      { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${label}</svg>`) },
    ])
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(to);
}

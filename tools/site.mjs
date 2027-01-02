/* Builds the public test site into dist-site/, and a set of files to hand to a reviewer who cannot open links into dist-upload/.
   Run `npm run build:web` first. usage: node tools/site.mjs
   Nothing about the law is written here. Every figure, note and rule on the pages is printed by the app's own code, and every screen is walked through in the built app.
   The text of a page is Markdown. It becomes the web page and, word for word, the plain-text copy beside it. In a link, @/ stands for the top of the site. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { server } from './server.mjs';
import { html, esc, safe, link } from './markdown.mjs';
import { notices, noticesText } from './notices.mjs';
import { makeCases, SHORT } from './site/cases.mjs';
import { makeRules } from './site/rules.mjs';
import { makeScreens, makeSamples, contactSheet } from './site/screens.mjs';
import caseList from '../web/site/cases.mjs';
import tries from '../web/site/tries.mjs';
import { PAPERS } from '../web/site/screens.mjs';
import files, { skip } from '../web/site/files.mjs';

const OUT = 'dist-site',
  UP = 'dist-upload',
  APP = 'dist-web';
const read = f => fs.readFileSync(f, 'utf8'),
  { version } = JSON.parse(read('package.json')),
  { address, first } = JSON.parse(read('web/site/site.json')),
  approval = JSON.parse(read('content/approval.json')),
  number = n => n.toLocaleString('en-US'),
  kb = n => (n < 1024 ? '1 KB' : number(Math.round(n / 1024)) + ' KB'),
  WORDS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '),
  word = n => WORDS[n] || number(n),
  capital = s => s[0].toUpperCase() + s.slice(1);

/* ---- what must be true before anything is written ---- */
if (approval.maker)
  throw new Error('content/approval.json names a maker, so this is not the public copy. Build the site there.');
if (approval.date || approval.release || Object.keys(approval.rules || {}).length)
  throw new Error(
    'content/approval.json holds an approval, but these pages say that no attorney has approved the rules. Change their words first.',
  );
if (!fs.existsSync(APP + '/index.html')) throw new Error('Run npm run build:web first.');
if (!fs.existsSync(APP + '/reader'))
  throw new Error('This build has no readers, and the pages describe them. See reader/README.md.');
const under = f => (fs.statSync(f).isDirectory() ? fs.readdirSync(f).flatMap(x => under(f + '/' + x)) : [f]),
  built = fs.statSync(APP + '/index.html').mtimeMs,
  later = ['index.html', 'vite.config.js', 'package.json', 'src', 'rules', 'content', 'web/app', 'web/sw.js']
    .flatMap(under)
    .find(f => fs.statSync(f).mtimeMs > built);
if (later) throw new Error(`${later} is newer than ${APP}. Run npm run build:web again.`);
/* Every file of the project is described. node_modules may be a link and .git a file, so both go by name. */
const found = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const at = d === '.' ? f.name : d + '/' + f.name;
    if (/^(node_modules|\.git|reader-files|dist(-\w+)?)$/.test(f.name)) continue;
    if (f.isDirectory()) walk(at);
    else if (!skip.test(at)) found.push(at);
  }
})('.');
const named = files.flatMap(([, l]) => l.map(x => x[0])),
  lost = [
    ...found.filter(f => !named.includes(f)).map(f => f + ' is not described in web/site/files.mjs'),
    ...named.filter(f => !found.includes(f)).map(f => f + ' is described but does not exist'),
  ];
if (lost.length) throw new Error(lost.join('\n'));
/* Each output folder may be a checkout of its own, so a .git in it stays. */
for (const d of [OUT, UP]) {
  fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(d))
    if (f !== '.git') fs.rmSync(path.join(d, f), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const put = (f, data) => {
  const to = path.join(OUT, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, data);
};

/* What a stranger has to know, wherever a link or a passed-on file brings them in. */
const NOT_ADVICE =
    'It is not legal advice, it is not an official calculator, and it comes from no court or government office. Do not use it in a real case.',
  draft = where => `Test version ${version}. Draft. No attorney has approved what is ${where}. ${NOT_ADVICE}`,
  CODE_DRAFT = 'Draft: no attorney has approved the rules or the wording in this code. Not legal advice.',
  LISTING = 'offenses-draft.csv';

/* ---- the app's own answers ---- */
const load = f => server.ssrLoadModule(f),
  [M, N, A, D, { find }, { default: prints }] = await Promise.all(
    [
      '/src/app/model.js',
      '/src/engine/notes.mjs',
      '/src/app/areas.js',
      '/src/app/data.js',
      '/src/app/find.js',
      '/src/data/code-prints.json',
    ].map(load),
  );
const rules = makeRules({ M, A, ...D }),
  cases = makeCases({ M, N, A, E: await load('/src/app/ended.js'), find, cases: caseList, ruleUrl: rules.urlOf }),
  c = rules.counts;

/* Every line of the listing in one table. The first column travels with each line that is copied out of it. */
const cellOf = v => {
    const t = String(v ?? '')
      .replace(/[\u2060\u200b]/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\u2011/g, '-');
    return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  },
  /* The matrix prints RC in parentheses where an eligible person may serve the same time on restrictive conditions, and without them after a slash. */
  asInMatrix = t => (t.includes('/') ? t : t.replace(/ RC$/, ' (RC)')),
  scored = (grade, score, group) => `Grade ${grade}, gravity score ${score}, prior offense group ${group}`,
  PRINTED = 'Printed in the Code',
  head = [
    'Status of this file',
    'Statute',
    'Offense',
    'Description as printed',
    'Dates',
    'Grade',
    'Gravity score',
    'Prior offense group',
    PRINTED,
    'Corrected by the Commission',
    'Maximum',
    'Mandatory minimum',
    'Fine',
    ...[0, 1, 2, 3, 4].map(n => 'Range at prior record score ' + n),
    ...A.AREAS.map(a => a.label),
    'Statutes behind the figures',
  ],
  table = [
    head,
    ...rules.lines.map(e => {
      const x = M.charge({ uid: 'r', spec: { offense: e.id }, facts: M.blankFactsOf(), own: null }, '0'),
        dates = M.datedText(e),
        old = prints[e.id];
      return [
        'Draft, not approved by an attorney',
        e.cite,
        M.fullName(x),
        (e.parent ? e.parent.desc + ' ' : '') + e.desc,
        dates || '',
        M.gradeText(x.row.grade),
        x.row.ogs,
        M.pogText(x.row.entry.pog),
        old ? `${scored(...old.slice(1))} (204 Pa. Code § ${old[0]})` : '',
        old ? scored(M.gradeText(x.row.grade), x.row.ogs, M.pogText(x.row.entry.pog)) : '',
        x.maxFull,
        x.min.text + x.min.notes.map((k, i) => (i ? ' ' : '. ') + k.text).join(''),
        x.fine,
        ...[0, 1, 2, 3, 4].map(n => (x.strip ? asInMatrix(x.strip[n].text) : 'Not available')),
        ...M.byArea(x.consequences).map(a => A.STATUS[a.status]),
        N.figureSources(x.row, x.info)
          .map(k => k.cite)
          .join('; '),
      ];
    }),
  ],
  csv = '\ufeff' + table.map(r => r.map(cellOf).join(',')).join('\r\n') + '\r\n',
  marked = table.slice(1).filter(r => r[head.indexOf(PRINTED)]).length;
if (marked !== N.correctedLines)
  throw new Error(`${marked} corrected lines are marked in the listing, and the app knows ${N.correctedLines}.`);
/* How to read the listing, for every place that links to it. The range codes are in the words of the app's own guide. */
const cell = D.guide.find(x => x.id === 'cell'),
  AREA_WORDS =
    '**Applies** means the conviction alone brings at least one rule in that area. **Depends** means it turns on a fact. **Review** means the law is unsettled, or the charge alone cannot answer the question. **None found** means the app has no rule. It does not mean there is no consequence.',
  RANGE_WORDS = [
    cell.body.find(t => /symbol </.test(t)),
    ...cell.bullets.filter(t => /^(RS|P|RC|SL): /.test(t)),
    'LWOP: life without parole. A plus sign means at least. A number without a unit means months. Where a range uses days, hours or years, the word stands beside the number. In the gravity score column, the scores that begin with G or H are for murder.',
  ].join(' ');
await server.close();

/* ---- the app as a person sees it ---- */
fs.cpSync(APP, path.join(OUT, 'app'), { recursive: true });
const [shots, samples] = await Promise.all([
    makeScreens(APP, path.join(OUT, 'img')),
    makeSamples(APP, path.join(OUT, 'samples')),
  ]),
  screens = [...shots.phone, ...shots.tablet, ...shots.dark],
  pagesIn = f => (fs.readFileSync(path.join(OUT, 'samples', f), 'latin1').match(/\/Type \/Page\b(?!s)/g) || []).length;

/* ---- the code ---- */
named.forEach(f =>
  put(
    'code/' + f + '.txt',
    `/* Colloquy test version ${version}. ${CODE_DRAFT} This first line is not part of the file. */\n${read(f)}`,
  ),
);
const size = f => fs.statSync(f).size,
  codeIndex = [
    '# The code',
    '',
    `The app’s code, version ${version}, as plain text. What is left out is named at the end. The app is written in JavaScript with Preact, built with Vite, and wrapped for iPhone and Android with Capacitor. It has no server.`,
    '',
    `Read these first: ${[
      'src/app/model.js',
      'src/engine/index.mjs',
      'src/engine/consequences.mjs',
      'src/app/screens/Case.jsx',
      'tests/ui.mjs',
    ]
      .map(f => link(f, `@/code/${f}.txt`))
      .join(', ')}.`,
    '',
    'The files are here to be read and assessed. No license to use them elsewhere is given. The parts written by others keep their own licenses, listed in [the notices](@/THIRD-PARTY-NOTICES.txt).',
    '',
    ...files.flatMap(([name, l]) => [
      `## ${name}`,
      '',
      '| File | What it is for | Size |',
      '| --- | --- | --- |',
      ...l.map(([f, what]) => `| ${link(f, `@/code/${f}.txt`)} | ${safe(what)} | ${kb(size(f))} |`),
      '',
    ]),
    'The rules are easier to read on [their own pages](@/review/rules/) than in the JSON files.',
    '',
    'Not shown here: the app icons and the typeface; the files of the two readers, which stand beside the app and are named in reader/lock.json; the empty intake form; the made-up papers of the tests and what the reader finds in them; the text, styles and script of these pages; the web version’s manifest; the page shown when the app cannot open; the list of exact package versions; the README; the settings files whose names begin with a dot; and the iPhone and Android project folders.',
  ].join('\n');

put('THIRD-PARTY-NOTICES.txt', noticesText + '\n\n' + read('reader/NOTICES.txt'));
/* The two papers to try the readers with, so nobody needs a real one. */
put('samples/made-up-complaint.pdf', fs.readFileSync(PAPERS.complaint));
put('samples/made-up-intake-form.pdf', fs.readFileSync(PAPERS.form));

/* ---- the pages ---- */
const picture = (s, f, i) =>
    `![${s.title}${s.pictures.length > 1 ? `, picture ${i + 1} of ${s.pictures.length}` : ''}](@/img/${f})`,
  one = s =>
    [
      `## ${s.title} {#${s.id}}`,
      '',
      `**The way there:** ${s.how}`,
      '',
      `**What to judge:** ${s.look}`,
      '',
      s.pictures.map((f, i) => picture(s, f, i)).join(' '),
      '',
      ...(s.text
        ? ['What a screen reader is given:', '', '```', s.text, '```', '']
        : ['Picture only. There is no text for this one.', '']),
    ].join('\n'),
  screensPage = [
    '# Every main screen',
    '',
    `One made-up case on a phone, from the first search through the plea colloquy and an offer, then the Matrix and the Guide. After that, ${word(
      shots.tablet.length,
    )} iPad screens and ${word(shots.dark.length)} in the dark setting.`,
    '',
    `The case is aggravated assault, a loaded firearm carried by a person barred from having one, and a second DUI, with a prior record score of 2. [The Three counts example](@/review/cases/three-counts/) adds a deadly weapon, so its figures are higher. The last ${word(
      shots.phone.filter(s => /^(scan|form)/.test(s.id)).length,
    )} phone screens show the two readers with other made-up papers.`,
    '',
    `The pictures were taken from the running app, version ${version}, on a computer, in WebKit, the browser engine of the iPhone and iPad. The letters in them are Public Sans. An iPhone or iPad shows its own typeface.`,
    '',
    'The text under each phone picture is what the app gives a screen reader, so it can stand in for the picture. It leaves out the bar at the bottom, which moves between Charges, Case, Matrix and Guide. The matrix is written out as a table. A word such as “button” or “heading” at the start of a line names the kind of element. The iPad pictures and the dark one have no text.',
    '',
    'On this page:',
    '',
    ...screens.map(s => '- ' + link(s.title, '#' + s.id)),
    '',
    ...screens.map(one),
  ].join('\n'),
  screenTable = [
    '| Screen | The way there | What to judge |',
    '| --- | --- | --- |',
    ...screens.map(s => `| ${link(s.title, `@/review/screens/#${s.id}`)} | ${safe(s.how)} | ${safe(s.look)} |`),
  ].join('\n'),
  casesPage = [
    '# Worked examples',
    '',
    `${cases.pages.length} made-up cases, run through the app’s own code. Each page has every figure, note and consequence the app gives for that case, and says where to check them. They are here to be checked. They are not a statement that the app is right.`,
    '',
    ...cases.pages.map(x => `- ${link(x.title, `@/review/cases/${x.id}/`)}. ${safe(x.facts)}`),
    '',
    '## Every figure',
    '',
    SHORT,
    '',
    cases.figures,
    '',
    'Where an example names no day of the offense, its page says which days the figures assume.',
    '',
    '## Every area',
    '',
    AREA_WORDS,
    '',
    cases.areas,
    '',
  ].join('\n');
const pick = (id, v) => `<label><input type="radio" name="${id}" value="${v}"><span>${v}</span></label>`,
  task = t => `<li data-id="${t.id}">
        <h3>${t.title}</h3>
        <p>${t.text}</p>
        <p class="go"><a href="./app/">Open the app</a></p>
        <fieldset class="js-only"><legend>${t.ask}</legend><div class="picks">${['Yes', 'Partly', 'No']
    .map(v => pick(t.id, v))
    .join('')}</div></fieldset>
        <label class="say js-only">Anything to add?<textarea data-note="${
          t.id
        }-note" rows="1" aria-label="Anything to add? ${t.title}"></textarea></label>
      </li>`;
const sizes = new Map();
for (const f of fs.readdirSync(path.join(OUT, 'img'))) {
  const { width, height } = await sharp(path.join(OUT, 'img', f)).metadata();
  sizes.set(f, [width, height]);
}
/* On a phone the picture on the start page is cut off, so the list stays close. The cut goes through a gap between two rows, the one nearest to 485 points down, found in the picture itself. */
async function cut(from, to, near = 970) {
  const at = path.join(OUT, 'img', from),
    [width, height] = sizes.get(from),
    { data, info } = await sharp(at).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true }),
    wide = info.width * info.channels,
    same = y => {
      for (let x = 0; x < wide; x++) if (Math.abs(data[y * wide + x] - data[(y - 1) * wide + x]) > 3) return false;
      return true;
    };
  let best = 0;
  for (let y = 1, start = 0; y <= height; y++)
    if (y === height || !same(y)) {
      const middle = (start + y) >> 1;
      if (y - start >= 16 && Math.abs(middle - near) < Math.abs(best - near)) best = middle;
      start = y;
    }
  if (Math.abs(best - near) > 160) throw new Error(from + ' has no gap between two rows where the start page cuts it');
  await sharp(at)
    .extract({ left: 0, top: 0, width, height: best })
    .png({ compressionLevel: 9, effort: 10 })
    .toFile(path.join(OUT, 'img', to));
  sizes.set(to, [width, best]);
  return to;
}
const at = f => `"./img/${f}" width="${sizes.get(f)[0]}" height="${sizes.get(f)[1]}"`,
  light = shots.phone.find(s => s.id === 'charge').pictures[0],
  night = shots.dark[0].pictures[0],
  front = `<picture>
    <source media="(min-width: 1020px) and (prefers-color-scheme: dark)" srcset=${at(night)}>
    <source media="(min-width: 1020px)" srcset=${at(light)}>
    <source media="(prefers-color-scheme: dark)" srcset=${at(await cut(night, 'start-dark.png'))}>
    <img src=${at(await cut(light, 'start-light.png'))} alt="The app on a phone, showing one charge. Opens the app.">
  </picture>`;
/* How many breakdowns or sections stand in a folder. “read” is the day on which a file was made. */
const entries = d =>
  fs
    .readdirSync(d)
    .flatMap(f => Object.keys(JSON.parse(read(d + '/' + f))))
    .filter(k => k !== 'read').length;
const fill = {
  address,
  first,
  version,
  changes: JSON.parse(read('rules/changes.json')).changes.length,
  checked: c.checked,
  checkedDay: c.checked.replace(' ', '\u00a0'),
  tasks: word(tries.length),
  Tasks: capital(word(tries.length)),
  tries: tries.map(task).join('\n      '),
  picture: front,
  cases: cases.pages.length,
  rules: number(c.rules),
  lines: number(c.lines),
  corrected: N.correctedLines,
  breakdowns: number(entries('content/elements')),
  sections: number(entries('statutes')),
  boards: c.boards,
  areaCount: word(A.AREAS.length),
  listing: LISTING,
  areaWords: AREA_WORDS,
  rangeWords: RANGE_WORDS,
  screens: screenTable,
  figures: cases.figures,
  areas: cases.areas,
  short: SHORT,
  shortPages: pagesIn('short-report.pdf'),
  fullPages: pagesIn('full-report.pdf'),
  clientPages: pagesIn('client-summary.pdf'),
};
const filled = s =>
  s.replace(/\{\{(\w+)\}\}/g, (all, k) => {
    if (!(k in fill)) throw new Error('Nothing to put in ' + all);
    return fill[k];
  });
const pages = [
  ['review', filled(read('web/site/overview.md'))],
  ['review/screens', screensPage],
  ['review/cases', casesPage],
  ...cases.pages.map(x => ['review/cases/' + x.id, x.md + '\n[All worked examples](@/review/cases/)\n']),
  ['review/rules', rules.index],
  ...rules.pages.map(p => ['review/rules/' + p.id, p.md]),
  ['code', codeIndex],
].map(([at, md]) => ({ at, md, title: /^# (.+?)(?: \{#.*)?$/m.exec(md)[1].replace(/\\(.)/g, '$1') }));

const NAV = [
    ['app/', 'Open the app'],
    ['review/', 'Overview'],
    ['review/screens/', 'Screens'],
    ['review/cases/', 'Examples'],
    ['review/rules/', 'Rules'],
    ['code/', 'Code'],
  ],
  CSP =
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'";
/* The note stands under the title. A page that states its own status keeps its own words. A link to one rule skips the title, so a short form stays in view at the edge of the window. */
const STAY =
    '<div class="stay" aria-hidden="true"><p>Draft, not approved by an attorney. Not legal advice.</p></div>\n',
  NOTE = `<p class="note"><strong>Test version. Draft.</strong> No attorney has approved what is on this page. ${NOT_ADVICE} <a href="@/">About this test</a></p>`,
  OWN = '<p><strong>Status: draft.</strong>',
  noted = h =>
    h.includes(OWN)
      ? h.replace(OWN, STAY + OWN.replace('<p>', '<p class="note">'))
      : h.replace('</h1>', '</h1>\n' + STAY + NOTE);
const shell = ({ title, body, kind, up, about, at = '', script = false, plain = '' }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<link rel="icon" type="image/svg+xml" href="${up}app/favicon.svg">
${[400, 600, 700]
  .map(w => `<link rel="preload" as="font" type="font/woff2" href="${up}fonts/public-sans-${w}.woff2" crossorigin>`)
  .join('\n')}
<link rel="stylesheet" href="${up}site.css">${
  plain ? `\n<link rel="alternate" type="text/plain" href="${plain}" title="This page as plain text">` : ''
}${script ? `\n<script src="${up}home.js" defer></script>` : ''}
</head>
<body class="${kind}" data-version="${version}">
<header class="wrap bar"><a class="brand" href="${up}"><img src="${up}app/favicon.svg" alt="" width="32" height="32">Colloquy</a><nav aria-label="Pages">${NAV.map(
  ([to, name]) => `<a href="${up}${to}"${at + '/' === to ? ' aria-current="page"' : ''}>${name}</a>`,
).join('')}</nav></header>
${body}
<footer class="wrap"><p>Test version ${version}. No attorney has approved these rules. General information, not legal advice. Colloquy is a working name. It is not affiliated with the Pennsylvania Commission on Sentencing, any court or any other government body.</p><p>${
  plain ? `<a href="${plain}">This page as plain text</a> · ` : ''
}<a href="${up}THIRD-PARTY-NOTICES.txt">Notices</a></p></footer>
</body>
</html>
`;
const pictured = h =>
  h.replace(/<img src="([^"]*img\/([^"]+))"/g, (_, src, f) => {
    const [w, x] = sizes.get(f);
    return `<img${w > x ? ' class="tab"' : ''} src="${src}" width="${w}" height="${x}"`;
  });
const contents = h => h.replace('<p>On this page:</p>\n<ul>', '<p>On this page:</p>\n<ul class="contents">');
for (const p of pages) {
  const up = '../'.repeat(p.at.split('/').length);
  p.txt = draft('on this page') + '\n\n' + p.md.replace(/@\//g, address);
  p.html = shell({
    title: p.title + ' · Colloquy test version',
    about:
      'Part of a test version of a Pennsylvania sentencing app. Made-up cases, and draft rules that no attorney has approved. Not legal advice.',
    kind: 'doc',
    up,
    at: p.at,
    plain: 'index.txt',
    body: `<main class="wrap">\n${noted(contents(pictured(html(p.md)))).replace(
      /(href|src)="@\//g,
      `$1="${up}`,
    )}\n</main>`,
  });
  put(p.at + '/index.html', p.html);
  put(p.at + '/index.txt', '\ufeff' + p.txt);
}
put('review/' + LISTING, csv);

/* The page people land on. */
put(
  'index.html',
  shell({
    title: 'Colloquy: test a draft Pennsylvania sentencing app',
    about:
      'A test version of a Pennsylvania sentencing app for phones and tablets. Draft rules that no attorney has approved. Not legal advice.',
    kind: 'home',
    up: './',
    script: true,
    body: filled(read('web/site/home.html')).trim(),
  }),
);
put(
  '404.html',
  shell({
    title: 'Page not found · Colloquy test version',
    about: 'This page does not exist. It was asked for on the test version of a Pennsylvania sentencing app.',
    kind: 'doc',
    up: address,
    body: `<main class="wrap">\n<h1>This page does not exist</h1>\n<p>The address may have been cut short. <a href="${address}">Go to the start page</a>, or <a href="${address}review/">read the overview</a>.</p>\n</main>`,
  }).replaceAll("'self'", new URL(address).origin),
);
put('.nojekyll', '');
put('home.js', read('web/site/home.js'));
put('site.css', read('web/site/site.css'));
for (const w of [400, 600, 700])
  put(
    `fonts/public-sans-${w}.woff2`,
    fs.readFileSync(`node_modules/@fontsource/public-sans/files/public-sans-latin-${w}-normal.woff2`),
  );

const absolute = s => s.replace(/@\//g, address);
put(
  'llms.txt',
  absolute(
    [
      '# Colloquy, test version ' + version,
      '',
      '> A test version of an app for Pennsylvania criminal lawyers, for iPhone, iPad, Android and the web. It gives the sentencing guideline range, the maximum, any mandatory minimum and the fine for a charge, and what a conviction does to firearms, driving, licenses, immigration status, work and more. Behind each charge stand the elements of the offense and the full text of its statute. Draft: an AI tool drafted the rules, the wording and the code, and no attorney has approved the rules. Every case is made up. Not legal advice.',
      '',
      'The pages below are plain text, except the start page, the app, the sample reports, which are PDFs, and the listing, which is a CSV file. Where an address ends in index.txt, the same address without index.txt is the web page.',
      '',
      '## Start here',
      '',
      '- [Overview](@/review/index.txt): what the app is for, how it decides, what is tested, what is weak, and the questions to answer',
      '- [Every main screen](@/review/screens/index.txt): the way there and, for the phone screens, the text a screen reader is given',
      '- [Worked examples](@/review/cases/index.txt): every figure for ' + cases.pages.length + ' made-up cases',
      '- [The rules](@/review/rules/index.txt): how to read them, and what each area leaves out',
      '- [The code](@/code/index.txt): the app’s code, with what each file is for',
      `- [Start page](@/): ${word(tries.length)} tasks for a person who tests the app`,
      '- [The app](@/app/): needs JavaScript',
      '',
      '## Sample reports from one made-up case',
      '',
      `- [Short report](@/samples/short-report.pdf): ${fill.shortPages} pages`,
      `- [Full report](@/samples/full-report.pdf): ${fill.fullPages} pages`,
      `- [Client summary](@/samples/client-summary.pdf): ${fill.clientPages} pages`,
      '',
      '## Worked examples',
      '',
      ...cases.pages.map(x => `- [${x.title}](@/review/cases/${x.id}/index.txt)`),
      '',
      '## The rules, page by page',
      '',
      ...rules.pages.map(
        p => `- [${p.title}](@/review/rules/${p.id}/index.txt): ${p.count} ${p.count === 1 ? 'rule' : 'rules'}`,
      ),
      '',
      '## Data',
      '',
      `- [The whole listing](@/review/${LISTING}): ${number(
        c.lines,
      )} lines, with the standard range at each prior record score, the maximum, the fine and any mandatory minimum`,
      '- [Elements of the offenses in Title 18](@/code/content/elements/18.json.txt) and [the text of Title 18](@/code/statutes/18.json.txt), as JSON. The code index has the files for the other titles',
      '',
      'In the listing, a column for each area says what a conviction does. ' + AREA_WORDS,
      '',
      'Codes in the range columns: ' + RANGE_WORDS,
      '',
      `The published Pennsylvania Code still prints ${N.correctedLines} lines the old way. In those lines the columns “${PRINTED}” and “Corrected by the Commission” show both.`,
      '',
    ].join('\n'),
  ),
);

/* ---- the files for a reviewer who takes uploads ---- */
const up = (f, data) => fs.writeFileSync(path.join(UP, f), data),
  text = at => pages.find(p => p.at === at).txt,
  many = l => l.join('\n\n' + '='.repeat(72) + '\n\n');
up('1-overview.md', text('review'));
up('2-screens.md', text('review/screens'));
const whole = l => draft('in this file') + '\n\n' + many(l.map(absolute));
up('3-worked-examples.md', whole([casesPage, ...cases.pages.map(x => x.md)]));
up('4-rules.md', whole([rules.index, ...rules.pages.map(p => p.md)]));
up('5-listing-draft.csv', csv);
const DATA = /^(rules\/.+\.json|src\/data\/offenses\.json)$/;
up(
  '6-code.txt',
  many([
    `Colloquy test version ${version}. ${CODE_DRAFT}\n\nThe app’s code, one file after another. Left out: the rule files, which are in 4-rules.md in readable form, and the listing, which is in 5-listing-draft.csv.`,
    ...named.filter(f => !DATA.test(f)).map(f => `FILE: ${f}\n\n${read(f)}`),
  ]),
);
const caps = shots.phone.flatMap(s =>
    s.pictures.map((f, i) => [f, s.title + (s.pictures.length > 1 ? ` (${i + 1} of ${s.pictures.length})` : '')]),
  ),
  half = Math.ceil((caps.length + 1) / 2),
  all = [...caps, [shots.dark[0].pictures[0], shots.dark[0].title]];
await Promise.all([
  contactSheet(all.slice(0, half), path.join(OUT, 'img'), path.join(UP, '7-phone-screens-1.png')),
  contactSheet(all.slice(half), path.join(OUT, 'img'), path.join(UP, '8-phone-screens-2.png')),
  contactSheet(
    shots.tablet.map(s => [s.pictures[0], s.title]),
    path.join(OUT, 'img'),
    path.join(UP, '9-ipad-screens.png'),
    { width: 1180, height: 820, across: 1 },
  ),
]);
fs.copyFileSync(path.join(OUT, 'samples/full-report.pdf'), path.join(UP, '10-sample-full-report.pdf'));

/* ---- checks ---- */
const bad = [],
  have = new Map();
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const at = path.join(d, f.name);
    if (f.name === '.git') continue;
    if (f.isDirectory()) walk(at);
    else have.set(path.relative(OUT, at).replace(/\\/g, '/'), at);
  }
})(OUT);
const ids = new Map(),
  idsOf = f => {
    if (!ids.has(f)) ids.set(f, new Set([...read(have.get(f)).matchAll(/ id="([^"]+)"/g)].map(m => m[1])));
    return ids.get(f);
  };
const aim = (from, to) => {
  const [p, id] = to.split('#'),
    base = new URL(from, 'http://x/'),
    at = p ? decodeURI(new URL(p, base).pathname.slice(1)) : from,
    f = !at || at.endsWith('/') ? at + 'index.html' : at;
  if (!have.has(f)) return bad.push(`${from}: ${to} leads nowhere`);
  if (id && f.endsWith('.html') && !idsOf(f).has(id)) bad.push(`${from}: ${to} names a place that is not on the page`);
};
for (const f of have.keys()) {
  if (f.endsWith('.html')) {
    const h = read(have.get(f));
    for (const [, to] of h.matchAll(/ (?:href|src|srcset)="([^"]+)"/g)) {
      if (to.startsWith(address)) aim('index.html', './' + to.slice(address.length));
      else if (!/^https?:/.test(to)) aim(f, to);
    }
    if (!/<meta name="robots" content="noindex, nofollow">/.test(h))
      bad.push(f + ' does not ask search engines to stay away');
    if (!/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; /.test(h))
      bad.push(f + ' has no content security policy');
    if (!/<meta name="description" content="[^"]+">/.test(h)) bad.push(f + ' has no description');
    if (/^(review|code)\//.test(f)) {
      const words = h.slice(h.indexOf('<main')).replace(/<[^>]+>/g, '');
      if (!words.slice(0, 1500).includes('No attorney has approved')) bad.push(f + ' does not say that it is a draft');
    }
  }
  if (/^(review|code)\/.*\.txt$/.test(f) && !/no attorney has approved/i.test(read(have.get(f)).split('\n')[0]))
    bad.push(f + ' does not say in its first line that it is a draft');
  if (/^(review|code)\/.*index\.txt$|^llms\.txt$/.test(f))
    for (const [, to] of read(have.get(f)).matchAll(/\]\((https?:[^)]+)\)/g))
      if (to.startsWith(address)) aim('index.html', './' + to.slice(address.length));
  if (
    /\.(html|txt|css|js)$/.test(f) &&
    !/^(app|code)\//.test(f) &&
    /@\/|\{\{|undefined|\[object|NaN\b/.test(read(have.get(f)))
  )
    bad.push(
      f +
        ': a placeholder was left in: ' +
        /.{0,40}(@\/|\{\{|undefined|\[object|NaN\b).{0,40}/.exec(read(have.get(f)))[0],
    );
}
pages.filter(p => p.md.length > 125000).forEach(p => bad.push(`${p.at} is too long for one page: ${p.md.length}`));
notices.filter(n => !n.license).forEach(n => bad.push('No license stated for ' + n.name));
if (bad.length) throw new Error(bad.length + ' problems\n  ' + bad.slice(0, 40).join('\n  '));

const total = [...have.values()].reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(
  `${have.size} files, ${(total / 1048576).toFixed(1)} MB in ${OUT}. Longest page ${kb(
    Math.max(...pages.map(p => p.md.length)),
  )}. ${screens.length} screens, ${samples.length} reports, ${notices.length} notices${
    notices.some(n => !n.text)
      ? ' (no license text in ' +
        notices
          .filter(n => !n.text)
          .map(n => n.name)
          .join(', ') +
        ')'
      : ''
  }.`,
);
fs.readdirSync(UP).forEach(f => console.log('  ' + f, kb(fs.statSync(path.join(UP, f)).size)));
process.exit(0);

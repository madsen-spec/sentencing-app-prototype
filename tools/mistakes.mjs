/* Do the tests notice a wrong statement? This puts one deliberate mistake at a time into a copy of the project, runs the tests that guard the place, and names the ones that failed. Then it puts the right text back and runs them again.
   Findings Z04 and E03 of December 26, 2026 asked for it: every test had passed with a felony conviction as a condition for discipline of a teacher, and with limits of 40 and 80 months for a drug record.
   Nothing in the project itself is changed. The copies stand in the system's folder for temporary files and are removed at the end.
   usage: node tools/mistakes.mjs [part of a name …] [--screens] [--out <file.md>]
   --screens adds the mistakes that only a browser can show. Each needs a build and Chromium.
   It ends with an error if a mistake goes unnoticed, or if the tests fail with the right text. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2),
  out = args.includes('--out') ? args.splice(args.indexOf('--out'), 2)[1] : '',
  screens = args.includes('--screens') && !!args.splice(args.indexOf('--screens'), 1),
  AT_ONCE = 3;

/* The facts a check at a plea hearing rests on, each left out of the comparison in turn (E03). */
const FORGOTTEN = [
  ['citizenship', 'profile: c.profile,', 'profile: { ...c.profile, noncitizen: null },'],
  ['commercial license', 'profile: c.profile,', 'profile: { ...c.profile, cdl: null },'],
  ['guns', 'profile: c.profile,', 'profile: { ...c.profile, gun: null },'],
  ['family', 'profile: c.profile,', 'profile: { ...c.profile, family: null },'],
  ['arrest', 'events: bare((c.events || []).filter(e => e.at)),', 'events: [],'],
  ['custody case', 'risks: { ...risks,', 'risks: { ...risks, custody: null,'],
];
/* name, of: the finding. says: the wrong statement. swap: [the right text, the wrong one] in file, each: everywhere it stands. rule: [id, fields] in a file of rules. by: the test files that must notice, named: only these tests of them. screen: the same for tests/ui.mjs. */
const MISTAKES = [
  {
    name: 'teacher-condition',
    of: 'Z04',
    says: 'Discipline of a teacher for conduct applies only if there is a felony conviction',
    file: 'rules/work.json',
    rule: ['educator-other-discipline', { needs: 'the person is convicted of a felony' }],
    by: ['review-53'],
    named: 'teacher|educator|same card',
  },
  {
    name: 'teacher-words',
    of: 'Z04',
    says: 'The card for a teacher asks for a felony conviction in its text',
    file: 'rules/work.json',
    swap: [
      'Conduct alone can support discipline, whatever the grade, if the Commission finds a listed ground',
      'Conduct can support discipline after a felony conviction, if the Commission finds a listed ground',
    ],
    by: ['review-16', 'review-53'],
    named: 'teacher|educator|same card|conduct review',
  },
  {
    name: 'limits-worked-out',
    of: 'Z04',
    says: 'A drug sentence counts as short up to 40 and 80 months',
    file: 'src/engine/qualifying.mjs',
    swap: ['const LOW = 30,\n  HIGH = 60,', 'const LOW = 40,\n  HIGH = 80,'],
    by: ['review-41', 'review-53'],
    named: 'months|sentence',
  },
  {
    name: 'limits-card',
    of: 'Z04',
    says: 'The card beside a second conviction names 40 and 80 months',
    file: 'rules/sentencing.json',
    rule: [
      'rc-drug-ten-unsettled',
      {
        needs:
          'the sentence on this count was under 40 months minimum and under 80 months maximum, there is no conviction in the 10 years for an offense punishable by a year or more, and restitution is paid (for a petition, the $132 fee too)',
      },
    ],
    by: ['review-53'],
    named: 'limit in months|beside a theft',
  },
  {
    name: 'limits-client',
    of: 'Z04',
    says: 'The client’s sheet names 40 and 80 months',
    file: 'content/plain.json',
    swap: [
      'A minimum sentence of 30 months or more, or a maximum of 60 or more, closes that path anyway.',
      'A minimum sentence of 40 months or more, or a maximum of 80 or more, closes that path anyway.',
    ],
    by: ['review-53'],
    named: 'beside a theft',
  },
  {
    name: 'waits-for-conviction',
    of: 'Z04',
    says: 'ARD, custody at an arrest and discipline for conduct apply “if there is a conviction”',
    file: 'src/app/model.js',
    swap: [' && !m.rule.unconvicted', ''],
    by: ['review-53'],
    named: 'never waits|program in place|discipline of a teacher',
  },
  {
    name: 'ruling-wins',
    of: 'D01',
    says: 'A saved ruling still brings life after the answer changed to No',
    file: 'src/engine/history.mjs',
    swap: ['(n > most && ', '(n > 9 && '],
    by: ['review-25'],
    named: '^D01',
  },
  {
    name: 'dui-mismatch',
    of: 'D09',
    says: 'A second-offense DUI keeps its figures although no earlier DUI counts',
    file: 'src/app/misfit.js',
    swap: ['const m = misfitOf(row, list, drives);', 'const m = null;'],
    by: ['review-26'],
    named: '^D09',
  },
  {
    name: 'one-increase',
    of: 'D03',
    says: 'Of two established increases only the first one counts',
    file: 'src/engine/scenarios.mjs',
    swap: ['const parts = [...by.values()]', 'const parts = [...by.values()].slice(0, 1)'],
    by: ['review-27'],
    named: 'both established|combined result',
  },
  {
    name: 'fixed-maximum',
    of: 'E03',
    says: '50 years is the longest term after two earlier violent crimes',
    file: 'src/engine/scenarios.mjs',
    swap: ["(/^\\d/.test(s || '') && !/ or more$/.test(s) ? s + ' or more' : s)", 's'],
    by: ['review-45', 'review-02'],
    named: '',
  },
  {
    name: 'murder-automatic',
    of: 'D13',
    says: 'Second-degree murder brings life without parole by itself',
    file: 'src/app/model.js',
    swap: [
      "export const courtSets = v => (v.row.ogs === 'H5' && LEE.is(v.info) ? LEE.who : '');",
      "export const courtSets = v => '';",
    ],
    by: ['review-28'],
    named: '^D13',
  },
  {
    name: 'gain-once',
    of: 'D19',
    says: 'The higher fine is the gain itself and not twice the gain',
    file: 'src/engine/fines.mjs',
    swap: ['2 * c', '1 * c'],
    each: true,
    by: ['review-27', 'review-13'],
    named: 'fine|gain',
  },
  {
    name: 'stolen-firearm',
    of: 'UX 1',
    says: 'A weapon adds points to the theft of a firearm',
    file: 'src/engine/findings.mjs',
    swap: ["if (kind === 'firearm') return { out: STOLEN.out, cite: STOLEN.cite };", ''],
    by: ['review-32'],
    named: '^a stolen firearm',
  },
  {
    name: 'subsection-picked',
    of: 'E-A',
    says: 'A search for “A.1” picks a subsection by itself',
    file: 'src/app/find.js',
    swap: ['  if (listed.length) {\n    const none', '  if (listed.length > 99) {\n    const none'],
    by: ['review-33'],
    named: 'not read for anyone|docket shorthand',
  },
  {
    name: 'february-30',
    of: 'E-C',
    says: 'February 30 is a day',
    file: 'src/engine/calendar.mjs',
    swap: ['!isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === t', '!isNaN(ms)'],
    by: ['review-34'],
    named: '',
  },
  {
    name: 'one-drive',
    of: 'D14',
    says: 'Two DUI counts merge although nobody said that they came from one drive',
    file: 'src/engine/same-event.mjs',
    swap: ["clash(k, l) ? 'apart' : 'open';", "clash(k, l) ? 'apart' : 'same';"],
    by: ['review-36'],
    named: '',
  },
  {
    name: 'act-58-date',
    of: 'U06',
    says: 'DUI following diversion begins one day late',
    file: 'src/engine/dui-priors.mjs',
    swap: ["ACT58 = '2025-12-22'", "ACT58 = '2025-12-23'"],
    by: ['review-07'],
    named: 'reaches offenses from December 22',
  },
  {
    name: 'notice-before-event',
    of: 'D17',
    says: 'A notice dated before the arrest closes the duty',
    file: 'src/engine/duties.mjs',
    swap: ['event && span(done)[1] < event[0]', 'false'],
    by: ['review-29'],
    named: '^D17',
  },
  {
    name: 'notice-to-anyone',
    of: 'A09',
    says: 'A notice that went to somebody else closes the duty',
    file: 'src/engine/duties.mjs',
    swap: ["said('got') === 'no' ? 'else'", "said('got') === 'never' ? 'else'"],
    by: ['review-52'],
    named: '',
  },
  {
    name: 'notice-96-hours',
    of: 'D16',
    says: 'The child-care notice is due after 96 hours',
    file: 'rules/duties.json',
    swap: ['   "hours": 72,', '   "hours": 96,'],
    each: true,
    by: ['review-29', 'review-03'],
    named: '^D16|72',
  },
  ...FORGOTTEN.map(([what, right, wrong]) => ({
    name: 'plea-' + what.split(' ')[0],
    of: 'E03',
    says: `A check at the plea stays when the answer about ${what} changes`,
    file: 'src/app/checks.js',
    swap: [right, wrong],
    by: ['review-31'],
    named: '^D07',
  })),
  {
    name: 'client-table-split',
    of: 'E03',
    says: 'The client’s table runs onto the next page without its headings',
    file: 'src/app/report.js',
    swap: [
      'front(form, !!whole);\n    snug = false;\n    if (!whole)',
      'front(form, true);\n    snug = false;\n    if (false)',
    ],
    by: ['review-44'],
    named: 'short table|find no room',
  },
  {
    name: 'charge-number',
    of: 'C05',
    says: 'After charge 1 leaves the offer, the page of charge 2 is headed “charge 1”',
    file: 'src/app/spoken.js',
    swap: ["n = 'charge ' + v.id,", "n = 'charge ' + (list.findIndex(x => x.uid === v.uid) + 1),"],
    screen: '^C05 one number for one charge',
  },
  {
    name: 'erased-unseen',
    of: 'E01',
    says: '“Your cases are erased” although the second look found some of them',
    file: 'src/app/screens/Kept.jsx',
    swap: ['clean = r && !r.left.length && !r.temporary && !r.here && r.told;', 'clean = !!r;'],
    screen: '^E01 (one saved|a store that)',
  },
];

/* ---- the copies ---- */
const root = process.cwd(),
  /* what a copy does without: the history, the phone projects and every build */
  LEFT = /^(\.git|node_modules|android|ios|dist(-\w+)?)$/,
  copies = [];
function copy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'colloquy-mistakes-'));
  copies.push(dir);
  fs.cpSync(root, dir, { recursive: true, filter: p => !LEFT.test(path.relative(root, p).split(path.sep)[0]) });
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  return dir;
}
const clean = () => copies.splice(0).forEach(d => fs.rmSync(d, { recursive: true, force: true }));
process.on('exit', clean);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

const run = (dir, cmd, l) =>
  new Promise(done => {
    const p = spawn(cmd, l, { cwd: dir, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } });
    let text = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', d => (text += d));
    p.on('close', code => done({ code, text }));
  });
/* → { passed, failed: [names], broken: a test that fell over instead of finding something wrong, or none ran }. Only a comparison that did not hold is a mistake that was noticed. */
async function look(dir, m) {
  if (m.screen) {
    const b = await run(dir, process.execPath, [path.join('node_modules', 'vite', 'bin', 'vite.js'), 'build']);
    if (b.code) return { passed: 0, failed: [], broken: 'the build failed: ' + b.text.slice(-300) };
    const { text } = await run(dir, process.execPath, ['tests/ui.mjs', 'chromium', m.screen]),
      failed = [...text.matchAll(/^FAIL {2}\S+ {2}(.*?) {2}tests\/.*$/gm)].map(x => x[1]);
    const passed = (text.match(/^ok /gm) || []).length;
    return {
      passed,
      failed,
      all: passed + failed.length,
      broken: passed + failed.length ? '' : 'no test ran: ' + text.slice(-300),
    };
  }
  const { text } = await run(dir, process.execPath, [
      '--test',
      '--test-reporter=tap',
      /* a file that closes its server in its last test would stand still when only some of its tests run */
      '--test-force-exit',
      ...(m.named ? ['--test-name-pattern=' + m.named] : []),
      ...m.by.map(f => `tests/${f}.test.mjs`),
    ]),
    parts = text.split(/^(?= *(?:not )?ok \d+ - )/m).slice(1),
    name = t => t.match(/^ *(?:not )?ok \d+ - (.*)/)[1],
    off = parts.filter(t => /^ *not ok/.test(t) && !/^ *not ok \d+ - .*\.test\.mjs$/m.test(t.split('\n')[0])),
    odd = off.filter(t => !/ERR_ASSERTION/.test(t));
  const passed = parts.filter(t => /^ *ok/.test(t)).length;
  return {
    passed,
    failed: off.filter(t => /ERR_ASSERTION/.test(t)).map(name),
    all: passed + off.length,
    broken: odd.length
      ? 'fell over: ' + name(odd[0]) + ' ' + odd[0].slice(0, 300)
      : passed + off.length
      ? ''
      : 'no test ran: ' + text.slice(-300),
  };
}
const count = (t, x) => t.split(x).length - 1;
function wrong(m, right) {
  if (m.rule) {
    const d = JSON.parse(right),
      r = d.rules.find(x => x.id === m.rule[0]);
    if (!r) throw new Error(`${m.name}: no rule ${m.rule[0]} in ${m.file}`);
    Object.assign(r, m.rule[1]);
    return JSON.stringify(d, null, 1);
  }
  const n = count(right, m.swap[0]);
  if (!n || (n > 1 && !m.each)) throw new Error(`${m.name}: the right text stands ${n} times in ${m.file}`);
  return right.split(m.swap[0]).join(m.swap[1]);
}
async function plant(dir, m) {
  const file = path.join(dir, m.file),
    right = fs.readFileSync(file, 'utf8'),
    start = Date.now();
  fs.writeFileSync(file, wrong(m, right));
  let bad, good;
  try {
    bad = await look(dir, m);
  } finally {
    fs.writeFileSync(file, right);
  }
  if (fs.readFileSync(file, 'utf8') !== fs.readFileSync(path.join(root, m.file), 'utf8'))
    throw new Error(m.name + ': the right text is not back');
  good = await look(dir, m);
  const ok = bad.failed.length > 0 && !good.failed.length && !good.broken && good.passed > 0;
  const said = ok
    ? `noticed by ${bad.failed.length} of ${bad.all} tests, and all ${good.passed} pass with the right text`
    : !bad.failed.length
    ? 'NOT NOTICED. ' + (bad.broken || `${bad.passed} tests passed`)
    : 'THE RIGHT TEXT FAILS. ' + (good.failed.join('; ') || good.broken);
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${m.of.padEnd(5)} ${m.name}: ${m.says}. ${said} (${Math.round(
      (Date.now() - start) / 1000,
    )} s)`,
  );
  if (ok) bad.failed.slice(0, 3).forEach(t => console.log('        ' + t));
  return { m, ok, bad, good };
}

const l = MISTAKES.filter(
    m => (screens || !m.screen) && (!args.length || args.some(a => m.name.includes(a) || m.of === a)),
  ),
  waiting = [...l],
  results = [];
if (!l.length) {
  console.log('No mistake has that name.');
  process.exit(1);
}
await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, l.length) }, async () => {
    const dir = copy();
    for (let m; (m = waiting.shift()); ) results.push(await plant(dir, m));
  }),
);
const missed = results.filter(r => !r.ok);
console.log(`${results.length - missed.length} of ${results.length} deliberate mistakes were noticed.`);
if (out)
  fs.writeFileSync(
    out,
    `| Finding | The wrong statement | Place | Tests that failed | With the right text |\n|---|---|---|---|---|\n${l
      .map(m => results.find(r => r.m === m))
      .map(
        ({ m, ok, bad, good }) =>
          `| ${m.of} | ${m.says} | \`${m.file}\` | ${
            ok ? `${bad.failed.length} of ${bad.all}: ${bad.failed[0].replace(/\|/g, '/')}` : 'none'
          } | ${good.failed.length ? 'fails' : `all ${good.passed} pass`} |`,
      )
      .join('\n')}\n`,
  );
process.exitCode = missed.length ? 1 : 0;

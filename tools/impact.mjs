/* What a change does: the rules, lines, cases, screens and reports that differ between two versions of the app.
 *   node tools/impact.mjs                      the working copy against the last commit
 *   node tools/impact.mjs <commit>             the working copy against that commit
 *   node tools/impact.mjs <commit> <commit>    one commit against another
 *   node tools/impact.mjs save <file.json>     keeps what the working copy says now
 *   node tools/impact.mjs <a.json> <b.json>    compares two kept results
 *   --all lists every line and every changed sentence. --json prints the comparison as data.
 * It works out every active line of the Commission’s lists at the lowest and the highest prior record score, reads a fixed set of fictional cases on every screen and in every report, and reads the pages that need no case.
 * It shows what differs. It does not say which version is right. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { apart } from './apart.mjs';
import { linkedTests, sourcePrints } from './prints.mjs';
import { entriesOf, PART_NAMES, rulePrint } from '../src/engine/versions.mjs';

const SCORES = ['0', '4'];
/* Fictional cases, each for a part of the app that the others do not reach. A number is a line of src/data/offenses.json. */
export const CASES = {
  'DUI, second offense': { charges: [2034] },
  'Retail theft': { charges: [595] },
  'Assault, DUI and theft, with an offer': { prs: '1', charges: [98, 2034, 595], offer: [2034, 430] },
  'Assault with a deadly weapon': { charges: [[98, { dw: 'used' }]], offer: [85] },
  'Assault, client with licenses and a commercial license': {
    charges: [98],
    profile: { noncitizen: true, gun: true, cdl: true, licensed: true, children: true, elder: true, family: true },
  },
  'Murder of the third degree': { prs: '4', charges: [28] },
  'Rape of a child': { charges: [254] },
  'Attempted burglary': { charges: [[394, { inchoate: true }]] },
  'Heroin with intent to deliver, in a school zone': { prs: '2', charges: [[1530, { school: true }], 1503] },
  'Firearm after a conviction': { prs: '3', charges: [1102] },
  'Death in a DUI crash': { charges: [1773, 2034, 1777] },
  'Maximum in days': { charges: [1783] },
  'Boating under the influence, with a child': { charges: [1807] },
  'Unlisted offense': { charges: [{ omni: 3 }] },
  /* now: a fixed hour, so that a notice with a deadline reads the same in every run. */
  'Indecent assault, paid work with children': {
    charges: [286],
    profile: { children: true, childRole: ['employee'] },
    events: [{ id: 'e1', kind: 'arrest', at: '2026-12-24T22:15' }],
    now: '2026-12-25T12:00',
  },
  'Assault and contempt, with an order, guns and a custody case': {
    charges: [98, { own: 'pfa-contempt' }],
    offer: [85],
    profile: { gun: true, order: true, family: true },
    risks: {
      paper: 'information',
      carry: 'yes',
      notice: '2027-03-01',
      orders: [
        {
          id: 'p1',
          kind: 'final',
          county: 'Northampton',
          entered: '2027-03-03T10:00',
          served: '2027-03-03T15:00',
          until: '2030-03-03',
          surrender: 'yes',
          hearing: 'yes',
          partner: 'yes',
          restrains: 'yes',
          threat: 'yes',
        },
      ],
      contempts: [
        {
          id: 'k1',
          how: 'private',
          economic: 'no',
          kind: 'final',
          order: 'Northampton',
          violation: 'Northampton',
          filed: '2027-03-03',
        },
      ],
      custody: { met: 'yes', change: '2027-03-03', set: 'no' },
    },
    now: '2027-03-03T16:00',
  },
  /* An offense from before the guidelines this app holds, a count whose license step lies on the Saturday on which Act 36 of 2026 starts, and a hearing under the new Rule 590. */
  'Days on both sides of a change in the law': {
    charges: [
      [98, { offenseDate: '2023-12-31' }],
      [2034, { offenseDate: '2025-12-21', restoration: '2027-11-20' }],
      [124, { offenseDate: '2026-12-21' }],
    ],
    dates: { offense: '', hearing: '2027-01-01', sentencing: '2027-02-01' },
    now: '2026-12-25T12:00',
  },
};

/* ---- one version ---- */
function caseFrom(M, c) {
  const count = (x, i, letter) => {
    const [spec, facts] = Array.isArray(x) ? x : [x, {}];
    return {
      uid: letter + (i + 1),
      spec: typeof spec === 'number' ? { offense: spec } : spec,
      facts: M.blankFactsOf(facts),
      own: null,
    };
  };
  return {
    ...c,
    label: 'DEMO ONLY',
    prs: c.prs || '0',
    profile: c.profile || {},
    charges: c.charges.map((x, i) => count(x, i, 'c')),
    offer: c.offer ? c.offer.map((x, i) => count(x, i, 'o')) : null,
  };
}
/* What a person can read about one line at one score, in short. */
function resultOf(M, v) {
  const e = v.row.entry,
    words = x => (x && typeof x === 'object' ? JSON.stringify(x) : String(x ?? ''));
  return {
    figures: {
      offense: v.title.filter(Boolean).join(' '),
      grade: e.cls,
      'gravity score': e.ogs,
      'prior offense group': e.pog,
      range: v.range ? v.range.words : 'none',
      aggravated: words(v.agg),
      mitigated: words(v.mit),
      maximum: v.max,
      'mandatory minimum': v.min.text,
      fine: v.fine,
      'other results': (v.info.branches || [])
        .map(b => `${b.id} ${b.life ? 'life' : JSON.stringify(b.floor)} ${b.ceiling || ''}`.trim())
        .join('; '),
      notes: [...v.alerts, ...M.notesFor(v)].map(n => n.text + ' ' + (n.cite || '')).join('\n'),
    },
    rules: Object.fromEntries(v.consequences.map(m => [m.rule.id, m.status])),
  };
}
/* reader: tools/words.mjs. lines: IDs, or none for every active line. cases: as in CASES. part: [n, of] takes only every so many lines. alone: also the pages that need no case. about: also the rules, files and approvals. */
export async function takeSnapshot(reader, { lines, cases = CASES, part, alone = true, about = true } = {}) {
  const { M, server } = reader,
    root = server.config.root,
    load = f => server.ssrLoadModule(f),
    has = f => fs.existsSync(path.join(root, f)),
    engine = await load('/src/engine/index.mjs'),
    /* A version from before there were permanent IDs goes by the index numbers, which the IDs were made from. */
    named = has('src/engine/registry.mjs') ? (await load('/src/engine/registry.mjs')).idOf : null,
    idOf = n => (named && named(n)) || 'L' + String(n).padStart(4, '0'),
    out = { lines: {}, cases: {} };
  let active = Object.values(engine.getIndex().list).filter(e => e && !e.removed && !e.inactive);
  if (lines) active = active.filter(e => lines.includes(idOf(e.id)));
  if (part) active = active.filter((_, i) => i % part[1] === part[0]);
  for (const e of active)
    out.lines[idOf(e.id)] = {
      cite: e.cite,
      at: Object.fromEntries(
        SCORES.map(own => [
          own,
          resultOf(M, M.charge({ uid: 't', spec: { offense: e.id }, facts: M.blankFactsOf(), own }, null)),
        ]),
      ),
    };
  const wordsOf = pages =>
    Object.fromEntries(Object.entries(pages).map(([k, s]) => [k, [...s.seen, ...s.said.map(t => 'Read out: ' + t)]]));
  for (const [name, c] of Object.entries(cases)) out.cases[name] = wordsOf(await reader.surfaces(caseFrom(M, c)));
  if (alone) out.alone = wordsOf(await reader.alone());
  out.unread = reader.unread();
  if (!about) return out;
  const { ruleFiles } = await load('/src/app/data.js'),
    { entryOf } = await load('/src/app/plain.js'),
    { default: plain } = await load('/content/plain.json'),
    notices = has('rules/duties.json') ? [(await load('/rules/duties.json')).default] : [],
    rules = [...ruleFiles, ...notices].flatMap(entriesOf),
    /* An older version has no clientOf. */
    clientOf = r => (r.subject ? entryOf(r) : plain.duties?.[r.id] || null),
    linked = linkedTests(
      root,
      rules.map(r => r.id),
    );
  out.rules = Object.fromEntries(
    rules.map(r => [
      r.id,
      {
        title: r.title,
        print: rulePrint({ rule: r, client: clientOf(r), tests: (linked[r.id] || []).map(t => t.print).sort() }),
        tests: [...new Set((linked[r.id] || []).map(t => t.file))],
      },
    ]),
  );
  out.files = sourcePrints(root);
  /* An approval ties to a print. None is recorded today. */
  out.approvals = has('src/app/versions.js')
    ? await load('/src/app/versions.js').then(V =>
        Object.fromEntries((V.approved() || []).map(id => [id, { ...V.approvalOf(id), now: V.printOf(id) }])),
      )
    : {};
  return out;
}

/* ---- two versions ---- */
const keys = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort();
/* The sentences that stand in only one of two lists, each as often as it does. */
function only(a, b) {
  const left = new Map();
  b.forEach(s => left.set(s, (left.get(s) || 0) + 1));
  return a.filter(s => (left.get(s) ? (left.set(s, left.get(s) - 1), false) : true));
}
export function compareSnapshots(a, b) {
  const rules = [],
    lines = [],
    cases = [];
  for (const id of keys(a.rules, b.rules)) {
    const x = (a.rules || {})[id],
      y = (b.rules || {})[id];
    if (!x || !y) rules.push({ id, title: (x || y).title, what: [x ? 'removed' : 'new'], tests: (x || y).tests });
    else {
      const what = Object.keys(PART_NAMES).filter(k => x.print[k] !== y.print[k]);
      if (what.length) rules.push({ id, title: y.title, what: what.map(k => PART_NAMES[k]), tests: y.tests });
    }
  }
  for (const id of keys(a.lines, b.lines)) {
    const x = a.lines[id],
      y = b.lines[id];
    if (!x || !y) {
      lines.push({ id, cite: (x || y).cite, what: [x ? 'removed' : 'new'], figures: [], rules: [] });
      continue;
    }
    const figures = [],
      reach = new Map();
    for (const prs of Object.keys(y.at)) {
      const p = x.at[prs],
        q = y.at[prs];
      for (const k of keys(p.figures, q.figures))
        if (p.figures[k] !== q.figures[k]) figures.push({ prs, name: k, before: p.figures[k], now: q.figures[k] });
      for (const k of keys(p.rules, q.rules))
        if (p.rules[k] !== q.rules[k] && !reach.has(k)) reach.set(k, { id: k, before: p.rules[k], now: q.rules[k] });
    }
    if (figures.length || reach.size || x.cite !== y.cite)
      lines.push({
        id,
        cite: y.cite,
        what: [
          ...(x.cite !== y.cite ? ['citation'] : []),
          ...new Set(figures.map(f => f.name)),
          ...(reach.size ? ['rules'] : []),
        ],
        figures,
        rules: [...reach.values()],
      });
  }
  const read = (p = {}, q = {}) =>
    keys(p, q).flatMap(page => {
      const x = p[page],
        y = q[page];
      if (!x || !y) return [{ page, what: x ? 'removed' : 'new', gone: [], added: [] }];
      return x.join('\n') === y.join('\n') ? [] : [{ page, what: 'changed', gone: only(x, y), added: only(y, x) }];
    });
  for (const name of keys(a.cases, b.cases))
    cases.push(...read(a.cases[name], b.cases[name]).map(p => ({ name, ...p })));
  /* A result kept by an earlier version of this tool has no such pages, so there is nothing to compare them with. */
  const alone = a.alone && b.alone ? read(a.alone, b.alone) : [];
  const pages = report =>
      [...new Set(cases.map(c => c.page))]
        .filter(p => /report(?:,|$)/.test(p) === report)
        .map(name => ({ name, cases: cases.filter(c => c.page === name).map(c => c.name) })),
    files = keys(a.files, b.files).filter(f => (a.files || {})[f] !== (b.files || {})[f]),
    approvals = Object.entries(b.approvals || {})
      .filter(([, x]) => x.state === 'stale')
      .map(([id, x]) => ({ id, by: x.by, date: x.date, changed: x.changed }));
  return {
    files,
    rules,
    lines,
    screens: [...pages(false), ...alone.map(p => ({ name: p.page, cases: [] }))],
    reports: pages(true),
    cases,
    alone,
    approvals,
    approved: Object.keys(b.approvals || {}).length,
    unread: [
      ...(b.unread || []),
      ...(files.includes('src/app/main.jsx') ? ['the frame around the screens, main.jsx'] : []),
    ],
    counts: { rules: Object.keys(b.rules || {}).length, lines: Object.keys(b.lines).length },
    same: !rules.length && !lines.length && !cases.length && !alone.length,
  };
}
export function tell(d, all = false) {
  const out = [],
    few = (l, n) => (all || l.length <= n ? l.join(', ') : `${l.slice(0, n).join(', ')} and ${l.length - n} more`),
    cut = s => (all || s.length <= 160 ? s : s.slice(0, 157) + '…').replace(/\n/g, ' / '),
    was = x => (x === undefined ? 'did not apply' : `“${x}”`);
  if (d.files.length) out.push(`Changed files: ${few(d.files, 12)}`);
  const limits = d.unread.length
    ? [`Parts of the screens that this comparison does not read: ${d.unread.join('; ')}`]
    : [];
  if (d.same) return [...out, 'No rule, line, screen or report differs.', ...limits];
  out.push(`Rules changed: ${d.rules.length} of ${d.counts.rules}`);
  for (const r of d.rules)
    out.push(
      `  ${r.id} (${r.title}): ${r.what.join(', ')}. ${
        r.tests.length ? 'Tests that name it: ' + r.tests.join(', ') : 'No test names it'
      }.`,
    );
  out.push(`Lines changed: ${d.lines.length} of ${d.counts.lines}`);
  /* The same change at both scores is told once. Of the notes, only the ones that differ. */
  const figuresOf = l => {
    const each = new Map();
    for (const f of l.figures) {
      const tale =
        f.name === 'notes'
          ? [
              ...only(f.before.split('\n'), f.now.split('\n')).map(s => `no longer says “${cut(s)}”`),
              ...only(f.now.split('\n'), f.before.split('\n')).map(s => `now says “${cut(s)}”`),
            ].filter(s => !s.endsWith('“”'))
          : [`${f.name}: “${cut(f.before)}” is now “${cut(f.now)}”`];
      if (!tale.length) tale.push('the same notes in another order');
      tale.forEach(s => each.set(s, [...(each.get(s) || []), f.prs]));
    }
    return [...each].map(([s, at]) => (at.length === SCORES.length ? s : `at a prior record score of ${at}, ${s}`));
  };
  /* The same change on many lines is told once. */
  const groups = new Map();
  for (const l of d.lines) {
    const tale = [
        ...figuresOf(l),
        ...l.rules.map(r => `rule ${r.id}: ${was(r.before)} is now ${was(r.now)}`),
        ...(l.figures.length || l.rules.length ? [] : [l.what.join(', ')]),
      ],
      key = tale.join('\n');
    if (!groups.has(key)) groups.set(key, { tale, lines: [] });
    groups.get(key).lines.push(`${l.id} ${l.cite}`);
  }
  const sorted = [...groups.values()].sort((a, b) => b.lines.length - a.lines.length);
  for (const g of all ? sorted : sorted.slice(0, 25))
    out.push(`  ${few(g.lines, 6)}`, ...(all ? g.tale : g.tale.slice(0, 6)).map(t => '    ' + t));
  if (!all && sorted.length > 25) out.push(`  and ${sorted.length - 25} more kinds of change. --all lists them.`);
  for (const [what, l] of [
    ['Screens', d.screens],
    ['Reports', d.reports],
  ])
    out.push(
      `${what} changed: ${l.length ? '' : 'none'}`.trim(),
      ...l.map(p => `  ${p.name}${p.cases.length ? ' in ' + few(p.cases, 4) : ''}`),
    );
  out.push(`Cases changed: ${[...new Set(d.cases.map(c => c.name))].join('; ') || 'none'}`);
  for (const c of [...d.cases, ...d.alone]) {
    out.push(`  ${c.name ? c.name + ', ' : ''}${c.page}${c.what === 'changed' ? '' : ': ' + c.what}`);
    const show = (l, sign) => (all ? l : l.slice(0, 3)).forEach(s => out.push(`    ${sign} ${cut(s)}`));
    show(c.gone, '-');
    show(c.added, '+');
    if (!c.gone.length && !c.added.length && c.what === 'changed') out.push('    the same words in another order');
  }
  out.push(
    !d.approved
      ? 'Approvals: none recorded, so none is lost.'
      : `Approvals that no longer fit: ${d.approvals.length} of ${d.approved}`,
    ...d.approvals.map(x => `  ${x.id}, ${x.by}, ${x.date}: ${x.changed.map(k => PART_NAMES[k]).join(', ')}`),
  );
  return [...out, ...limits];
}

/* ---- the command ---- */
/* The files of one commit in a folder of their own, beside the packages they need. It is removed at the end. */
function folderOf(ref, kept) {
  const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 28 }),
    sha = git('rev-parse', '--verify', ref + '^{commit}')
      .toString()
      .trim(),
    dir = path.resolve('qa/out/impact', `${sha.slice(0, 10)}-${process.pid}`),
    parts = git('ls-tree', '--name-only', sha)
      .toString()
      .split('\n')
      .filter(f => /^(?:src|rules|content|tests|tools|vite\.config\.js|package\.json)$/.test(f));
  kept.push(dir);
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-x', '-f', '-'], { cwd: dir, input: git('archive', '--format=tar', sha, ...parts) });
  return dir;
}
/* Every line and case of one version, on several threads. */
async function whole(root, threads) {
  const names = Object.keys(CASES),
    jobs = [
      ...Array.from({ length: threads }, (_, i) => ({ part: [i, threads], cases: [], alone: false, about: i === 0 })),
      { lines: [], cases: [], about: false },
      ...Array.from({ length: Math.min(3, threads) }, (_, i, n = Math.min(3, threads)) => ({
        lines: [],
        cases: names.filter((_, k) => k % n === i),
        alone: false,
        about: false,
      })),
    ],
    parts = await Promise.all(
      jobs.map(j =>
        apart(
          { root },
          async (reader, o) => {
            const T = await import('./impact.mjs');
            return T.takeSnapshot(reader, { ...o, cases: Object.fromEntries(o.cases.map(k => [k, T.CASES[k]])) });
          },
          j,
        ),
      ),
    );
  return {
    ...parts.find(p => p.alone),
    ...parts.find(p => p.rules),
    /* Each thread has read a part. What none of them has read is left. */
    unread: parts[0].unread.filter(x => parts.every(p => p.unread.includes(x))),
    lines: Object.assign({}, ...parts.map(p => p.lines)),
    cases: Object.assign({}, ...parts.map(p => p.cases)),
  };
}
async function main(args) {
  const flags = new Set(args.filter(a => a.startsWith('--'))),
    [one, two] = args.filter(a => !a.startsWith('--')),
    threads = Math.max(1, Math.min(6, Math.floor(os.availableParallelism() / 4))),
    file = f => /\.json$/.test(f || ''),
    kept = [],
    at = ref => folderOf(ref, kept);
  try {
    if (one === 'save') {
      if (!two) throw new Error('Name the file to write.');
      fs.writeFileSync(two, JSON.stringify(await whole(process.cwd(), threads)));
      return console.log(`Kept in ${two}.`);
    }
    const [a, b] = file(one)
      ? [one, two].map(f => JSON.parse(fs.readFileSync(f, 'utf8')))
      : await Promise.all([whole(at(one || 'HEAD'), threads), whole(two ? at(two) : process.cwd(), threads)]);
    const d = compareSnapshots(a, b);
    console.log(flags.has('--json') ? JSON.stringify(d, null, 1) : tell(d, flags.has('--all')).join('\n'));
  } finally {
    kept.forEach(dir => fs.rmSync(dir, { recursive: true, force: true }));
  }
}
if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then(
    () => process.exit(0),
    e => {
      console.error(e.message);
      process.exit(1);
    },
  );

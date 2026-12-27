/* Item 23 [M01, D17, D18] and the permanent line registry that item 8 needs.
   (a) the 190 cells of the matrix, (b) the omnibus scores as a fallback, (c) the printed score and group pairs, (d) the registry, (e) what a change does, (f) prints for approvals, (g) proof that each guard fails
   when it must and leaves the neighbor alone, (h) one result on every surface.
   The expected values stand in tests/fixtures or in this file. They were typed from the official pages, never copied from the app.
   A pair that matches shows that two figures were copied right. It does not check that the right offense was chosen, and nothing here approves a rule. */
import { test, assert, M, list, server, Engine, R, done } from './review/kit.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
test.after(done);
const flat = s =>
  String(s)
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, ''),
  notes = t => t.split('\n').filter(l => l.trim() && !l.startsWith('#')),
  data = () => JSON.parse(read('src/data/offenses.json')),
  registryFile = () => JSON.parse(read('src/data/registry.json')),
  charge = (spec, facts = {}, own = '0') => ({ uid: 't', spec, facts: M.blankFactsOf(facts), own }),
  view = (spec, facts, own) => M.charge(charge(typeof spec === 'number' ? { offense: spec } : spec, facts, own), null),
  one = (spec, more = {}) => ({
    label: 'DEMO ONLY',
    prs: '0',
    charges: [
      { uid: 'c1', spec: typeof spec === 'number' ? { offense: spec } : spec, facts: M.blankFactsOf(), own: null },
    ],
    ...more,
  });
let readerOf = null;
const words = async () => (readerOf ||= (await import('../tools/words.mjs')).reader(server));
const everywhere = async state => (await words()).surfaces(state);
const idOf = n => 'L' + String(n).padStart(4, '0');

/* ---- (a) the matrix of § 303a.14 ---- */
const PRINTED = notes(read('tests/fixtures/matrix-303a.14.txt')).map(l => {
  const [ogs, ...cells] = l.split('|').map(x => x.trim());
  return {
    ogs,
    cells: cells.map(c => {
      const [text, level] = c.split(' ~');
      return { text: text.replace(/ - (?=<?\d+ \(RC\))/, '-'), level };
    }),
  };
});
/* What a printed cell means, read by the rules of § 303a.5 and § 303a.14. */
function meaning(text) {
  const t = text.replace(/ \((\d+)-(\d+)\)$/, ''),
    h = text.match(/ \((\d+)-(\d+)\)$/),
    out = { hours: h ? [+h[1], +h[2]] : null };
  let m;
  if (/^LWOP/.test(t)) return { ...out, life: true, death: / or Death$/.test(t) };
  if (t === 'RS') return { ...out, sanctions: true, probation: 0 };
  if ((m = t.match(/^RS - (\d+) P$/))) return { ...out, sanctions: true, probation: +m[1] };
  if ((m = t.match(/^(\d+) P(?: \/ (\d+)(?:-(\d+))? RC)?$/)))
    return { ...out, probation: +m[1], restrictive: m[2] ? [+m[2], +(m[3] || m[2])] : null };
  if ((m = t.match(/^(\d+)-SL$/))) return { ...out, lo: +m[1], open: true };
  if ((m = t.match(/^(\d+)(?:-(<?)(\d+))?( \(RC\))?$/)))
    return { ...out, lo: +m[1], hi: +(m[3] || m[1]), less: m[2] === '<', rc: !!m[4] };
  throw new Error('No meaning for the cell ' + text);
}
test('(a) the fixture is the whole matrix: 38 scores by 5 prior record scores, with every kind of cell', () => {
  const all = PRINTED.flatMap(r => r.cells),
    n = re => all.filter(c => re.test(c.text)).length;
  assert.equal(PRINTED.length, 38);
  assert.ok(PRINTED.every(r => r.cells.length === 5));
  assert.equal(all.length, 190);
  assert.deepEqual(
    PRINTED.map(r => r.ogs),
    ['H6', 'H5', 'H4', 'H3', 'H2', 'H1', 'G2', 'G1', ...Array.from({ length: 30 }, (_, i) => String(30 - i))],
  );
  assert.equal(n(/-SL$/), 22, 'statutory limits');
  assert.equal(n(/-</), 6, 'open upper bounds');
  assert.equal(n(/\(\d+-\d+\)$/), 25, 'cells with hours');
  assert.equal(n(/^\d+-<?\d+ \(RC\)$/), 25, 'confinement cells that allow restrictive conditions');
  assert.equal(n(/^LWOP$/), 5);
  assert.equal(n(/^LWOP or Death$/), 5);
  all.forEach(c => meaning(c.text));
});
test('(a) each of the 190 cells in the app is the cell the Code prints, with its level', () => {
  const app = JSON.parse(read('src/data/matrix.json'));
  assert.deepEqual(
    app.rows.map(r => r.ogs),
    PRINTED.map(r => r.ogs),
  );
  PRINTED.forEach((r, i) =>
    r.cells.forEach((c, p) =>
      assert.deepEqual(
        { text: app.rows[i].cells[p].text, level: app.rows[i].cells[p].level },
        c,
        `score ${r.ogs}, prior record score ${p}`,
      ),
    ),
  );
});
test('(a) the app works with those figures: ranges, open upper bounds, hours, restrictive conditions, limits and murder', () => {
  for (const r of PRINTED)
    r.cells.forEach((c, p) => {
      const at = `score ${r.ogs}, prior record score ${p}, printed “${c.text}”`,
        want = meaning(c.text),
        v = view({ ogs: r.ogs }, {}, String(p)),
        s = v.info.range.sum,
        said = v.range ? flat(v.range.words) : '',
        numbers = said
          .replace(/\([^)]*\)/g, '')
          .match(/\d+/g)
          ?.map(Number);
      if (want.life) return assert.ok(s.life && !s.lo, at);
      if (want.lo !== undefined) {
        assert.equal(s.lo.m, want.lo, at);
        assert.equal(s.hi ? s.hi.m : null, want.open ? null : want.hi, at);
        assert.equal(!!s.less, !!want.less, at + ': open upper bound');
        assert.equal(!!s.openTop, !!want.open, at + ': up to the statutory limit');
        assert.deepEqual(numbers, want.open || want.lo === want.hi ? [want.lo] : [want.lo, want.hi], at + ': ' + said);
        assert.equal(/to (?:under|less than) \d/.test(said), !!want.less, at + ': ' + said);
        assert.equal(!!v.range.rc, !!want.rc, at + ': restrictive conditions');
      } else {
        assert.equal(s.probation, want.probation, at);
        assert.equal(!!s.sanctions, !!want.sanctions, at);
        if (want.restrictive)
          assert.deepEqual(
            v.info.range.rcWords.match(/\d+/g).map(Number),
            [...new Set(want.restrictive)],
            at + ': restrictive conditions',
          );
        else assert.ok(!v.info.range.rcWords, at);
      }
      const hours = M.hoursOf(Engine.cellAt(r.ogs, String(p)));
      assert.deepEqual(hours ? hours.match(/\d+/g).slice(0, 2).map(Number) : null, want.hours, at + ': hours');
    });
});
/* The same cell as a screen reader has to say it: whole words, and every figure with its unit. */
function inWords(text) {
  const c = meaning(text),
    months = n => `${n} month${n === 1 ? '' : 's'}`,
    from = (a, b) => (a === b ? months(a) : `${a} to ${months(b)}`);
  if (c.life) return 'Life without the possibility of parole' + (c.death ? ', or death' : '');
  if (c.sanctions)
    return c.probation
      ? `Restorative sanctions up to ${months(c.probation)} of probation`
      : 'Restorative sanctions, such as a fine, restitution or community service';
  if (c.probation)
    return `${months(c.probation)} of probation${
      c.restrictive ? `, with ${from(...c.restrictive)} of restrictive conditions` : ''
    }`;
  if (c.open) return months(c.lo) + ' up to the statutory limit';
  return (
    (c.less ? `${months(c.lo)} up to, but less than, ${months(c.hi)}` : from(c.lo, c.hi)) +
    (c.rc ? ', or probation with restrictive conditions' : '')
  );
}
test('(a) the matrix screen shows every cell as printed, says it in words and says what SL means', async () => {
  const s = (await words()).screen('Matrix', one(98), { tab: 'matrix' });
  PRINTED.forEach(r => {
    const row = s.seen.indexOf(
      r.ogs,
      s.seen.findIndex(l => /^OGS PRS 0/.test(l)),
    );
    r.cells.forEach((c, p) => {
      const at = `score ${r.ogs}, prior record score ${p}`,
        print = c.text.replace(/ \(\d+-\d+\)$/, '').replace(/(\d)-(?=[\d<]|SL)/g, '$1–');
      /* The one charge of this case stands in the cell of score 18 and prior record score 0. */
      assert.equal(
        s.seen[row + 1 + p].replace(/ 1$/, m => (r.ogs === '18' && p === 0 ? '' : m)),
        `${c.level} ${print}`,
        at,
      );
      /* Corrected by hand on December 27, 2026: the cell keeps what the Code prints. For second-degree murder, score H5, its spoken name also says that Commonwealth v. Lee ended the automatic term. */
      const lee =
        r.ogs === 'H5' ? ' as printed, not automatic for second-degree murder, individual review required' : '';
      assert.ok(
        s.said.some(l => l.startsWith(`OGS ${r.ogs}, PRS ${p}: ${inWords(c.text)}${lee}, level ${c.level}`)),
        at,
      );
    });
  });
  assert.match(
    s.seen.join(' '),
    /SL: statutory limit, the longest minimum sentence the law allows, which is half the maximum\./,
  );
});

/* ---- (b) the omnibus scores of § 303a.11 ---- */
const OMNI = {};
for (const l of notes(read('tests/fixtures/omnibus-303a.11.txt'))) {
  const h = l.match(/^\[(.+?)\]/);
  if (h) OMNI[(OMNI.now = h[1])] = [];
  else OMNI[OMNI.now].push(l.split('|').map(x => x.trim()));
}
/* The first cell of the matrix for each default score, from the fixture of the matrix. */
const firstCell = ogs => PRINTED.find(r => r.ogs === String(ogs)).cells[0].text;
test('(b) the general table has the nine classes with the printed scores and groups', () => {
  assert.deepEqual(
    Engine.Logic.OMNIBUS.map(o => [o.cls, String(o.ogs), o.pog]),
    OMNI.a,
  );
  /* The figures the request names: F1 over 20 years 22, other F1 14, F2 11, F3 or unclassified felony 9, M1 7, M2 4, M3 or unclassified misdemeanor 2. */
  assert.deepEqual(
    OMNI.a.map(r => +r[1]),
    [22, 14, 11, 9, 9, 7, 4, 2, 2],
  );
});
test('(b) each default gives its own range, and says on every surface that a listed score controls', async () => {
  for (const [n, [cls, ogs]] of OMNI.a.entries()) {
    const v = view({ omni: n });
    assert.equal(v.row.ogs, ogs, cls);
    assert.equal(v.row.cell.text.replace(/ - /g, '-'), firstCell(ogs).replace(/ - /g, '-'), cls);
  }
  const out = await everywhere(one({ omni: 3 }));
  for (const [name, s] of Object.entries(out))
    if (/^(Charge detail|Short|Full)/.test(name))
      assert.match(
        s.seen.join(' '),
        /only for an offense that the Commission does not list\. A listed score always controls\..{0,20}204 Pa\. Code §§ 303a\.3\(a\)\(4\), 303a\.11\(a\)/i,
        name,
      );
});
test('(b) a listed line overrides the default for its grade', () => {
  /* Aggravated assault, serious bodily injury, F-1: listed 18, default 14. Retail theft over $1,000, F-3: listed 7, default 9. Theft of more than $2,000 and up to $25,000, F-3: listed 8, default 9. */
  for (const [id, cite, grade, listed, usual] of [
    [98, '18 Pa.C.S. § 2702(a)(1)', 'F-1', '18', '14'],
    [595, '18 Pa.C.S. § 3929(a)(1)', 'F-3', '7', '9'],
    [430, '18 Pa.C.S. § 3921(a)', 'F-3', '8', '9'],
  ]) {
    const v = view(id);
    assert.equal(v.row.entry.cite, cite);
    assert.equal(v.row.grade, grade);
    assert.equal(OMNI.a.find(r => r[0] === grade)[1], usual);
    assert.equal(v.row.ogs, listed, cite + ' keeps its listed score');
    assert.ok(!M.notesFor(v).some(n => /does not list|omnibus/.test(n.text)), cite + ' says nothing of a default');
  }
});
test('(b) the screen for an unlisted offense says when to use it and what the default group leaves open', async () => {
  const s = (await words()).screen('Charges', null, { held: { picker: 'omni' } }).seen.join(' ');
  assert.match(s, /Choose the grade\./);
  assert.match(
    s,
    /Use this score only for an offense that the Commission does not list\. A listed score always controls\./,
  );
  assert.match(s, /204 Pa\. Code §§ 303a\.3\(a\)\(4\), 303a\.11\(a\)/);
  /* § 303a.4(a)(3)(iii)(B): an unlisted F-3 or M-1 in chapters 25 to 32, in the firearms act or listed in § 9799.14 is a serious crime, so group 3 */
  assert.match(
    s,
    /group 3 if it is in chapters 25 to 32 of Title 18 or in the Uniform Firearms Act, or is listed in 42 Pa\.C\.S\. § 9799\.14/,
  );
  /* § 303a.3(a)(4)(ii), (iii): a new subsection and a changed grade have rules of their own */
  assert.match(s, /new subsection.*§ 303a\.3\(a\)\(4\)\(ii\)/);
});
test('(b) the matrix screen prints the defaults, and the DUI and boating tables, as the Code does', async () => {
  const s = (await words()).screen('Matrix', one(98), { tab: 'matrix' }).seen;
  const has = (...parts) =>
    assert.ok(
      s.some(l => parts.every(p => new RegExp('(?<![\\w-])' + p.replace(/[()+.]/g, '\\$&') + '(?![\\w-])').test(l))),
      'no line on the matrix screen says ' + parts.join(' … '),
    );
  has('F-1, maximum over 20 years', '22', 'group 3 or 4');
  has('F-1', '14', 'group 3');
  has('F-2', '11', 'group 3');
  has('F-3 or unclassified felony', '9', 'group 2');
  has('M-1', '7', 'group 1');
  has('M-2', '4', 'group 1');
  has('M-3 or unclassified misdemeanor', '2', 'group 1');
  assert.match(s.join(' '), /A listed score always controls/);
  const T = OMNI.b;
  assert.deepEqual(OMNI.c, T, 'the two tables have the same five steps');
  has('1 year or more', '13', 'up to 15');
  has('90 days to under 1 year', '9');
  has('30 days to under 90 days', '8');
  has('Under 30 days', '7');
  has('6 months of probation', '4');
  const all = s.join(' ');
  for (const [cls, ogs] of OMNI['c class'])
    assert.match(all, new RegExp(`${cls === 'M' ? 'ungraded misdemeanor' : cls} ${ogs}\\b`), cls);
});
test('(b) the DUI and boating tables give the score that the Commission lists, on 487 of 488 lines, and the one that differs is flagged', async () => {
  const { influence } = await server.ssrLoadModule('/src/engine/omnibus.mjs');
  /* The table itself, from the fixture. */
  for (const [kind, t] of [
    ['30', 'b'],
    ['75', 'c'],
  ]) {
    const [year, days90, days30, under, probation] = OMNI[t].map(r => +r[1]);
    assert.equal(influence(kind, { y: 1 }), year);
    assert.equal(influence(kind, { y: 1 }, '', 1), 14, 'a later offense adds one');
    assert.equal(influence(kind, { y: 1 }, '', 2), 15);
    assert.equal(influence(kind, { y: 1 }, '', 5), 15, 'never above 15');
    assert.equal(influence(kind, { d: 90 }), days90);
    assert.equal(influence(kind, { d: 89 }), days30, '89 days is still under 90');
    assert.equal(influence(kind, { d: 30 }), days30);
    assert.equal(influence(kind, { d: 29 }), under, '29 days is under 30');
    assert.equal(influence(kind, { h: 48 }), under);
    assert.equal(influence(kind, { m: 6, probation: true }), probation);
    for (const [cls, ogs] of OMNI[t + ' class']) {
      assert.equal(
        influence(kind, { m: 6, probation: true }, cls),
        Math.max(probation, +ogs),
        `${kind} ${cls} probation`,
      );
      assert.equal(
        influence(kind, { y: 1 }, cls),
        Math.max(year, +ogs),
        'the lower class score never pulls a score down',
      );
    }
  }
  /* Each listed line against its table, by the minimum the statute sets for it. The highest tier reaches a year at the third offense, 75 Pa.C.S. § 3804(c)(3), and has lines of its own for the fourth and the fifth.
     The tier below reaches a year at the fourth, § 3804(b)(4), in one line that is printed “4th/subsq”. */
  const lines = list.filter(e => /^(?:30 Pa\.C\.S\. § 5502|75 Pa\.C\.S\. § 3802)\(/.test(e.cite) && e.src !== 'unpub'),
    off = lines.filter(e => {
      const f = view(e.id).info.minimum.fixed,
        nth = +(e.desc.match(/\((\d)(?:st|nd|rd|th)[^)]*off/) || [])[1] || 1,
        first = /\(4th\/subsq/.test(e.desc) ? 4 : 3,
        later = f.term.y >= 1 ? Math.max(0, nth - first) : 0;
      return influence(e.cite.slice(0, 2), { ...f.term, probation: f.kind === 'probation' }, e.cls, later) !== +e.ogs;
    });
  assert.deepEqual([lines.length, lines.filter(e => e.src === '303a.10').length], [488, 481]);
  assert.deepEqual(
    off.map(e => e.id),
    [1794],
  );
  const v = view(1794);
  assert.equal(v.row.ogs, '4', 'the printed score stays');
  assert.match(
    M.notesFor(v)
      .map(n => n.text + ' ' + n.cite)
      .join(' '),
    /The Commission lists this line at offense gravity score 4\. Its table for boating under the influence gives 7 for a minimum under 30 days\. The listed score controls\./,
  );
});
test('(b) a printed score or group that departs from the Commission’s own rule keeps the printed figure and says so', () => {
  /* Read by hand: § 2703.1 is in chapter 27, so an F-3 is a serious crime, group 3. § 3929.1(a), M-1, 30 § 5507(a), F-3, and 75 § 3723(a), F-3, are in none of the serious-crime lists: groups 1, 2 and 2.
     75 § 3723(a), M-1, prints 8 where § 303a.11(a) gives 7. */
  for (const [id, cite, printed, rule] of [
    [119, '18 Pa.C.S. § 2703.1', '2', '3'],
    [2406, '18 Pa.C.S. § 3929.1(a)', '2', '1'],
    [2650, '30 Pa.C.S. § 5507(a)', '3', '2'],
    [2672, '75 Pa.C.S. § 3723(a)', '3', '2'],
  ]) {
    const v = view(id),
      said = M.notesFor(v)
        .map(n => n.text)
        .join(' ');
    assert.equal(v.row.entry.cite, cite);
    assert.equal(v.row.entry.pog, 'POG' + printed);
    assert.ok(
      said.includes(
        `The Commission prints prior offense group ${printed} for this line. The general rule in § 303a.4(a)(3) gives group ${rule}. Check this before scoring it as a prior.`,
      ),
      cite + ': ' + said,
    );
  }
  const v = view(2670);
  assert.equal(v.row.ogs, '8');
  assert.match(
    M.notesFor(v)
      .map(n => n.text)
      .join(' '),
    /The Commission’s reference list prints offense gravity score 8 for this line\. The table for an unlisted first-degree misdemeanor gives 7\. The app uses the printed score\./,
  );
  /* Every other line of the reference list follows the general table, so no other one carries the note. */
  const T = Object.fromEntries(OMNI.a.map(r => [r[0], r[1]]));
  T.M = T['Misdemeanor Not Classified'];
  const flagged = list.filter(e => e.src === 'unpub' && e.ogs !== T[e.cls]).map(e => e.id);
  assert.deepEqual(flagged, [2670]);
  /* The general rule on groups, § 303a.4(a)(3), worked out again for every line with a printed group. Which crimes § 9714(g) and § 9799.14 list is the app's own answer, so this is a cross-check.
     Left out: §§ 2704, 2717 and 3311, whose lines have no class of their own, and § 2505(a), where the conviction is for homicide itself. */
  const departs = [],
    noted = [];
  for (const e of list) {
    const v = view(e.id),
      printed = +(e.pog.match(/^POG(\d)$/) || [])[1],
      c = e.cls.replace(/\^\d$/, ''),
      s = +(e.cite.match(/^18 Pa\.C\.S\. § (\d{3,4})/) || [])[1] || 0,
      serious = (s >= 2500 && s < 3300) || (s >= 6101 && s <= 6128) || Engine.tier(v.row).answer === 'yes',
      rule = v.info.cov ? 4 : /^F-[12]$/.test(c) || (/^(?:F-3|M-1)$/.test(c) && serious) ? 3 : /^F/.test(c) ? 2 : 1;
    if (printed && /^[FM](?:-\d)?$/.test(c) && !/^18 Pa\.C\.S\. § 2505\(a\)/.test(e.cite) && rule !== printed)
      departs.push(e.id);
    if (M.notesFor(v).some(n => /general rule in § 303a\.4\(a\)\(3\) gives group|gives 7\b/.test(n.text)))
      noted.push(e.id);
  }
  assert.deepEqual(departs, [119, 2406, 2650, 2672]);
  assert.deepEqual(noted, [119, 1794, 2406, 2650, 2670, 2672]);
});

/* ---- (c) the printed pairs ---- */
const PAIRS = notes(read('tests/fixtures/score-pairs.csv'))
  .slice(1)
  .map(l => {
    const [src, page, id, cite, ogs, pog, note] = l
      .match(/("[^"]*"|[^,]*)(?:,|$)/g)
      .map(x => x.replace(/,$/, '').replace(/^"|"$/g, ''));
    return { src, page: +page, id, cite, ogs, pog, gone: note === 'taken out' };
  });
test('(c) the 2,744 active pairs of score and group are the ones the Commission prints (this does not check the choice of offense)', () => {
  const active = PAIRS.filter(p => !p.gone),
    from = s => active.filter(p => p.src === s).length,
    by = new Map(M.getIndex().list.map(e => ['L' + String(e.id).padStart(4, '0'), e]));
  assert.equal(active.length, 2744);
  assert.deepEqual([from('303a.9'), from('303a.10'), from('unpub'), from('new')], [1772, 481, 421, 70]);
  for (const p of PAIRS) {
    const e = by.get(p.id);
    assert.equal(e.cite, p.cite, p.id);
    assert.equal(e.src, p.src, p.id);
    assert.equal(e.ogs, p.ogs, `${p.id} ${p.cite}: score`);
    assert.equal(e.pog.replace(']', ''), 'POG' + p.pog, `${p.id} ${p.cite}: group`);
    assert.equal(!!e.removed, p.gone, p.id);
  }
  /* Two of them are relative: two points above the underlying offense. The other 2,742 have a score of their own, and the app starts from it. */
  const relative = active.filter(p => !/^(\d+|[HG]\d)$/.test(p.ogs));
  assert.deepEqual(
    relative.map(p => [p.id, p.cite, p.ogs, p.pog]),
    [
      ['L0161', '18 Pa.C.S. § 2717', '(+2)', '4'],
      ['L0390', '18 Pa.C.S. § 3311', '(+2)', '4'],
    ],
  );
  const fixed = active.filter(p => !relative.includes(p));
  assert.equal(fixed.length, 2742);
  for (const p of fixed)
    assert.equal(
      Engine.makeRow({ offense: by.get(p.id).id, prs: '0' }).ogs,
      p.ogs,
      p.id + ': the score the app starts from',
    );
});
test('(c) the 17 other active lines print no fixed pair, and each is what the official page says', () => {
  const none = new Set(PAIRS.map(p => p.id)),
    rest = list.filter(e => !none.has('L' + String(e.id).padStart(4, '0')));
  /* The page breaks some words over two lines: “which- ever”, “under-lying”, “under lying”. */
  const joined = s => flat(s).replace(/(under|which)[- ]+(?=lying|ever)/g, '$1'),
    same = 'Same as underlying offense';
  const WANT = [
    [0, '18 Pa.C.S. § 901', '18 Pa.C.S. § 905', 'F-1 (-1)', ''],
    [1, '18 Pa.C.S. § 902', '18 Pa.C.S. § 905', 'F-1 (-1)', ''],
    [2, '18 Pa.C.S. § 903', '18 Pa.C.S. § 905', 'F-1 (-1)', ''],
    [140, '18 Pa.C.S. § 2710', '18 Pa.C.S. § 2710(b)', '(+2)', ''],
    [
      243,
      '18 Pa.C.S. § 3016',
      'Same as corresponding offense under 18 Pa.C.S. Chapter 30',
      'See § 303a.3 (a)(3)(ii)',
      '',
    ],
    /* § 6318: the underlying offense is an F-3 or greater. The score is the underlying one or the figure here, whichever is greater. */
    [1223, '18 Pa.C.S. § 6318(a)(1)', same, 10],
    [1225, '18 Pa.C.S. § 6318(a)(2)', same, 9],
    [1227, '18 Pa.C.S. § 6318(a)(3)', same, 9],
    [1229, '18 Pa.C.S. § 6318(a)(4)', same, 9],
    [1231, '18 Pa.C.S. § 6318(a)(5)', same, 9],
    [1233, '18 Pa.C.S. § 6318(a)(6)', same, 9],
    [2706, '18 Pa.C.S. § 6318(a)(1.1)', same, 9],
    [2708, '18 Pa.C.S. § 6318(a)(1.2)', same, 10],
    [2710, '18 Pa.C.S. § 6318(a)(1.3)', same, 9],
    [2712, '18 Pa.C.S. § 6318(a)(1.4)', same, 9],
    [2714, '18 Pa.C.S. § 6318(a)(4.1)', same, 9],
    [2716, '18 Pa.C.S. § 6318(a)(4.2)', same, 9],
  ];
  assert.deepEqual(
    rest.map(e => e.id),
    WANT.map(w => w[0]),
  );
  WANT.forEach(([id, cite, cls, score, pog], i) => {
    const e = rest[i],
      at = id + ' ' + cite;
    assert.equal(e.cite, cite, at);
    if (typeof score === 'string') {
      assert.equal(e.cls, cls, at);
      assert.equal(flat(e.ogs), score, at);
      assert.equal(e.pog, pog, at);
    } else {
      assert.equal(joined(e.cls), cls, at);
      assert.equal(joined(e.pog), same, at);
      assert.equal(joined(e.ogs), `Same as underlying offense, or OGS ${score}, whichever is greater`, at);
      assert.match(e.desc, /underlying offense.*F-3/, at);
    }
    /* None of them may show a range before the underlying offense is known. */
    const v = view(id);
    assert.ok(!v.range || v.row.needsUnderlying === null, at);
    assert.ok(!v.range, at + ' shows a range without its underlying offense');
  });
});

test('(c) a line without a score of its own gives the score of § 303a.3(a)(3) once the underlying one is known', () => {
  /* §§ 2710, 2717 and 3311: two points more, up to 30. § 3016: the same score. § 6318 with an underlying F-3 or higher: the same score or 10 for (a)(1) and (a)(1.2), 9 for the others, whichever is greater. */
  for (const [id, underlying, want] of [
    [140, '5', '7'],
    [161, '10', '12'],
    [161, '28', '30'],
    [161, '29', '30'],
    [390, '30', '30'],
    [243, '11', '11'],
    [1223, '8', '10'],
    [1223, '10', '10'],
    [1223, '12', '12'],
    [1227, '8', '9'],
    [1227, '10', '10'],
    [2708, '9', '10'],
    [2716, '7', '9'],
  ]) {
    const v = view(id, { underlying });
    assert.equal(v.row.ogs, want, `L${id} over ${underlying}`);
    assert.ok(v.range, 'and then it has a range');
  }
  /* L0000 to L0002 print “F-1 (-1)”. § 303a.3(a)(3)(i): an attempt, solicitation or conspiracy to commit an F-1 takes one point less (A). Any other grade (B) and any drug offense (C) keeps its score. The lines for inchoate murder have a score of their own. */
  const printed = id => PAIRS.find(p => p.id === 'L' + String(id).padStart(4, '0')).ogs;
  for (const [id, less] of [
    [98, 1], // § 2702(a)(1), F-1, 18
    [412, 1], // § 3701(a)(1)(i), F-1, 20
    [397, 0], // § 3502(a)(4), F-2, 8
    [430, 0], // § 3921(a), F-3, 8
    [1527, 0], // 35 P.S. § 780-113(a)(30), 16
    [20, 0], // inchoate murder with serious bodily injury, 26
    [21, 0], // without it, 24
  ])
    assert.equal(view(id, { inchoate: true }).row.ogs, String(printed(id) - less), 'an attempt on L' + id);
});
test('(c) where the Code and the Commission’s errata print different figures, both stay on the page with their sources', () => {
  /* Counted again from the two official pages: 58 lines. 40 differ in score, 2 of them in § 303a.9 and 38 in § 303a.10. 22 differ in grade and group, and 4 of those in score as well. Which score a court must use is open. */
  const prints = JSON.parse(read('src/data/code-prints.json')),
    all = Object.entries(prints).map(([n, [src, cls, ogs, pog]]) => ({
      e: list.find(x => x.id === +n),
      src,
      cls,
      ogs,
      pog,
    })),
    score = all.filter(x => x.ogs !== x.e.ogs),
    grade = all.filter(x => x.cls !== x.e.cls);
  assert.equal(all.length, 58);
  assert.deepEqual(
    [score.length, score.filter(x => x.src === '303a.9').length, score.filter(x => x.src === '303a.10').length],
    [40, 2, 38],
  );
  assert.deepEqual([grade.length, grade.filter(x => score.includes(x)).length], [22, 4]);
  for (const x of all) {
    const said = M.notesFor(view(x.e.id))
      .map(n => n.text + ' ' + n.cite)
      .join(' ');
    assert.match(said, new RegExp('§ ' + x.src.replace('.', '\\.')), idOf(x.e.id) + ' names the section');
    if (score.includes(x))
      assert.match(said, new RegExp(`\\b${x.ogs}\\b`), idOf(x.e.id) + ' says what the Code prints');
    if (grade.includes(x)) {
      /* 75 Pa.C.S. § 3803 decides the grade: a felony of the third degree, up to seven years under 18 Pa.C.S. § 1103(3). */
      assert.deepEqual([x.cls, x.e.cls, x.pog, x.e.pog], ['M-1', 'F-3', '1', 'POG2'], idOf(x.e.id));
      assert.equal(view(x.e.id).max, '7 years', idOf(x.e.id));
      assert.match(said, /M-1|first-degree misdemeanor/i, idOf(x.e.id));
    }
  }
});

/* ---- (d) the permanent registry of lines ---- */
const registry = () => server.ssrLoadModule('/src/engine/registry.mjs');
const FIELDS = data().fields,
  F = Object.fromEntries(FIELDS.map((k, i) => [k, i]));
/* A copy of the Commission's list with some lines changed, in memory. A line keeps its words when others move, and its number follows its place, as in a new edition of the list. */
function edition(change) {
  const d = data(),
    rows = change(d.rows) || d.rows,
    place = new Map(rows.map((r, i) => [r[0], i]));
  rows.forEach(r => (r[F.variantOf] = r[F.variantOf] === null ? null : place.get(r[F.variantOf])));
  rows.forEach((r, i) => (r[0] = i));
  return { ...d, rows };
}
const put = (row, o) => Object.entries(o).forEach(([k, v]) => (row[F[k]] = v));
const line = (n, o) => {
  const r = data().rows[595];
  r[0] = 'new ' + n;
  put(r, o);
  return r;
};
/* Two copies of the registry and the list, and what a case saved before the change finds after it. */
async function after(change, at = 595) {
  const { openRegistry } = await registry(),
    saved = JSON.parse(JSON.stringify(openRegistry(registryFile(), data()).recordOf(at))),
    now = openRegistry(registryFile(), edition(change));
  return { saved, now, hit: now.findLine(saved) };
}
test('(d) each reviewed line has one permanent ID, its index number as L0000 to L2762, with its own words, grade, score, group and dates', () => {
  const raw = read('src/data/registry.json'),
    r = JSON.parse(raw),
    d = data(),
    col = Object.fromEntries(r.fields.map((k, i) => [k, i]));
  assert.equal(r.rows.length, 2763);
  assert.deepEqual(
    r.rows.map(x => x[0]),
    d.rows.map((_, i) => idOf(i)),
  );
  assert.equal(r.next, 2763, 'the next new line gets L2763');
  for (const [i, x] of r.rows.entries())
    for (const k of ['src', 'cite', 'desc', 'cls', 'ogs', 'pog', 'me', 'eff'])
      assert.equal(
        x[col[k]],
        /* 188 lines print no grade. Each is a variant of the line above it and has that line's grade. */
        d.rows[i][F[k]] ||
          (k === 'cls' && d.rows[i][F.variantOf] !== null ? d.rows[d.rows[i][F.variantOf]][F.cls] : ''),
        x[0] + ' ' + k,
      );
  /* The printed pairs name their lines by the same IDs, typed from the official pages. */
  for (const p of PAIRS) assert.equal(r.rows[+p.id.slice(1)][col.cite], p.cite, p.id);
});
test('(d) a case stores the ID with the words, grade, score and group of its line, and finds the line again', async () => {
  const { idOf: id, recordOf, findLine } = await registry(),
    saved = JSON.parse(JSON.stringify(recordOf(595)));
  assert.equal(id(202), 'L0202');
  assert.equal(id(595), 'L0595');
  assert.deepEqual(
    [saved.id, saved.cite, saved.cls, saved.ogs, saved.pog],
    ['L0595', '18 Pa.C.S. § 3929(a)(1)', 'F-3', '7', 'POG2'],
  );
  const hit = findLine(saved);
  assert.deepEqual([hit.status, hit.id, hit.entry, hit.changes], ['same', 'L0595', 595, []]);
  for (const e of list) {
    const h = findLine(recordOf(e.id));
    assert.deepEqual([h.status, h.entry, h.id], ['same', e.id, idOf(e.id)]);
  }
});
test('(d) a case saved before there were IDs, by its words alone, finds the same line, the second of two equal lines included', async () => {
  const { findLine } = await registry();
  assert.match(M.lineName(2310), /~2$/, 'two lists print this line with the same words, grade and score');
  for (const e of list) {
    const h = findLine(M.lineName(e.id));
    assert.deepEqual([h.status, h.entry, h.id], ['same', e.id, idOf(e.id)], M.lineName(e.id));
  }
  /* Three lines have one description and three grades. Without a grade that fits, nothing is chosen. */
  const three = findLine('18 Pa.C.S. § 2718(a)(1)||No such line|F-3|9');
  assert.equal(three.entry, null);
  assert.equal(three.status, 'gone');
});
test('(d) a wording-only rename keeps the ID and is reported with both wordings', async () => {
  const { saved, hit, now } = await after(rows =>
    put(rows[595], { desc: 'Retail theft-take merchandise (over $1,000, or firearm/motor vehicle)' }),
  );
  assert.equal(hit.status, 'reworded');
  assert.deepEqual([hit.id, hit.entry], ['L0595', 595]);
  assert.deepEqual(
    hit.changes.map(c => [c.field, c.before, c.now]),
    [['desc', saved.desc, 'Retail theft-take merchandise (over $1,000, or firearm/motor vehicle)']],
  );
  assert.equal(hit.before.ogs, '7');
  assert.equal(hit.now.ogs, '7');
  assert.equal(now.findLine(now.recordOf(594)).status, 'same', 'the line before it is not touched');
  /* A renamed statute: same words, grade and score under a new number. */
  const moved = await after(rows => put(rows[595], { cite: '18 Pa.C.S. § 3929.9(a)' }));
  assert.deepEqual([moved.hit.status, moved.hit.id, moved.hit.entry], ['reworded', 'L0595', 595]);
  assert.deepEqual(
    moved.hit.changes.map(c => c.field),
    ['cite'],
  );
});
test('(d) a change of grade, score, group or date is reported as a difference, with the old and the new figure', async () => {
  for (const [field, value, before] of [
    ['cls', 'F-2', 'F-3'],
    ['ogs', '8', '7'],
    ['pog', 'POG3', 'POG2'],
    ['eff', '1/1/2027', ''],
  ]) {
    const { hit } = await after(rows => put(rows[595], { [field]: value }));
    assert.equal(hit.status, 'rescored', field);
    assert.deepEqual([hit.id, hit.entry], ['L0595', 595], field);
    assert.deepEqual(
      hit.changes.map(c => [c.field, c.before, c.now]),
      [[field, before, value]],
    );
    assert.ok(hit.changes[0].label, 'each change has a name in words');
  }
  /* The same for a case that kept only the words. The old behavior took the new score without a word. */
  const { openRegistry } = await registry(),
    old = M.lineName(595),
    hit = openRegistry(
      registryFile(),
      edition(rows => put(rows[595], { ogs: '8' })),
    ).findLine(old);
  assert.deepEqual([hit.status, hit.id, hit.before.ogs, hit.now.ogs], ['rescored', 'L0595', '7', '8']);
});
test('(d) an ambiguous duplicate is reported and nothing is chosen', async () => {
  /* The line is replaced by two that each could be it. */
  const { hit } = await after(rows => {
    rows.splice(
      595,
      1,
      line(1, { desc: 'Retail theft-take merchandise (>$1,000)' }),
      line(2, { desc: 'Retail theft-take merchandise (firearm/motor vehicle)' }),
    );
  });
  assert.equal(hit.status, 'ambiguous');
  assert.equal(hit.entry, null);
  assert.deepEqual(hit.choices.map(c => c.entry).sort(), [595, 596]);
  /* An ID that comes with the words of another line is not followed. */
  const { recordOf, findLine } = await registry(),
    odd = { ...recordOf(98), id: 'L0595' },
    wrong = findLine(odd);
  assert.equal(wrong.status, 'ambiguous');
  assert.equal(wrong.entry, null);
  assert.deepEqual(wrong.choices.map(c => c.id).sort(), ['L0098', 'L0595']);
});
test('(d) a removed line is reported, with its old words and what stands under the same section now', async () => {
  const { saved, hit } = await after(rows => void rows.splice(595, 1));
  assert.deepEqual([hit.status, hit.id, hit.entry, hit.now], ['gone', 'L0595', null, null]);
  assert.equal(hit.before.desc, saved.desc);
  assert.equal(hit.before.ogs, '7');
  assert.ok(hit.choices.length && hit.choices.every(c => /^18 Pa\.C\.S\. § 3929\(a\)\(1\)$/.test(c.cite)));
  /* Two lines that the Commission took out by erratum stay in the registry and open as gone. */
  const { recordOf, findLine } = await registry(),
    out = findLine({ ...recordOf(1733) });
  assert.deepEqual([out.status, out.id, out.entry], ['gone', 'L1733', null]);
});
test('(d) lines that move keep their IDs, and a new line has none until it is entered', async () => {
  const { openRegistry } = await registry(),
    now = openRegistry(
      registryFile(),
      edition(rows => void rows.unshift(line(1, { cite: '18 Pa.C.S. § 100', desc: 'A new offense' }))),
    );
  assert.equal(now.idOf(0), null);
  assert.equal(now.idOf(596), 'L0595');
  assert.deepEqual(
    list.map(e => now.idOf(e.id + 1)),
    list.map(e => idOf(e.id)),
  );
});
/* The tool on copies in a folder of its own. */
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'colloquy-23-'));
test.after(() => fs.rmSync(temp, { recursive: true, force: true }));
const write = (name, v) => {
  const f = path.join(temp, name);
  fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v));
  return f;
};
const tool = (...args) => {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 120000 });
  return { code: r.status, out: flat(r.stdout + r.stderr) };
};
test('(d) the registry tool passes on the lines as they are, and changes nothing', () => {
  const before = read('src/data/registry.json'),
    r = tool('tools/registry.mjs', 'check');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /2,763 lines/);
  assert.equal(read('src/data/registry.json'), before);
});
test('(d) the tool enters new lines with new IDs. It never uses an ID twice, never renumbers one, and stops at a line that could be an old one', () => {
  const reg = write('registry.json', read('src/data/registry.json')),
    run = (cmd, d, ...more) =>
      tool('tools/registry.mjs', cmd, ...more, '--registry', reg, '--data', write('offenses.json', d)),
    now = () => JSON.parse(read(reg)),
    fresh = n => line(n, { cite: '18 Pa.C.S. § 9999(' + n + ')', desc: 'A new offense, number ' + n }),
    one = edition(rows => void rows.push(fresh(1)));
  let r = run('check', one);
  assert.equal(r.code, 1);
  assert.match(r.out, /new.*18 Pa\.C\.S\. § 9999\(1\)/i);
  r = run('add', one);
  assert.equal(r.code, 0, r.out);
  assert.equal(now().rows[2763][0], 'L2763');
  assert.deepEqual(now().rows.slice(0, 2763), registryFile().rows, 'no other line changed');
  assert.equal(run('check', one).code, 0);
  /* That line is taken out again. Its ID stays with it, and the next line gets the next number. */
  const two = edition(rows => void rows.push(fresh(2)));
  r = run('check', two);
  assert.equal(r.code, 1);
  assert.match(r.out, /gone.*L2763/i);
  assert.equal(run('record', two).code, 0);
  assert.equal(run('add', two).code, 0);
  assert.deepEqual(
    now()
      .rows.slice(2763)
      .map(x => x[0]),
    ['L2763', 'L2764'],
  );
  assert.equal(now().next, 2765);
  /* A rename: check fails, record keeps the ID and the old words. */
  const three = edition(rows => {
    put(rows[595], { desc: 'Retail theft-take merchandise (over $1,000, or firearm/motor vehicle)' });
    rows.push(fresh(2));
  });
  r = run('check', three);
  assert.equal(r.code, 1);
  assert.match(r.out, /reworded.*L0595/i);
  assert.equal(run('record', three).code, 0);
  assert.equal(run('check', three).code, 0);
  assert.equal(now().rows[595][0], 'L0595');
  assert.match(JSON.stringify(now().was.L0595), />\$1,000\/or firearm/);
  /* A line that could be the old one in new words is neither added nor joined until a person says which it is. */
  const four = edition(rows => {
    rows.splice(595, 1, line(3, { desc: 'Stealing goods from a store, third offense', ogs: '7' }));
    rows.push(fresh(2));
  });
  r = run('add', four);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /L0595/);
  assert.equal(now().rows.length, 2765, 'nothing was added');
  assert.equal(run('same', four, 'L0595', '595').code, 0);
  assert.equal(run('check', four).code, 0);
  assert.equal(now().rows[595][0], 'L0595');
});

test('(d) a registry that was edited by hand is refused: a row taken out, an ID moved, or the words of two IDs exchanged', () => {
  const d = write('list.json', data()),
    bad = change => {
      const r = registryFile();
      change(r);
      return tool('tools/registry.mjs', 'check', '--data', d, '--registry', write('bad.json', r));
    };
  for (const [name, change] of [
    ['a row taken out', r => r.rows.splice(700, 1)],
    ['an ID used twice', r => (r.rows[701][0] = 'L0700')],
    ['the next ID set back', r => (r.next = 2700)],
    [
      'the words of two IDs exchanged',
      r =>
        ([r.rows[595], r.rows[430]] = [
          ['L0595', ...r.rows[430].slice(1)],
          ['L0430', ...r.rows[595].slice(1)],
        ]),
    ],
    ['a score changed', r => (r.rows[595][7] = '9')],
  ]) {
    const r = bad(change);
    assert.equal(r.code, 1, name);
    assert.match(r.out, /damaged/, name);
  }
});
test('(d) an ID from another edition of the app is not trusted by itself', async () => {
  const { recordOf, findLine } = await registry(),
    later = findLine({ ...recordOf(595), id: 'L9000' });
  assert.deepEqual([later.status, later.entry, later.choices.map(c => c.id)], ['ambiguous', null, ['L0595']]);
  const none = findLine({
    id: 'L9000',
    cite: '18 Pa.C.S. § 9999',
    desc: 'A line from another edition',
    cls: 'M-1',
    ogs: '7',
  });
  assert.deepEqual([none.status, none.entry, none.now], ['gone', null, null]);
});

/* ---- (e) what a change does ---- */
/* Each changed copy runs in a thread of its own, and only in memory. */
const inThread = async (...args) => (await import('../tools/apart.mjs')).apart(...args),
  apart = (edits, run, ...args) => inThread({ edits }, run, ...args);
const raw = f => fs.readFileSync(f, 'utf8');
/* One rule's part of a rule file, from its id to the key after its match. */
const matchOf = (file, id) => {
  const t = raw(file),
    from = t.indexOf('"id": "' + id + '"');
  return t.slice(from, t.indexOf('"inchoate"', from));
};
/* The same for a client sentence, from its rule’s ID to its end. */
const sentenceOf = id => {
  const t = raw('content/plain.json'),
    from = t.indexOf(`"${id}":`),
    m = /"say":\s*"(?:[^"\\]|\\.)*"/.exec(t.slice(from));
  return t.slice(from, from + m.index + m[0].length);
};
const SMALL = {
  lines: ['L0098', 'L0595', 'L2034'],
  cases: {
    'DUI, second offense': { charges: [2034] },
    'Retail theft': { charges: [595] },
  },
  alone: false,
};
const DROP = () => {
  /* 75 Pa.C.S. § 3804(e)(2)(ii) sets 18 months where the DUI is a first-degree misdemeanor or a felony. The change forgets the misdemeanor. */
  const from = matchOf('rules/driving.json', 'lic-dui-18');
  return [{ file: 'rules/driving.json', from, to: from.replace(/"m-1",\s*/, '') }];
};
test('(e) two snapshots of one source are the same', async () => {
  const { takeSnapshot, compareSnapshots } = await import('../tools/impact.mjs'),
    r = await words(),
    a = await takeSnapshot(r, SMALL),
    b = await takeSnapshot(r, SMALL),
    d = compareSnapshots(a, b);
  assert.deepEqual([d.lines, d.rules, d.screens, d.reports, d.cases], [[], [], [], [], []]);
  assert.equal(d.same, true);
});
test('(e) after a change to one predicate the list names the rule, the line, the screens and the reports it reaches, and no others', async () => {
  const { takeSnapshot, compareSnapshots, tell } = await import('../tools/impact.mjs'),
    before = await takeSnapshot(await words(), SMALL),
    now = await apart(DROP(), async (r, small) => (await import('./impact.mjs')).takeSnapshot(r, small), SMALL),
    d = compareSnapshots(before, now);
  assert.deepEqual(
    d.rules.map(x => [x.id, x.what]),
    [['lic-dui-18', ['predicate']]],
  );
  assert.deepEqual(
    d.lines.map(x => x.id),
    ['L2034'],
    'the DUI line, and neither the assault nor the theft',
  );
  /* The misdemeanor no longer brings the rule. The third-degree felony that an earlier § 3802(h)(1) conviction would make of it, § 3803(b)(4.1)(i.1), still does, so the rule turns on that fact. */
  assert.ok(d.lines[0].rules.some(x => x.id === 'lic-dui-18' && x.before === 'yes' && x.now === 'depends'));
  for (const s of ['Case', 'Court view', 'Charge detail 1', 'Driving'])
    assert.ok(
      d.screens.some(x => x.name === s),
      s,
    );
  for (const s of ['Short report', 'Full report', 'Client report'])
    assert.ok(
      d.reports.some(x => x.name === s),
      s,
    );
  assert.deepEqual([...new Set(d.cases.map(x => x.name))], ['DUI, second offense']);
  const said = tell(d).join('\n');
  assert.match(said, /lic-dui-18/);
  assert.match(said, /L2034/);
  assert.match(said, /Short report/);
  assert.ok(!/L0595|Retail theft/.test(said), said);
});
test('(e) a change to a page that needs no case names that page: the matrix, the guide, the choice of a grade, a sheet', async () => {
  const { takeSnapshot, compareSnapshots, tell } = await import('../tools/impact.mjs'),
    set = { ...SMALL, alone: true },
    after = edits => apart(edits, async (r, small) => (await import('./impact.mjs')).takeSnapshot(r, small), set),
    [before, ...now] = await Promise.all([
      takeSnapshot(await words(), set),
      after([
        { file: 'src/app/screens/Matrix.jsx', from: 'LWOP: life', to: 'LWOP: prison for life' },
        {
          file: 'content/guide.json',
          from: 'Credit is given for all time in custody',
          to: 'Credit is given for each day in custody',
        },
        {
          file: 'src/app/screens/Guide.jsx',
          from: 'sub="Count convictions, and',
          to: 'sub="Count all convictions, and',
        },
      ]),
      after([
        { file: 'src/engine/omnibus.mjs', from: 'A listed score always controls.', to: 'A listed score controls.' },
      ]),
    ]),
    [a, b] = now.map(x => compareSnapshots(before, x)),
    names = d => d.screens.map(x => x.name).sort();
  assert.deepEqual([a.lines, a.reports, a.cases, a.same], [[], [], [], false]);
  /* Two screens open the same sheet for the prior record score. */
  assert.deepEqual(names(a), [
    'Case: Prior record score',
    'Guide: Credit for time served',
    'Guide: Prior record score',
    'Matrix',
  ]);
  /* The sentence that limits the table stands in two places, and in no case of this small set. */
  assert.deepEqual(names(b), ['Charges: Unlisted offense', 'Matrix']);
  assert.match(tell(b).join('\n'), /Screens changed:\n {2}Charges: Unlisted offense\n {2}Matrix\n/);
  assert.match(tell(b).join('\n'), /Cases changed: none/);
});
test('(e) the comparison names each part of a screen that it has not read', async () => {
  const { compareSnapshots, tell } = await import('../tools/impact.mjs'),
    [none, some] = await apart([], async r => [r.unread(), (await r.alone(), r.unread())]),
    names = l => l.map(x => x.split(',')[0]);
  for (const n of ['Matrix', 'Charges', 'UnlistedScores', 'Boards', 'Compare', 'Court'])
    assert.ok(names(none).includes(n), n);
  for (const n of ['Matrix', 'Charges', 'UnlistedScores', 'Boards']) assert.ok(!names(some).includes(n), n);
  /* These need a case with charges. */
  for (const n of ['Compare', 'Court']) assert.ok(names(some).includes(n), n);
  const d = compareSnapshots({ lines: {} }, { lines: {}, unread: ['Compare, screens/Compare.jsx'] });
  assert.equal(tell(d).at(-1), 'Parts of the screens that this comparison does not read: Compare, screens/Compare.jsx');
  const e = compareSnapshots({ lines: {}, files: {} }, { lines: {}, files: { 'src/app/main.jsx': 'x' } });
  assert.match(tell(e).at(-1), /the frame around the screens, main\.jsx$/);
});
/* The notices with a deadline are item 3. A copy without rules/duties.json has none, and this waits for them. */
test(
  '(e) after a change to a notice with a deadline the list names the notice, the case that brings it, its screens and its reports',
  {
    skip: !fs.existsSync('rules/duties.json') && 'rules/duties.json is not in this copy yet',
  },
  async () => {
    const { takeSnapshot, compareSnapshots, CASES } = await import('../tools/impact.mjs'),
      name = 'Indecent assault, paid work with children',
      small = { lines: [], cases: { [name]: CASES[name], 'Retail theft': CASES['Retail theft'] }, alone: false },
      t = raw('rules/duties.json'),
      at = t.indexOf('"id": "cps-notice"'),
      from = t.slice(at, t.indexOf('"to":', at)),
      now = await apart(
        [{ file: 'rules/duties.json', from, to: from.replace(/("title":\s*"[^"]*)"/, '$1, changed"') }],
        async (r, set) => (await import('./impact.mjs')).takeSnapshot(r, set),
        small,
      ),
      d = compareSnapshots(await takeSnapshot(await words(), small), now);
    assert.deepEqual(
      d.rules.map(x => [x.id, x.what]),
      [['cps-notice', ['legal text']]],
    );
    assert.deepEqual([...new Set(d.cases.map(x => x.name))], [name], 'not the theft');
    for (const s of ['Case', 'Case: cps-notice', 'Charge detail 1'])
      assert.ok(
        d.screens.some(x => x.name === s),
        s,
      );
    for (const s of ['Short report', 'Full report'])
      assert.ok(
        d.reports.some(x => x.name === s),
        s,
      );
  },
);
test('(e) after a change to a client sentence the list names the client report and no lawyer’s page', async () => {
  const { takeSnapshot, compareSnapshots } = await import('../tools/impact.mjs'),
    from = sentenceOf('lic-dui-18'),
    now = await apart(
      [{ file: 'content/plain.json', from, to: from.replace(/"$/, ' Ask your lawyer about this."') }],
      async (r, small) => (await import('./impact.mjs')).takeSnapshot(r, small),
      SMALL,
    ),
    d = compareSnapshots(await takeSnapshot(await words(), SMALL), now);
  assert.deepEqual(
    d.rules.map(x => [x.id, x.what]),
    [['lic-dui-18', ['client sentence']]],
  );
  assert.deepEqual(d.lines, []);
  /* Corrected by hand on December 27, 2026: the page that opens before the client report says how many pages it has, and one more sentence can add a page. Neither page is the lawyer's. */
  assert.deepEqual(
    d.reports.map(x => x.name).filter(n => n !== 'Before the client report'),
    ['Client report'],
  );
});

/* ---- (f) fingerprints for approvals ---- */
const versions = () => server.ssrLoadModule('/src/engine/versions.mjs'),
  approvals = () => server.ssrLoadModule('/src/app/versions.js');
test('(f) the fingerprint is SHA-256 of the text in a fixed order, the same on every run and every device', async () => {
  const { sha256, print } = await versions(),
    { createHash } = await import('node:crypto');
  for (const s of [
    '',
    'abc',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(64),
    'a'.repeat(1000),
    '§ 9714(a)(2) “life” – 25 years 𝟐',
  ])
    assert.equal(sha256(s), createHash('sha256').update(s, 'utf8').digest('hex'), s.slice(0, 20));
  assert.equal(
    print({ a: 1, b: ['x', { c: 2, d: 3 }] }),
    print({ b: ['x', { d: 3, c: 2 }], a: 1 }),
    'the order of the keys does not count',
  );
  assert.notEqual(print(['a', 'b']), print(['b', 'a']), 'the order of a list does');
  assert.equal(print({ a: 1, b: undefined }), print({ a: 1 }));
});
test('(f) each of the rules has its own fingerprint, and every field of a rule is part of it', async () => {
  const { fieldsOf } = await versions(),
    { printOf } = await approvals(),
    all = new Set(),
    known = new Set([...fieldsOf.law, ...fieldsOf.when, 'id']);
  const raws = fs
    .readdirSync('rules')
    .filter(f => f.endsWith('.json'))
    .flatMap(f => JSON.parse(raw('rules/' + f)).rules || []);
  assert.ok(raws.length >= 787, 'a rule file is missing'); // 787 on December 24, 2026; repairs add rules
  for (const r of raws) {
    for (const k of Object.keys(r))
      assert.ok(known.has(k), `${r.id}: the field “${k}” is in no part of the fingerprint`);
    all.add(printOf(r.id).all);
  }
  assert.equal(all.size, raws.length);
});
test('(f) an approval holds for exactly what was reviewed. A change to the law, the predicate, the client sentence, a linked test or the engine makes it stale and says which', async () => {
  const { rulePrint, stateOf } = await versions(),
    rule = JSON.parse(raw('rules/driving.json')).rules.find(r => r.id === 'lic-dui-18'),
    base = {
      rule,
      client: { say: 'Your license is suspended for 18 months.' },
      tests: ['a test'],
      engine: 'engine one',
    },
    /* Mocked. No approval is recorded anywhere in this app. */
    approval = { by: 'DEMO ONLY', date: '2026-12-25', print: rulePrint(base) },
    state = o => stateOf(approval, rulePrint({ ...base, ...o })),
    other = o => ({ ...rule, ...o });
  assert.deepEqual(stateOf(undefined, rulePrint(base)), { state: 'none', changed: [] });
  assert.deepEqual(state({}), { state: 'current', changed: [] });
  assert.deepEqual(state({ rule: other({ text: rule.text + ' ' }) }), { state: 'stale', changed: ['law'] });
  assert.deepEqual(state({ rule: other({ relief: 'Other relief.' }) }), { state: 'stale', changed: ['law'] });
  assert.deepEqual(state({ rule: other({ authority: rule.authority.slice(1) }) }), {
    state: 'stale',
    changed: ['law'],
  });
  assert.deepEqual(state({ rule: other({ match: [{ cite: ['75:3802'], grade: ['f-3', 'f-2'] }] }) }), {
    state: 'stale',
    changed: ['when'],
  });
  assert.deepEqual(state({ rule: other({ status: 'depends' }) }), { state: 'stale', changed: ['when'] });
  assert.deepEqual(state({ client: { say: 'You lose your license for 18 months.' } }), {
    state: 'stale',
    changed: ['client'],
  });
  assert.deepEqual(state({ tests: ['another test'] }), { state: 'stale', changed: ['tests'] });
  assert.deepEqual(state({ engine: 'engine two' }), { state: 'stale', changed: ['engine'] });
  assert.deepEqual(state({ rule: other({ text: 'x' }), engine: 'engine two' }), {
    state: 'stale',
    changed: ['law', 'engine'],
  });
  /* An approval without a fingerprint, with a part missing, or without a name or a date certifies nothing. */
  assert.equal(stateOf({ ...approval, by: '' }, rulePrint(base)).state, 'stale');
  assert.equal(stateOf({ ...approval, date: '' }, rulePrint(base)).state, 'stale');
  assert.equal(stateOf({ by: 'DEMO ONLY', date: '2026-12-25' }, rulePrint(base)).state, 'stale');
  const { engine, ...part } = approval.print;
  assert.equal(stateOf({ ...approval, print: part }, rulePrint(base)).state, 'stale');
});
test('(f) a notice in rules/duties.json has a fingerprint like a rule, with its own client words', async () => {
  /* A made-up notice, in a copy of the source folder that is removed at the end. */
  const { rulesOf } = await import('../tools/prints.mjs'),
    { rulePrint } = await versions(),
    dir = path.resolve('qa/out/impact', 'notice-' + process.pid),
    duty = { id: 'demo-notice', title: 'Demo notice', text: 'Give notice within 72 hours.', cite: 'DEMO ONLY' },
    client = { title: 'Demo', yes: ['Tell your employer.'] },
    write = (f, o) => fs.writeFileSync(path.join(dir, f), JSON.stringify(o));
  try {
    for (const f of ['src', 'rules', 'content', 'tools', 'vite.config.js', 'package.json'])
      fs.cpSync(f, path.join(dir, f), { recursive: true });
    const plain = JSON.parse(raw('content/plain.json'));
    write('rules/duties.json', { checked: '2026-12-25', duties: [duty] });
    write('content/plain.json', { ...plain, duties: { ...plain.duties, [duty.id]: client } });
    assert.ok(rulesOf(dir).some(r => r.id === duty.id));
    const [now, engine] = await inThread({ root: dir }, async r => {
        const v = await r.server.ssrLoadModule('/src/app/versions.js');
        return [v.printOf('demo-notice'), v.release.engine];
      }),
      base = { rule: duty, client, tests: [], engine },
      differs = o => Object.keys(now).filter(k => now[k] !== rulePrint({ ...base, ...o })[k]);
    assert.deepEqual(differs({}), []);
    assert.deepEqual(differs({ client: { ...client, yes: ['Tell your employer in writing.'] } }), ['client', 'all']);
    assert.deepEqual(differs({ rule: { ...duty, text: 'Give notice within 24 hours.' } }), ['law', 'all']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('(f) nothing in the app is approved, and a date for the whole file certifies no rule', async () => {
  const file = JSON.parse(raw('content/approval.json')),
    { approvalOf } = await approvals();
  assert.equal(file.date, '');
  assert.ok(!file.rules && !file.release, 'content/approval.json holds no approval');
  assert.deepEqual(approvalOf('lic-dui-18'), { state: 'none', changed: [], by: '', date: '' });
  const said = await apart(
    [{ file: 'content/approval.json', from: '"date": ""', to: '"date": "2026-12-25"' }],
    async r => (await r.server.ssrLoadModule('/src/app/versions.js')).approvalOf('lic-dui-18').state,
  );
  assert.equal(said, 'none');
});
test('(f) the tool shows which tests name a rule, and the prints that an approval would have to match', async () => {
  const r = tool('tools/versions.mjs', 'lic-dui-18');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /legal text [0-9a-f]{16}/);
  assert.match(r.out, /predicate [0-9a-f]{16}/);
  assert.match(r.out, /client sentence [0-9a-f]{16}/);
  assert.match(r.out, /engine [0-9a-f]{16}/);
  assert.match(r.out, /tests\/review-23\.test\.mjs/);
  assert.match(r.out, /Approval: none recorded/);
});

/* ---- (g) the guard works: each change makes its own check fail, and the neighbor still passes ---- */
test('(g) a wording-only rename fails the registry check and leaves the next line alone', () => {
  const d = edition(rows => put(rows[595], { desc: 'Retail theft, take merchandise' })),
    r = tool('tools/registry.mjs', 'check', '--data', write('renamed.json', d));
  assert.equal(r.code, 1);
  assert.match(r.out, /L0595/);
  assert.ok(!/L0594|L0596/.test(r.out), r.out);
});
test('(g) a changed predicate fails the statute’s own expected result and leaves its neighbors alone', async () => {
  /* Expected from 75 Pa.C.S. § 3804(e)(2): 18 months for a first-degree misdemeanor or felony DUI, 12 months for an ungraded one, none for retail theft. */
  const WANT = [
      ['second offense, highest rate (M-1)', 2034, 'lic-dui-18', true],
      [
        'felony of the third degree',
        list.find(e => /^75 Pa\.C\.S\. § 3802\(c\)/.test(e.cite) && e.cls === 'F-3').id,
        'lic-dui-18',
        true,
      ],
      ['retail theft', 595, 'lic-dui-18', false],
    ],
    fails = async (r, want) => {
      const { charge, blankFactsOf } = r.M;
      return want
        .filter(([, offense, rule, yes]) => {
          const v = charge({ uid: 't', spec: { offense }, facts: blankFactsOf(), own: '0' }, null);
          return v.consequences.some(m => m.rule.id === rule && m.status === 'yes') !== yes;
        })
        .map(w => w[0]);
    };
  assert.deepEqual(await fails(await words(), WANT), [], 'as the rule stands');
  assert.deepEqual(await apart(DROP(), fails, WANT), ['second offense, highest rate (M-1)']);
});
test('(g) a changed report condition fails the report check and leaves the neighbor alone', async () => {
  /* 75 Pa.C.S. § 3804(c)(2)(i): at least 90 days. Retail theft has no mandatory minimum. */
  const WANT = [
      ['DUI', 2034, '90 days'],
      ['retail theft', 595, 'None found'],
    ],
    /* The first table of the report, read by the names of its columns. The reading view keeps it as a table (src/app/reading.js). All of it stands inside, because it runs apart from this file. */
    fails = async (r, want) => {
      const out = [],
        inside = n =>
          [n.text, ...(n.kids || []).map(inside)]
            .filter(Boolean)
            .join(' ')
            .replace(/[\s\u00a0]+/g, ' ')
            .trim(),
        every = (nodes, tag) => nodes.flatMap(n => [...(n.tag === tag ? [n] : []), ...every(n.kids || [], tag)]);
      for (const [name, offense, minimum] of want) {
        const c = {
            ...structuredClone(r.store.state.current),
            label: 'DEMO ONLY',
            prs: '0',
            charges: [{ uid: 'c1', spec: { offense }, facts: r.M.blankFactsOf(), own: null }],
          },
          doc = await r.R.buildReport('short', c, r.M.caseView(c)),
          [head, ...rows] = every([every(doc.reading, 'table')[0]], 'tr').map(tr => tr.kids.map(inside)),
          i = head.indexOf('Mandatory minimum');
        if (i < 0 || !rows.length || !rows[0][i].startsWith(minimum)) out.push(name);
      }
      return out;
    };
  assert.deepEqual(await fails(await words(), WANT), [], 'as the report stands');
  /* The report no longer prints a minimum that rests on a statute. */
  const from = 'figure(x.min.text, ';
  assert.deepEqual(
    await apart(
      [
        {
          file: 'src/app/report.js',
          from,
          to: "figure(x.min.cite ? 'None found' : x.min.text, ",
        },
      ],
      fails,
      WANT,
    ),
    ['DUI'],
  );
});
test('(g) a stale approval fails the approval check and leaves the neighbor’s alone', async () => {
  const { printOf, approvalOf } = await approvals(),
    /* Mocked, in memory. */
    mock = Object.fromEntries(
      ['lic-dui-18', 'lic-felony-vehicle'].map(id => [id, { by: 'DEMO ONLY', date: '2026-12-25', print: printOf(id) }]),
    ),
    check = async (r, m) => {
      const v = await r.server.ssrLoadModule('/src/app/versions.js');
      return Object.keys(m).map(id => [id, v.approvalOf(id, m).state, v.approvalOf(id, m).changed]);
    };
  assert.equal(approvalOf('lic-dui-18', mock).state, 'current');
  const from = sentenceOf('lic-dui-18');
  assert.deepEqual(
    await apart(
      [{ file: 'content/plain.json', from, to: from.replace(/"$/, ' Ask your lawyer about this."') }],
      check,
      mock,
    ),
    [
      ['lic-dui-18', 'stale', ['client']],
      ['lic-felony-vehicle', 'current', []],
    ],
  );
});

/* ---- (h) one result, the same for every reader ---- */
/* Worked out by hand, at a prior record score of 0.
   DUI, highest rate, second offense, M-1: score 9, so 3 to 6 months (§ 303a.14). Five years: 18 Pa.C.S. § 1104(1). At least 90 days and $1,500: 75 Pa.C.S. § 3804(c)(2). Up to $10,000: 18 Pa.C.S. § 1101(4).
   Retail theft over $1,000, F-3: score 7, so 24 months of probation. Seven years: § 1103(3). Up to $15,000: § 1101(3).
   Aggravated assault, F-1: score 18, so 36 to 48 months. Twenty years: § 1103(1). Up to $25,000: § 1101(2). */
const HAND = [
  { id: 'L2034', range: [3, 6, 'months'], maximum: [5, 'years'], minimum: [90, 'days'], fine: [1500, 10000] },
  { id: 'L0595', probation: 24, maximum: [7, 'years'], minimum: null, fine: [0, 15000] },
  { id: 'L0098', range: [36, 48, 'months'], maximum: [20, 'years'], minimum: null, fine: [0, 25000] },
];
const money = n => '$' + n.toLocaleString('en-US');
test('(h) the result of a charge is data: IDs, source, units, conditions and what is still open, with a reason for every rule that is in or out', async () => {
  const { outcome } = await server.ssrLoadModule('/src/app/outcome.js');
  for (const h of HAND) {
    const o = outcome(view(+h.id.slice(1)));
    assert.equal(o.id, h.id);
    if (h.range) assert.deepEqual([o.range.from.n, o.range.to.n, o.range.from.unit], h.range);
    else assert.deepEqual([o.range.probation.n, o.range.probation.unit], [h.probation, 'months']);
    assert.deepEqual([o.maximum.n, o.maximum.unit], h.maximum);
    assert.deepEqual(o.minimum && [o.minimum.n, o.minimum.unit], h.minimum);
    assert.deepEqual([o.fine.from, o.fine.to], h.fine);
    assert.match(o.range.source, /§ 303a\.14/);
    for (const c of o.rules) {
      assert.ok(c.id && c.status && c.sources.length, c.id);
      assert.ok(['yes', 'depends', 'review'].includes(c.status));
      assert.ok(c.event && Object.keys(c.because).length, c.id + ' says what brings it and which part of it fits');
      assert.equal(typeof c.general, 'boolean');
    }
    const order = o.rules.map(c => ['yes', 'depends', 'review'].indexOf(c.status));
    assert.deepEqual(order, [...order].sort(), 'what the conviction brings comes first, what needs review comes last');
    assert.equal(o.dates.checked, JSON.parse(read('rules/firearms.json')).checked);
    for (const c of o.out) assert.ok(c.id && c.why, 'each rule that is left out says why');
    assert.deepEqual(JSON.parse(JSON.stringify(o)), o, 'plain data');
  }
  /* The conditional results of the assault carry the same IDs that the totals use, with the event, the source and the facts that are still open. */
  const a = outcome(view(98)),
    two = a.conditional.find(c => c.id === 'violent-two');
  assert.deepEqual([two.minimum.n, two.minimum.unit, two.maximum.n, two.maximum.unit], [25, 'years', 50, 'years']);
  assert.match(two.source, /42 Pa\.C\.S\. § 9714/);
  assert.equal(two.status, 'open');
  assert.ok(two.open.length && two.proof);
  /* A line of the list of new offenses took effect on its own day: 18 Pa.C.S. § 6318(a)(1.2), Act 5 of 2025. */
  assert.equal(outcome(view(2708)).dates.from, '8/26/2025');
  assert.equal(a.dates.from, null);
});
test('(h) every screen and report gives the reader that same result', async () => {
  for (const h of HAND) {
    const out = await everywhere(one(+h.id.slice(1))),
      pages = [];
    for (const [name, s] of Object.entries(out)) {
      /* A sheet on the case screen asks for facts. It shows no result. */
      if (!/^(Case$|Court view|Charge detail|Short|Full|Client)/.test(name)) continue;
      pages.push(name);
      const said = s.seen.join(' ').replace(/–/g, ' to '),
        has = (re, what) => assert.match(said, re, `${h.id}, ${name}: ${what}`);
      has(
        h.range
          ? new RegExp(`\\b${h.range[0]} to ${h.range[1]} months\\b`)
          : new RegExp(`\\b${h.probation} months (?:\\(2 years\\) )?(?:of probation|2 years)`),
        'range',
      );
      has(new RegExp(`\\b${h.maximum.join(' ')}\\b`), 'maximum');
      has(
        h.minimum
          ? new RegExp(`\\b${h.minimum.join(' ')}\\b`)
          : /None found|No mandatory minimum found|[Dd]epends|With one earlier crime of violence/,
        'mandatory minimum',
      );
      if (h.minimum) assert.ok(!/None found.{0,40}Fine/.test(said), name + ' does not say that there is no minimum');
      has(
        new RegExp(
          h.fine[0] ? `${'\\' + money(h.fine[0])} to ${'\\' + money(h.fine[1])}` : `Up to ${'\\' + money(h.fine[1])}`,
        ),
        'fine',
      );
    }
    /* None of them may drop out of this check unseen. */
    assert.deepEqual(pages.sort(), [
      'Case',
      'Charge detail 1',
      'Client report',
      'Court view',
      'Full report',
      'Short report',
    ]);
  }
});
test('(h) a changed label leaves the result as it was, and the new label stands on every page that had the old one', async () => {
  /* “Applies if” is another label. It opens a condition. */
  const read = async (r, id) => {
      const { outcome } = await r.server.ssrLoadModule('/src/app/outcome.js'),
        c = { uid: 'c1', spec: { offense: id }, facts: r.M.blankFactsOf(), own: null },
        out = await r.surfaces({ label: 'DEMO ONLY', prs: '0', charges: [c] });
      return {
        result: JSON.stringify(outcome(r.M.charge(c, '0'))),
        labels: Object.fromEntries(
          Object.entries(out).map(([k, s]) => [
            k,
            [
              (s.seen.join(' ').match(/\bApplies\b(?! if\b)/g) || []).length,
              (s.seen.join(' ').match(/\bAttaches\b(?! if\b)/g) || []).length,
            ],
          ]),
        ),
      };
    },
    now = await read(await words(), 2034),
    then = await apart([{ file: 'src/app/areas.js', from: "'Applies'", to: "'Attaches'" }], read, 2034);
  assert.equal(then.result, now.result);
  for (const k of ['Case', 'Court view', 'Charge detail 1', 'Short report', 'Full report']) {
    assert.ok(now.labels[k][0] > 0, k);
    assert.equal(then.labels[k][1], now.labels[k][0], k);
  }
});

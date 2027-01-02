/* Every line of every report is measured: inside the margins, never over another line, never a stray "undefined". */
import { test, assert, server, M, list, mk, byCite, boards, rules, done } from './setup.mjs';
import { jsPDF } from 'jspdf';
test.after(done);
const R = await server.ssrLoadModule('/src/app/report.js'),
  { outputOf } = await server.ssrLoadModule('/src/app/output.js');
let calls = [];
jsPDF.API.events.push([
  'initialized',
  function () {
    const doc = this,
      real = doc.text,
      own = (doc.drawn = calls = []);
    doc.text = function (s, x, y, o) {
      for (const line of [].concat(s)) {
        const w = doc.getTextWidth(line),
          left = o?.align === 'right' ? x - w : o?.align === 'center' ? x - w / 2 : x;
        own.push({ page: doc.getCurrentPageInfo().pageNumber, s: line, x: left, w, y, h: doc.getFontSize() });
      }
      return real.apply(doc, arguments);
    };
  },
]);
function problems() {
  const bad = [],
    pages = {};
  calls.forEach((c, i) => {
    const next = String(calls[i + 1]?.s ?? '');
    if (
      /§$/.test(c.s) ||
      (/\b(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Aug|Sept|Oct|Nov|(?<!I&N )Dec)\.)(?:\s\d{1,2},)?$/.test(
        c.s,
      ) &&
        /^\d/.test(next))
    )
      bad.push(`split over two lines: "${c.s}" and "${next}"`);
  });
  for (const c of calls) {
    if (!String(c.s).trim() || /undefined|NaN|\[object|\bnull\b/.test(c.s)) bad.push('text "' + c.s + '"');
    if (c.x < 53 || c.x + c.w > 560) bad.push('outside the margin: ' + c.s);
    /* Above the text stand two lines only: what the page is (30), and on later pages whose case it is (47). */
    if (c.y > 762 || (c.y < 50 && c.y !== 30 && !(c.y === 47 && c.page > 1))) bad.push('off the page: ' + c.s);
    const box = { l: c.x, r: c.x + c.w, t: c.y - c.h * 0.72, b: c.y + c.h * 0.2, s: c.s };
    for (const o of (pages[c.page] ||= []))
      if (box.l < o.r - 0.5 && o.l < box.r - 0.5 && box.t < o.b - 0.5 && o.t < box.b - 0.5)
        bad.push(`overlap p${c.page}: "${o.s}" and "${c.s}"`);
    pages[c.page].push(box);
  }
  return bad;
}
async function check(kind, state) {
  calls = [];
  const v = M.caseView(state),
    doc = await R.buildReport(kind, state, v);
  calls = doc.drawn;
  assert.deepEqual(problems().slice(0, 5), [], kind + ' ' + state.charges.map(c => c.spec.offense).join(','));
  return {
    doc,
    words: calls
      .map(c => c.s)
      .join('\n')
      .replace(/\u00a0/g, ' '),
    pages: doc.getNumberOfPages(),
  };
}
const state = (charges, o = {}) => ({
  label: 'Sample',
  prs: '1',
  profile: {},
  ...o,
  charges: charges.map((c, i) => ({ ...c, uid: 'u' + i })),
});
const full = {
  noncitizen: true,
  gun: true,
  cdl: true,
  licensed: true,
  children: true,
  elder: true,
  family: true,
  publicjob: true,
  military: true,
  housing: true,
  boards: ['nursing', 'medicine', 'real-estate', 'job:transport', 'job:rideshare', 'job:insurance'],
};
test('planted faults are caught', () => {
  calls = [];
  const d = new jsPDF({ unit: 'pt' });
  d.text('One line', 100, 100);
  d.text('Another line', 104, 103);
  d.text('Runs past the right margin', 520, 300);
  d.text('Fine undefined', 100, 400);
  d.text('Too low', 100, 790);
  d.text('in effect from January 1,', 100, 440);
  d.text('2027.', 100, 460);
  d.text('See 18 Pa.C.S. §', 100, 480);
  const got = problems().join('\n');
  for (const x of [
    /split over two lines: "in effect from January 1," and "2027\."/,
    /split over two lines: "See 18 Pa\.C\.S\. §"/,
    /overlap p1: "One line" and "Another line"/,
    /outside the margin: Runs past/,
    /text "Fine undefined"/,
    /off the page: Too low/,
  ])
    assert.match(got, x);
  assert.equal(problems().length, 6);
});
test('every section of the full report has a bookmark on its own page', async () => {
  const s = state([mk(byCite('2702(a)(1)', /cause/)), mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/))], {
      profile: full,
    }),
    { doc, pages } = await check('full', s),
    marks = doc.outline.root.children,
    heads = calls.filter(c => c.h === 14);
  assert.ok(marks.length > 11 && pages > 10);
  for (const want of [
    '1. Aggravated assault',
    '2. DUI',
    'All charges',
    'At a glance',
    'Firearms',
    'Driving',
    'Immigration',
    'Professional licenses',
    'Record clearing',
  ])
    assert.ok(
      marks.some(m => m.title.startsWith(want)),
      want,
    );
  /* Corrected by hand on December 27, 2026, for finding P02: on page one the title of the table and the warning that no total is final are one heading, in a smaller size. */
  for (const m of marks)
    assert.ok(
      heads.some(h => h.page === m.options.pageNumber && m.title.startsWith(h.s.replace(/\u00a0/g, ' ').trim())) ||
        (m.options.pageNumber === 1 &&
          calls.some(h => h.page === 1 && h.s.startsWith(m.title + '. No final total until the records below'))),
      m.title + ' on page ' + m.options.pageNumber,
    );
  assert.equal((await check('short', s)).doc.outline.root.children.length, 0);
  assert.equal((await check('client', s)).doc.outline.root.children.length, 0);
});
test('until the rules are approved, every page of every report says it is a draft', async () => {
  const s = state([mk(byCite('2702(a)(1)', /cause/)), mk(byCite('3929(a)(1)', />\$1,000/))], { profile: full });
  for (const k of ['short', 'full', 'client']) {
    const { pages } = await check(k, s),
      said = new Set(calls.filter(c => /not yet approved by an attorney/.test(c.s)).map(c => c.page));
    assert.equal(said.size, pages, k);
  }
});
test('three charges, every kind of report', async () => {
  const s = state(
    [
      mk(byCite('2702(a)(1)', /cause/)),
      mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/)),
      mk(byCite('3929(a)(1)', />\$1,000/)),
    ],
    { profile: full },
  );
  for (const k of ['short', 'full', 'client']) await check(k, s);
});
test('no paragraph ends with one word alone, and none grows a line for it', async () => {
  const { doc } = await check('client', state([mk(byCite('2701(a)(1)'))])),
    own = Object.getPrototypeOf(doc).splitTextToSize || jsPDF.API.splitTextToSize,
    texts = rules.flatMap(r => [r.text, r.title, r.needs, ...r.bars.map(l => l.join(': ')), r.relief].filter(Boolean));
  let moved = 0;
  doc.setFont('PS', 'normal');
  doc.setFontSize(10);
  for (const s of texts)
    for (const w of [120, 168, 336, 434]) {
      const now = doc.splitTextToSize(s, w),
        was = own.call(doc, s, w);
      assert.equal(now.length, was.length, s);
      assert.equal(now.map(x => x.trim()).join(' '), was.map(x => x.trim()).join(' '));
      if (now.length < 2) continue;
      const [a, b] = now.slice(-2).map(x => x.trim());
      if (now.at(-1) !== was.at(-1)) moved++;
      if (/\s/.test(b) || !/ /.test(a)) continue;
      const last = a.slice(a.lastIndexOf(' ') + 1);
      assert.ok(
        !/[\p{L}\p{N}]/u.test(last) || doc.getTextWidth(last + ' ' + b) > w,
        'one word alone: ' + a + ' / ' + b,
      );
    }
  assert.ok(moved > 300, 'only ' + moved + ' moved');
});
test('one charge, no prior record score', async () => {
  for (const k of ['short', 'full', 'client'])
    await check(k, state([mk(byCite('3701(a)(1)(i)'))], { prs: null, label: '' }));
});
test('two boards with the same rule each keep their own line for the client', async () => {
  const { words } = await check(
    'client',
    state([mk(byCite('2702(a)(1)', /cause/))], { profile: { licensed: true, boards: ['nursing', 'medicine'] } }),
  );
  assert.match(words, /Your license: nursing/);
  assert.match(words, /Your license: medicine/);
});
test('a withdrawn charge is named, with what needs no conviction, and the rest of its rules are gone', async () => {
  const s = state([mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/)), mk(byCite('2701(a)(1)'))]);
  s.charges[1].outcome = 'withdrawn';
  const words = (await check('short', s)).words.replace(/\s+/g, ' ');
  assert.match(words, /Withdrawn or dismissed: charge 2 \(simple assault[^)]*\)\. It is in no total\./);
  assert.match(
    words,
    /Still listed, because no conviction is needed: Pennsylvania firearm ban while a protection order is active;/,
  );
  assert.doesNotMatch(words, /Charge 2 (?:can|could|may) bring/);
});
test('a case name prints without letters the typeface lacks, or says so', () => {
  const plain = ch => /[ -~]/.test(ch);
  assert.equal(R.printable('Łukasz  Nguyễn', plain), 'Lukasz  Nguyen');
  assert.throws(
    () => R.printable('李', plain),
    e => /cannot print 李/.test(e.say),
  );
});
test('an offer is set beside the charges in every report', async () => {
  const s = state([mk(byCite('2702(a)(1)', /cause/)), mk(byCite('75 Pa.C.S. § 3802(c)', /2nd off/))], {
    profile: full,
    side: 'charged',
  });
  s.offer = [{ ...mk(byCite('2701(a)(1)')), uid: 'o1' }];
  for (const k of ['short', 'full', 'client']) {
    const { words } = await check(k, s);
    assert.match(words, /As charged/);
    assert.match(words, /Offer/);
  }
});
const said = async (kind, s) => (await check(kind, s)).words.replace(/\u00a0/g, ' ').replace(/\n/g, ' ');
test('an offer that nobody checked says so instead of listing consequences', async () => {
  const s = state([mk(byCite('2702(a)(1)', /cause/))], { side: 'charged' });
  s.offer = [{ uid: 'o1', spec: { omni: 6 }, facts: M.blankFactsOf(), own: null }];
  assert.match(
    await said('short', s),
    /Offer: an unlisted offense, M-2, omnibus score\..*The offer was chosen by grade or score, so its consequences were not checked and the two are not compared here\./,
  );
  assert.match(
    await said('client', s),
    /Offer: a second-degree misdemeanor\..*The offer was entered by grade only, so its other effects were not checked\./,
  );
});
test('the client sees what an offer changes and what stays', async () => {
  const s = state([mk(byCite('3121(a)(1)')), mk(byCite('2702(a)(1)', /cause/))], { side: 'charged' });
  s.offer = [{ ...mk(byCite('2702(a)(1)', /cause/)), uid: 'o1' }];
  const words = await said('client', s);
  assert.match(words, /Listed now, but not if you take the offer – You must register as a sex offender/);
  assert.match(
    words,
    /Would apply with or without the offer – You cannot have, use, buy or sell a gun in Pennsylvania/,
  );
  assert.doesNotMatch(words, /\b(Applies|Depends|Review)\b/);
  for (const k of ['short', 'full'])
    assert.match(
      await said(k, s),
      /Offer: aggravated assault: Cause serious bodily injury, 18 Pa\.C\.S\. § 2702\(a\)\(1\), F-1\./,
    );
});
test('one range has nothing to run beside or after, on the client’s first page and in the totals', async () => {
  /* 204 Pa. Code § 303a.14: at gravity score 2 the cell for a prior record score of 0 or 1 holds restorative sanctions alone. 1716: 35 P.S. § 780-113(a)(31)(i). 2657: § 780-113(a)(32). 2396: 18 Pa.C.S. § 3925(a). 1503: § 780-113(a)(16). */
  const ALL = 'Restorative sanctions, such as a fine, restitution or community service',
    ONE = 'Guideline range for the minimum A fine, restitution or community service',
    withdrawn = { ...mk(1503), outcome: 'withdrawn' };
  for (const [charges, prs] of [
    [[mk(1716)], '0'],
    [[mk(2657)], '0'],
    [[mk(2396)], '1'],
    [[mk(1716), withdrawn], '0'],
  ]) {
    const s = state(charges, { prs }),
      what = charges.map(c => c.spec.offense) + ' ' + prs,
      range = M.caseView(s).totals.rows.find(r => r.key === 'range'),
      sheet = (await said('client', s)).replace(/\s+/g, ' ');
    assert.deepEqual([range.both || range.together, range.both || range.apart], [ALL, ALL], what);
    assert.ok(sheet.includes(ONE), what);
    assert.doesNotMatch(sheet, /if they run at the same time|for each charge if one after another/, what);
    for (const kind of ['short', 'full'])
      assert.doesNotMatch(await said(kind, s), /same for each charge/i, kind + ' ' + what);
  }
  /* Two of them keep both columns. */
  const two = M.caseView(state([mk(1716), mk(2657)], { prs: '0' })).totals.rows.find(r => r.key === 'range');
  assert.deepEqual([two.together, two.apart], [ALL, 'The same for each charge']);
});
test('nothing the client should know is cut from the sheet, and a term is explained only where it is used', async () => {
  const T = await server.ssrLoadModule('/src/app/plain.js'),
    flat = t => t.replace(/[\s\u00a0]+/g, ' ');
  for (const charges of [
    [mk(1944), mk(1761)],
    [mk(byCite('3121(a)(1)'))],
    [mk(2031)],
    [mk(1527)],
    [mk(byCite('2702(a)(1)', /cause/)), mk(443)],
  ])
    for (const profile of [
      {},
      { cdl: true, gun: true, family: true, licensed: true, boards: ['nursing', 'job:transport', 'job:rideshare'] },
    ]) {
      const s = state(charges, { profile }),
        { groups, help } = T.clientLines(M.caseView(s), profile),
        words = flat(await said('client', s)),
        lines = [...groups.flatMap(g => g.rows), ...help];
      assert.ok(lines.length > 4);
      lines.forEach(r =>
        assert.ok(words.includes(flat(r.text).slice(1).replace(/\.$/, '')), 'not on the sheet: ' + r.text),
      );
      assert.doesNotMatch(words, /There are more/);
      const body = words.split('Words used here')[0];
      T.wordsFor(body).forEach(t => assert.ok(words.includes(flat(t)), t));
      assert.equal(/Words used here/.test(words), T.wordsFor(body).length > 0);
    }
});
test('two DUI counts: the reports give the reason with its authority, and the client reads it plainly', async () => {
  const dui = (sub, event) => mk(byCite('75 Pa.C.S. § 3802' + sub, /1st off/), event && { event }),
    pair = (p, q, event) => state([dui(p, event), dui(q, event)]);
  /* An open pair, and nobody has said whether it was one drive. Changed December 27, 2026, finding D14 and decision B04: these sentences counted one sentence until somebody spoke up. */
  const s = state([dui('(a)(1)'), dui('(c)'), mk(byCite('3929(a)(1)', />\$1,000/))]);
  for (const k of ['short', 'full'])
    assert.match(
      await said(k, s),
      /Whether charges 1 and 2 came from one drive was not entered, so the totals count a sentence on each and also show one sentence for both\. Even then, whether two such counts merge is not settled\. .*Commonwealth v\. McCoy, 895 A\.2d 18, 25–27 \(Pa\. Super\. 2006\), aff’d on other grounds, 975 A\.2d 586 \(Pa\. 2009\)\. McCoy did not apply/,
    );
  const words = await said('client', s);
  assert.match(
    words,
    /Charges 1 and 2 are both counted here\. If they came from one drive, a judge may be able to give only one sentence\. Ask your lawyer\./,
  );
  assert.doesNotMatch(words, /Commonwealth v\./);
  /* A settled pair from one drive: the client reads no doubt that the law does not have. */
  assert.match(
    await said('client', pair('(a)(1)', '(a)(1)', 'A')),
    /Charge 2 is not counted, because one drive normally brings one sentence for driving under the influence\./,
  );
  /* Both sides of an open pair are printed for the lawyer. */
  for (const k of ['short', 'full'])
    assert.match(
      await said(k, pair('(a)(1)', '(d)(2)')),
      /For two: 42 Pa\.C\.S\. § 9765.*Edwards.*Pascoe.*For one sentence: .*McCurdy/,
    );
  assert.match(
    await said('client', pair('(a)(1)', '(d)(2)', 'A')),
    /Charges 1 and 2 came from one drive\. That alone does not make them one sentence, so both are counted here\. A judge may be able to give only one\. Ask your lawyer\./,
  );
  /* A decision for that pair: one sentence first, and the client reads what else may happen. The lawyer is asked to confirm this merger, so the client reads that too. */
  assert.match(
    await said('client', pair('(a)(1)', '(c)', 'A')),
    /Charges 1 and 2 came from one drive and are counted as one sentence here\. Your lawyer still has to confirm this\. A judge may be able to give a separate sentence on each\./,
  );
  /* A sentence of its own on each, as the lawyer entered it, or part of a crash. */
  const own = state([{ ...mk(1927, { event: 'A' }), outcome: 'own' }, mk(2107, { event: 'A' })]);
  assert.match(
    await said('client', own),
    /Charges 1 and 2 are both counted here\. If they came from one drive, a judge may be able to give only one sentence\. Ask your lawyer\./,
  );
  assert.match(
    await said('short', own),
    /Charges 1 and 2 each carry a sentence of their own, as entered\. From one drive, whether they merge is not settled\./,
  );
  assert.match(
    await said('client', state([mk(1777), mk(1778)])),
    /Charges 1 and 2 are both counted here\. One crash normally brings one sentence for leaving the scene\. Tell your lawyer if they came from one crash\./,
  );
  assert.match(
    await said('client', state([mk(1927), mk(1773)])),
    /Charges 1 and 2 are both counted here\. If both came from one crash, driving under the influence is part of charge 2 and brings no sentence of its own\. Tell your lawyer if it was one crash\./,
  );
});
test('without a prior record score the pages say so and print no range', async () => {
  const s = state([mk(byCite('2702(a)(1)', /cause/))], { prs: null });
  assert.match(await said('short', s), /No prior record score chosen/);
  const words = await said('client', s);
  assert.match(words, /has not entered a prior record score yet/);
  assert.doesNotMatch(words, /What the guidelines suggest|Choose/);
});
test('the short report carries every note that changes a figure, and the authority its headline names', async () => {
  const s = state([mk(2605)]),
    v = M.caseView(s).live[0],
    keys = M.notesFor(v).filter(n => n.key),
    words = await said('short', s);
  assert.ok(keys.length > 0);
  keys.forEach(n => assert.ok(words.includes(n.text.slice(0, 60)), n.text.slice(0, 80)));
  assert.match(
    await said('short', state([mk(byCite('2702(a)(1)', /cause/))])),
    /Pennsylvania and federal bans; no license to carry 18 Pa\.C\.S\. § 6105/,
  );
});
test('the full report names every board, once to a rule, with what stands behind the figures', async () => {
  const words = await said('full', state([mk(byCite('2702(a)(1)', /cause/))])),
    part = words.slice(words.indexOf('Boards with a rule on this charge'), words.lastIndexOf('Work and public office'));
  assert.match(words, /Statutes behind the figures: 18 Pa\.C\.S\. §/);
  const lists = [...part.matchAll(/Boards ([A-Z][^.]+)\./g)].map(m => m[1].split('; '));
  lists.forEach(l => assert.equal(new Set(l).size, l.length));
  assert.deepEqual([...new Set(lists.flat())].sort(), boards.map(b => M.boardName(b.slug)).sort());
});
test('other licenses and jobs print in brief until one is chosen, and then in full', async () => {
  const id = byCite('2702(a)(1)', /cause/),
    rule = rules => rules.find(m => m.rule.subject === 'rideshare').rule,
    r = rule(M.charge(mk(id), '1').consequences),
    flat = t => t.replace(/[\s\u00a0]+/g, ' ');
  const plain = flat(await said('full', state([mk(id)]))),
    own = flat(await said('full', state([mk(id)], { profile: { licensed: true, boards: ['job:rideshare'] } })));
  assert.match(plain, /Licenses and jobs with a rule on this charge/);
  assert.match(plain, /Ride-share driving: /);
  assert.ok(!plain.includes(flat(r.text).slice(0, 80)), 'an unchosen job prints its whole rule');
  assert.match(own, /Other licenses and jobs with a rule on this charge/);
  assert.ok(own.includes(flat(r.text).slice(0, 80)), 'a chosen job prints in brief');
  assert.doesNotMatch(own, /Ride-share driving: /);
  const client = flat(
    await said('client', state([mk(id)], { profile: { licensed: true, boards: ['job:rideshare', 'nursing'] } })),
  );
  assert.match(client, /Ride-share driving /);
  assert.match(client, /Your license: nursing/);
  assert.doesNotMatch(client, /Licenses and jobs A state license/);
  assert.match(
    flat(await said('client', state([mk(id)]))),
    /Licenses and jobs A state license, such as nursing or real estate, can be affected\./,
  );
});
test('a file name says TEST, the side, the kind and the time, and nothing that was typed', () => {
  const at = new Date(2026, 11, 5, 4, 3, 2);
  for (const label of ['José Ñandú / Łódź', '—', 'A'.repeat(39) + ' B', '']) {
    const c = state([mk(595)], { label }),
      name = kind => outputOf(kind, c, M.caseView(c), at).file;
    assert.equal(name('client'), 'TEST_Colloquy_As-charged_Client-summary_v20261205-040302.pdf');
    assert.equal(name('short'), 'TEST_Colloquy_As-charged_Short-report_v20261205-040302.pdf');
    assert.equal(name('full'), 'TEST_Colloquy_As-charged_Full-report_v20261205-040302.pdf');
  }
});
/* a spread of the whole list, two or three to a case, with the facts switched on where they fit */
const spread = Array.from({ length: 24 }, (_, i) => list[Math.floor((i * list.length) / 24)]);
for (let i = 0; i < 24; i += 6)
  test(`a spread of the list, part ${i / 6 + 1}`, async () => {
    for (let j = i; j < i + 6; j += 2)
      for (const k of ['short', 'full', 'client'])
        await check(
          k,
          state([mk(spread[j].id), mk(spread[j + 1].id, { inchoate: true }), mk(spread[(j + 9) % 24].id)], {
            profile: j % 4 ? full : {},
            prs: String(j % 5),
          }),
        );
  });
test('a job nobody chose still shows why, how long and what relief there is', async () => {
  const full = async (id, f, profile = {}) => said('full', state([mk(id, f)], { profile })),
    burglary = await full(395, { inchoate: true });
  assert.match(
    burglary,
    /Ride-share driving: no ride-share driving for ten years after burglary or robbery[^§]*does not mention an attempt, solicitation or conspiracy/,
  );
  assert.match(await full(byCite('3921(a)', /F-3|/)), /Banking: [\s\S]*Relief: /);
  /* A choice kept from before the switch was turned off shapes nothing. */
  assert.doesNotMatch(
    await full(byCite('3502(a)(1)'), {}, { licensed: false, boards: ['job:rideshare'] }),
    /Other licenses and jobs/,
  );
  assert.match(
    await full(byCite('3502(a)(1)'), {}, { licensed: true, boards: ['job:rideshare'] }),
    /Other licenses and jobs/,
  );
});
test('nothing is answered for the defendant when no charge was looked up', async () => {
  const s = state([], { profile: { gun: true, licensed: true, boards: ['nursing', 'job:rideshare'] } });
  s.charges = [{ uid: 'u', spec: { omni: 6 }, facts: M.blankFactsOf(), own: null }];
  for (const k of ['short', 'full']) assert.doesNotMatch(await said(k, s), /For this defendant|Not on this board/);
});
test('the client is told about a license or job that no rule reaches', async () => {
  const words = profile => said('client', state([mk(byCite('2701(a)(1)'))], { profile }));
  let t = await words({ licensed: true, boards: ['job:notary'] });
  assert.match(t, /Notary public No rule was found that ties this charge to your job/);
  assert.doesNotMatch(t, /Your job needs a license/);
  t = await words({ licensed: true, boards: [] });
  assert.match(t, /Licenses and jobs A state license/);
  assert.match(t, /Your job needs a license or background check/);
  assert.doesNotMatch(await words({ licensed: false }), /Your job needs a license/);
  t = await words({ licensed: true, boards: ['job:security'] });
  assert.match(t, /Armed security and detectives/);
});
test('the health care license sentence prints once, whatever the lawyer has said about the client', async () => {
  for (const profile of [
    {},
    { licensed: true, boards: [] },
    { elder: true },
    { licensed: true, boards: ['job:ems'] },
    { licensed: true, boards: ['nursing'] },
    { licensed: true, boards: ['real-estate'] },
  ])
    assert.equal(
      (await said('client', state([mk(byCite('4117(b)(2)'))], { profile }))).split(
        'The prosecutor must report this conviction to your licensing board',
      ).length,
      2,
      JSON.stringify(profile),
    );
});
test('the client is told when a sentence allows no parole', async () => {
  const id = byCite('18 Pa.C.S. § 6121'),
    line = /You cannot be released on parole on this sentence, and the judge cannot give you probation instead/;
  assert.match(await said('client', state([mk(id)])), line);
  assert.match(await said('client', state([mk(byCite('2701(a)(1)')), mk(id)])), /instead \(charge 2\)\./);
  assert.doesNotMatch(await said('client', state([mk(id, { inchoate: true })])), line);
});
test('an offer does not tell the client that property or a lawsuit is safe', async () => {
  const s = state([mk(1527), mk(byCite('3929(a)(1)', />\$1,000/))], { side: 'charged' });
  s.offer = [{ ...mk(byCite('5503(a)(1)')), uid: 'o1' }];
  const t = await said('client', s);
  assert.match(
    t,
    /Still possible if you take the offer – If someone was hurt or lost property because of what you plead to, the judge must still order you to pay for it in full\. – If you regularly use marijuana .*? – The government may still be able to take property tied to the original charges in a separate case\. – You can still be sued over the original charges\. – If you are not a U\.S\. citizen, what you did or admitted can still cause immigration problems/,
  );
  assert.doesNotMatch(
    t.split('What the offer changes')[1].split('Still possible if you take the offer')[0],
    /ask a court to take|store could sue/,
  );
  assert.match(
    await said('short', s),
    /A plea to a different charge does not by itself end these Restitution Owed when .* Property forfeiture Some forfeitures need no conviction\. They turn on what was done or how the property was used\./,
  );
});
const beside = (a, b, o) => {
  const put = l =>
      l.map((c, i) =>
        typeof c === 'number'
          ? { ...mk(c), uid: 'c' + i }
          : { uid: 'c' + i, spec: c, facts: M.blankFactsOf(), own: null },
      ),
    s = state([], { side: 'charged', ...o });
  s.charges = put(a);
  s.offer = put(b);
  return s;
};
test('the client is not told that something ends when a charge in the offer was not checked', async () => {
  let t = await said('client', beside([600], [{ omni: 3 }, 982]));
  assert.match(
    t,
    /Charge 1 of the offer was entered by grade only, so its other effects were not checked\. Anything listed for the original charge could still apply because of it\. Ask your lawyer\./,
  );
  assert.doesNotMatch(t, /Listed now, but not if you take the offer|The rest of this list stays the same/);
  t = await said('client', beside([600, { omni: 6 }], [1503]));
  assert.match(
    t,
    /Charge 2 as filed was entered by grade only, so its other effects were not checked\. Listed now, but not if you take the offer/,
  );
  assert.match(t, /Listed for the offer/);
  assert.doesNotMatch(t, /Listed only if you take the offer/);
  for (const k of ['short', 'full']) {
    t = await said(k, beside([600], [{ omni: 3 }, 982]));
    assert.match(
      t,
      /In the offer, charge 1 was chosen by grade or score and not checked, so nothing can be shown as ended\. As charged Offer, charge 2 only/,
    );
    assert.doesNotMatch(t, /Not listed with the offer:/);
  }
});
test('every report says when a side of the comparison brings no conviction', async () => {
  const s = beside([1503], [1503]);
  s.offer[0].outcome = 'withdrawn';
  for (const k of ['short', 'full'])
    assert.match(await said(k, s), /What the offer changes No charge in the offer would bring a conviction\./);
  assert.match(
    await said('client', s),
    /What the offer changes No charge in the offer would bring a conviction, so nothing is compared here\. Ask your lawyer\./,
  );
  assert.match(
    await said('client', beside([1503], [])),
    /What the offer changes The charges in the offer have not been entered yet\. Ask your lawyer\./,
  );
  const t = beside([1503], [1503]);
  t.charges[0].outcome = 'withdrawn';
  assert.match(
    await said('client', t),
    /Every charge as filed ended without a conviction, so nothing is compared here\. Ask your lawyer\./,
  );
  t.offer[0].outcome = 'withdrawn';
  assert.match(
    await said('client', t),
    /No charge on either side would bring a conviction, so nothing is compared here\. Ask your lawyer\./,
  );
});
test('the client reads what a refusal, a school job and a flying certificate still face', async () => {
  const pilot = { licensed: true, boards: ['job:pilot'] };
  let t = await said('client', beside([1944], [982], { profile: pilot }));
  const still = t.split('Still possible if you take the offer')[1];
  assert.match(
    still,
    /If you refused a breath or blood test, your license, even a commercial one, can still be suspended for that, whatever you plead to\./,
  );
  assert.match(still, /you must report that to the FAA within 60 days, whatever you plead to\./);
  assert.doesNotMatch(await said('client', beside([1944], [982])), /FAA/);
  const gone = t.split('Listed now, but not if you take the offer')[1].split('Listed only if you take the offer')[0];
  assert.doesNotMatch(gone, /pay for it in full|sued|report .* FAA/);
  assert.match(
    await said('client', beside([1139], [982], { profile: { children: true } })),
    /Still possible if you take the offer .*(teach|school|educator)/i,
  );
  t = await said('client', beside([1944], [1927], { prs: '3' }));
  assert.match(t, /6 months With 1–3 months of strict conditions, such as house arrest\./);
});
test('the lawyer’s table names what the offer still brings in other words', async () => {
  for (const k of ['short', 'full']) {
    assert.match(
      await said(k, beside([1503], [430])),
      /Still applies with the offer: No license to carry \(maximum over one year\)\./,
    );
    assert.match(
      await said(k, beside([98], [430])),
      /Can still apply with the offer: Pennsylvania firearm ban on a second felony theft conviction;/,
    );
  }
  assert.match(
    (await said('client', beside([1527], [1503]))).split('Would apply with or without the offer')[1],
    /^ – You cannot have a license to carry a gun\./,
  );
});
test('every report counts the suspensions that come once for each conviction', async () => {
  const s = beside([1775, 1776], [1775]);
  for (const k of ['short', 'full']) {
    const t = await said(k, s);
    assert.match(t, /Number changes: 1-year license suspension \(2 as charged, 1 with the offer\)\./);
    assert.match(await said(k, { ...s, offer: null }), /1-year license suspension, for each of 2 convictions/);
  }
  assert.match(
    (await said('client', s)).split('Different with the offer')[1],
    /Your license is suspended for 1 year for each conviction, .*? With the offer, that is 1 conviction instead of 2\./,
  );
});
test('the full report says which charge a rule comes from and which one brings it', async () => {
  /* 986 is loitering at night, § 5506, always a third-degree misdemeanor. */
  const t = await said('full', { ...beside([98, 986], []), offer: null });
  assert.match(t, /Another conviction here bars sealing this record by waiting/);
  assert.match(t, /Charge 2, because of charge 1/);
  const c = await said('client', { ...beside([98, 986], []), offer: null });
  assert.match(c, /Another conviction here keeps this record from being sealed by waiting\./);
  assert.doesNotMatch(c, /could be sealed automatically/);
});
test('a short report never spends a page on a line or two', async () => {
  /* Page one holds the answer with its authority, and the rules and the overview come behind it (item 18 of the review of December 24, 2026). So a second page is the rule. It carries a real part of the report: at least eight lines, and never fewer than three rows of the overview. */
  let ran = 0;
  for (const [id, o] of [
    [1927, { prs: '0', profile: { cdl: true } }],
    [192],
    [240],
    [336],
    [2690],
    [1392],
    [1970],
    [2186],
    [2258],
    [1970, { profile: full }],
    [2114, { prs: '4' }],
    [982],
    [85, { prs: '0' }],
  ]) {
    const n = (await check('short', state([mk(id)], o))).pages,
      on = p => calls.filter(c => c.page === p && c.y > 50 && c.y < 745),
      where = 'line ' + id + ', page ' + n;
    assert.ok(
      on(1).some(c => /^Authority: /.test(c.s)),
      where + ': the authority is not on page one',
    );
    if (n < 2) continue;
    ran++;
    assert.ok(new Set(on(n).map(c => Math.round(c.y))).size >= 8, where + ' holds a few lines only');
    assert.ok(on(n).filter(c => c.x === 54 && c.h === 9.5).length >= 3, where);
  }
  assert.ok(ran > 3);
});
test('no page of a short report holds the heading of the appendix and nothing else', async () => {
  const twelve = [98, 85, 1104, 2034, 595, 1586, 25, 129, 430, 596, 123, 286].map(id => mk(id)),
    o = { prs: '2', dates: { offense: '2026-03-01' } };
  let whole = 0;
  for (const s of [
    state(twelve, { ...o, side: 'offer', offer: twelve.slice(0, 8).map((x, i) => ({ ...x, uid: 'o' + i })) }),
    state(twelve, o),
    state(twelve.slice(0, 3), o),
  ]) {
    const { pages } = await check('short', s),
      on = p => calls.filter(c => c.page === p && c.y > 50 && c.y < 745),
      at = Array.from({ length: pages }, (_, i) => i + 1).find(p =>
        calls.some(c => c.page === p && c.y === 47 && c.s === 'Appendix'),
      );
    assert.ok(at > 1, 'the head of a page names the appendix');
    for (let p = 1; p <= pages; p++) assert.ok(new Set(on(p).map(c => c.y)).size >= 5, `page ${p} of ${pages}`);
    if (on(at).some(c => c.s === 'Appendix')) whole++;
  }
  assert.ok(whole > 0, 'the heading stands nowhere');
});
test('a comparison that runs onto another page names its two columns there', async () => {
  let turned = 0;
  const pairs = [
    [
      [98, 982, 1503],
      [430, 982],
    ],
    [[1527, 1503], [1503]],
    [
      [414, 88, 600],
      [430, 982],
    ],
    [[298, 287], [982]],
    [[2034, 2674, 1762], [1927]],
    [
      [98, { omni: 4 }, 982],
      [430, 982],
    ],
    [
      [262, 265, 287],
      [298, 982],
    ],
  ];
  for (const [a, b] of pairs)
    for (const kind of ['short', 'full', 'client'])
      for (const prs of ['0', '4', null]) {
        await check(kind, { ...beside(a, b), prs });
        const size = kind === 'client' ? 13 : 14,
          at = calls.findIndex(c => c.h === size && c.s === 'What the offer changes');
        assert.ok(at > 0);
        const named = new Set(),
          pages = new Set();
        for (const c of calls.slice(at + 1)) {
          if (/^A plea to a different charge/.test(c.s) || c.h === 11.5 || c.h === size) break;
          if (Math.abs(c.h - 8.5) < 0.01 && /^As charged/.test(c.s)) named.add(c.page);
          if (Math.abs(c.h - 9.2) < 0.01 && c.x === 54) {
            pages.add(c.page);
            assert.ok(
              named.has(c.page),
              kind + ' ' + JSON.stringify([a, b]) + ': no column names above “' + c.s + '” on page ' + c.page,
            );
          }
        }
        turned += pages.size - 1;
      }
  assert.ok(turned > 20, 'too few tables turned a page: ' + turned);
});
test('the client reads what may help with the offer, in the offer’s own words', async () => {
  const at = async (a, b) =>
    ((await said('client', beside(a, b))).split('What may help with the offer')[1] || '')
      .split(
        /Still possible if you take the offer|Would apply with or without the offer|A consequence that is not listed/,
      )[0]
      .trim();
  assert.match(
    await at([98, 982], [430, 982]),
    /^– Charge 1 of the offer: after 10 years with no new conviction .* – Charge 2 of the offer: another conviction here keeps this record from being sealed automatically\. After 7 years .* you could ask the court to seal it\. You must first pay restitution and the fee\. Some other convictions can block it\.$/,
  );
  /* § 5503 is a third-degree misdemeanor or a summary offense. The 7 years are the misdemeanor's, and a summary offense has a path of its own after 5, so each says which grade it is for. */
  assert.match(
    await at([430], [982]),
    /^– If this is graded as a third-degree misdemeanor, after 7 years with no new conviction .* sealed automatically.* – If this is graded as a summary offense, .* after 5 years/,
  );
  assert.match(await at([982], [600]), /^– After 7 years .* you could ask the court to seal this record\./);
  /* Nothing is promised when the offer adds nothing, bars sealing, or holds a charge that was not checked. */
  for (const [a, b] of [
    [[430], [430]],
    [[430], [98]],
    [[98], [{ omni: 3 }, 982]],
  ])
    assert.equal(await at(a, b), '');
  /* Each record keeps its own line, on the list and in the comparison, and the comparison says which charge it is about. */
  const two = await said('client', beside([98, 982], [430, 982])),
    gone = two.split('Listed now, but not if you take the offer')[1].split('Different with the offer')[0],
    rest = two.split('What else a conviction could change')[1];
  assert.match(gone, /Charge 1 as filed: this conviction cannot be sealed by waiting\./);
  assert.match(gone, /Charge 2 as filed: another conviction here keeps this record from being sealed by waiting\./);
  assert.equal(gone.split('be sealed').length + gone.split('being sealed').length, 4);
  assert.match(
    rest,
    /This conviction cannot be sealed by waiting\. .* \(charge 1\)\..*Another conviction here keeps this record from being sealed by waiting\. .* \(charge 2\)\./,
  );
  /* The bar on charge 2 is not said to end where the offer leaves no record that can be sealed. */
  {
    const t = (await said('client', beside([1378, 430], [98]))).split('Listed now, but not if you take the offer')[1],
      [gone, more] = t.split('Listed only if you take the offer');
    assert.doesNotMatch(gone, /keeps this record from being sealed/);
    assert.match(more, /This conviction cannot be sealed by waiting\./i);
  }
  /* A bar that the offer lifts or adds on a count that stays is said on both reports, by its charge. */
  for (const [a, b, client, lawyer] of [
    [
      [414, 543],
      [102, 543],
      /Charge 2 as filed: another conviction here keeps this record from being sealed by waiting\./,
      /Another conviction here bars sealing this record by waiting/,
    ],
    [
      [102, 543],
      [414, 543],
      /Charge 2 of the offer: another conviction here keeps this record from being sealed by waiting\./,
      /Another conviction here bars sealing this record by waiting/,
    ],
  ]) {
    const o = beside(a, b);
    assert.match(await said('client', o), client);
    assert.match(await said('full', o), lawyer);
  }
});
test('a forfeiture that needs a conviction is not listed as ended beside one that does not', async () => {
  const t = (await said('client', beside([212], [1034]))).split('What the offer changes')[1],
    gone = t.split('Listed now, but not if you take the offer')[1].split('Listed only if you take the offer')[0];
  assert.match(gone, /register as a sex offender/);
  assert.doesNotMatch(gone, /government (can|could|may)|take property|forfeit/i);
  assert.match(t, /The government may still be able to take property tied to the original charge in a separate case\./);
});
test('the client sees the date an offense listing ends', async () => {
  const t = await said('client', beside([1762], [212]));
  assert.match(
    t,
    /These figures are for an offense on or before September 15, 2025\. The law is different for a later one\. Ask your lawyer\./,
  );
  assert.match(t, /Offer: .*, for offenses through February 11, 2024\./);
  assert.doesNotMatch(await said('client', state([mk(1503)])), /on or before/);
});
test('a rule for every health license prints under each health board the client holds', async () => {
  const t = await said(
      'client',
      state([mk(2469)], { profile: { licensed: true, boards: ['nursing', 'pharmacy', 'veterinary', 'job:ems'] } }),
    ),
    part = n => t.split(n)[1].split(/Your license: |EMS certification/)[0];
  for (const n of ['Your license: nursing', 'Your license: pharmacy'])
    assert.match(part(n), /The prosecutor must report this conviction to your licensing board/);
  assert.match(part('Your license: veterinary medicine'), /not on this board’s list/);
  assert.doesNotMatch(part('Your license: veterinary medicine'), /prosecutor must report/);
});
test('the convictions that bar sealing print as a list under the condition', async () => {
  const s = state([mk(982)]),
    full = await said('full', s),
    part = full.slice(full.lastIndexOf('Record can seal automatically after 7 years'));
  /* The line can also be a summary offense, which has its own 5-year path, so the condition starts with the grade. */
  assert.match(
    part,
    /Applies if The offense is a third-degree misdemeanor, and there is no conviction in the waiting period .* and no other conviction bars it\. Bars the 7-year automatic path for good: a felony \(a § 780-113 drug felony only if .*\. Bars automatic sealing of this record: a conviction in the same case for an offense punishable by 5 years or more .*\. Bars a petition for good: murder, .*\. Bars a petition for 15 years: .*\. Bars a petition for 10 years: any two offenses punishable by more than 2 years\. How to count: .*\. A § 780-113 record: whether the same-case bar reaches it is not settled, § 9122\.3\(b\)\. /,
  );
  /* A rule on an open question of law prints its conditions too, so that the question does not hide them [R29, R30]. */
  for (const r of rules.filter(r => r.bars.length)) {
    assert.ok(['depends', 'review'].includes(r.status) && r.needs, r.id);
    r.bars.flat().forEach(t => assert.doesNotMatch(t, /[.:]$/, r.id));
  }
});

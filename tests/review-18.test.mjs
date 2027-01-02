/* Item 18 [B02, B03, B05, B06, B07, B08, E12, E13, E14] and the reports of item 22 [E15]. Page one of every report holds the answer and what it rests on, every page says what it is, and the same words can be read as a page with headings and tables.
   The figures were worked out by hand from the printed matrix, 204 Pa. Code § 303a.14, and from 18 Pa.C.S. §§ 1101, 1103, 1104, 75 Pa.C.S. §§ 3803, 3804 and 42 Pa.C.S. § 9714:
   at score 1, OGS 21 (18 and 3 for a weapon used) is 66 to 78 months, OGS 9 is 4 to 7 and OGS 8 is 2 to 5. At score 0, OGS 9 is 3 to 6 and OGS 8 is 1 to 4. */
import { test, assert, M, R, charge, caseOf, pages, flat, server, done } from './review/kit.mjs';
import { pdfText } from './review/pdftext.mjs';
test.after(done);
const AGG = 98, // § 2702(a)(1), F-1, OGS 18
  DUI = 2034, // 75 § 3802(c), second offense, M-1, OGS 9
  THEFT = 430, // § 3921(a), F-3, OGS 8
  RETAIL = 595, // § 3929(a)(1), F-3, OGS 7
  KINDS = ['short', 'full', 'client'],
  LAWYER = ['short', 'full'];
/* Three counts as filed and an offer that drops the first. Each count keeps the number it was filed under. */
const three = (o = {}, dui = {}) =>
    caseOf([charge(AGG, { dw: 'used' }, { n: 1 }), charge(DUI, {}, { n: 2, ...dui }), charge(THEFT, {}, { n: 3 })], {
      offer: [charge(DUI, {}, { n: 2, uid: 'o1' }), charge(THEFT, {}, { n: 3, uid: 'o2' })],
      ...o,
    }),
  offer = (o = {}) => three({ side: 'offer', ...o }),
  build = (kind, c) => R.buildReport(kind, c, M.caseView(c)),
  first = async (kind, c) => (await pages(kind, c))[0],
  /* The words of an element of the reading view, with everything inside it. */
  words = n => flat([n.text, ...(n.kids || []).map(words)].filter(Boolean).join(' ')),
  every = (nodes, tag) => nodes.flatMap(n => [...(n.tag === tag ? [n] : []), ...every(n.kids || [], tag)]);
/* The table with the answer: column names, and each row as [name, cells…]. */
const answer = async (kind, c) => {
  const doc = await build(kind, c),
    table = every(doc.reading, 'table')[0],
    rows = every([table], 'tr').map(r => r.kids.map(words));
  return { doc, head: rows[0], rows: rows.slice(1) };
};
/* The table behind page one with every other result in full: the rows after its column names. */
const inFull = async (kind, c) => {
  const doc = await build(kind, c),
    table = every(doc.reading, 'table').find(t => /^If one fact changes/.test(words(t.kids[0])));
  return every([table], 'tr')
    .slice(1)
    .map(r => r.kids.map(words));
};
const at = (page, re) => {
  const i = page.search(re);
  assert.ok(i >= 0, `${re} is not on the page: ${page.slice(0, 900)}`);
  return i;
};
const inOrder = (page, list) =>
  list.map(re => at(page, re)).reduce((a, b, i) => (assert.ok(a < b, `${list[i]} comes before ${list[i - 1]}`), b));

/* ---- what this is, on every page ---- */
test('every page of every report says at its top that it is an unofficial test with fictional facts, drafted by AI and not approved, with its side and version', async () => {
  for (const [side, state] of [
    ['As charged', three()],
    ['Offer', offer()],
    ['As charged', caseOf([charge(THEFT)])],
  ])
    for (const kind of KINDS) {
      const doc = await build(kind, state),
        n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        const top = doc.said.filter(t => t.page === i && t.y < 40),
          line = flat(top.map(t => t.s).join(' ')),
          where = `${kind}, ${side}, page ${i}: ${line}`;
        assert.match(line, /unofficial/i, where);
        assert.match(line, /software test/i, where);
        assert.match(line, /fictional facts/i, where);
        assert.match(line, /drafted by AI/i, where);
        assert.match(line, /not approved by an attorney/i, where);
        assert.match(line, new RegExp(`${side}\\b`), where);
        assert.match(line, /version [0-9a-f]{8}/, where);
        if (kind === 'client') assert.match(line, /not for a real client/i, where);
      }
      /* The same in the finished file. */
      const file = pdfText(doc.output('arraybuffer'));
      assert.equal(file.length, n);
      file.forEach((t, i) => assert.match(flat(t), /unofficial software test/i, `${kind}, page ${i + 1} of the file`));
    }
});

/* ---- the lawyer's first page ---- */
test('page one of both lawyer’s reports leads with the side, the original counts, the days and the basis of the score, then the answer, then what is open and the authority', async () => {
  for (const kind of LAWYER) {
    const p = await first(kind, offer());
    inOrder(p, [
      /The offer: charges 2 and 3/,
      /Prior record score 1, assumed/,
      /Do first/,
      /Guideline range for the minimum/,
      /2\. DUI/,
      /3\. Theft by unlawful taking/,
      /Concurrent/,
      /Consecutive/,
      /Do not quote a single total/,
      /Authority/,
    ]);
    assert.match(p, /Charge 1 as filed is not in the offer/);
    for (const day of [/Offense: not entered/, /Plea hearing: not entered/, /Sentencing: not entered/]) {
      assert.match(p, day);
      assert.ok(at(p, day) < at(p, /2\. DUI/), day + ' comes after the counts');
    }
    /* The catalogue comes behind the answer. */
    assert.doesNotMatch(p.slice(0, at(p, /Authority/)), /At a glance|What the offer changes|Firearms \w+ Pennsylvania/);
    const dated = await first(
      kind,
      offer({ prsBasis: 'record', dates: { offense: '2026-08-12', hearing: '2027-01-20', sentencing: '2027-03-01' } }),
    );
    for (const re of [
      /Offense: August 12, 2026/,
      /Plea hearing: January 20, 2027/,
      /Sentencing: March 1, 2027/,
      /Prior record score 1, checked against the record/,
    ])
      assert.match(dated, re);
  }
});
test('the weapon fixture at score 1: each count with its grade, score and finding, then 66 to 78 months together and 72 to 90 in sequence', async () => {
  for (const kind of LAWYER) {
    const { head, rows } = await answer(kind, three()),
      row = re => rows.find(r => re.test(r[0]));
    assert.deepEqual(head.slice(1), ['Guideline range for the minimum', 'Mandatory minimum', 'Maximum', 'Fine']);
    const [a, d, t] = [row(/^1\. Aggravated assault/), row(/^2\. DUI/), row(/^3\. Theft/)];
    for (const [r, who] of [
      [a, [/§ 2702\(a\)\(1\)/, /F-1/, /OGS 21/, /PRS 1/, /[Dd]eadly weapon used, \+3/]],
      [d, [/§ 3802\(c\)/, /M-1/, /OGS 9/, /PRS 1/]],
      [t, [/§ 3921\(a\)/, /F-3/, /OGS 8/, /PRS 1/]],
    ])
      who.forEach(re => assert.match(r[0], re));
    const figures = (r, l) => l.forEach((re, i) => assert.match(r[i + 1], re, r.join(' / ')));
    figures(a, [/^66 to 78 months/, /Depends|None/, /^20 years$/, /^Up to \$25,000$/]);
    figures(d, [/^4 to 7 months/, /^90 days/, /^5 years$/, /^\$1,500 to \$10,000$/]);
    figures(t, [/^2 to 5 months/, /^None found$/, /^7 years$/, /^Up to \$15,000$/]);
    figures(row(/^Concurrent/), [/^66 to 78 months/, /^90 days/, /^20 years$/, /^\$1,500 to \$50,000$/]);
    figures(row(/^Consecutive/), [/^72 to 90 months/, /^90 days/, /^32 years$/, /^\$1,500 to \$50,000$/]);
    /* All of it is on page one. */
    const p = await first(kind, three());
    for (const re of [/72 to 90 months/, /32 years/, /62 years/, /Do not quote a single total/]) at(p, re);
  }
});
test('only the filed DUI at score 0 gives 71 to 89 months in sequence, and the offer still reads 4 to 7 and 6 to 12', async () => {
  const own = three({}, { own: '0' });
  for (const kind of LAWYER) {
    const { rows } = await answer(kind, own),
      row = re => rows.find(r => re.test(r[0]));
    assert.match(row(/^2\. DUI/)[1], /^3 to 6 months/);
    assert.match(row(/^2\. DUI/)[0], /PRS 0/);
    assert.match(row(/^3\. Theft/)[1], /^2 to 5 months/);
    assert.match(row(/^Concurrent/)[1], /^66 to 78 months/);
    assert.match(row(/^Consecutive/)[1], /^71 to 89 months/);
    assert.match(await first(kind, own), /charge 2 scored at 0/);
    const plea = (await answer(kind, { ...own, side: 'offer' })).rows;
    assert.match(plea.find(r => /^Concurrent/.test(r[0]))[1], /^4 to 7 months/);
    assert.match(plea.find(r => /^Consecutive/.test(r[0]))[1], /^6 to 12 months/);
  }
});
test('the two-count offer: 4 to 7 together, 6 to 12 in sequence, 7 and 12 years, 90 days, $1,500 to $25,000, and nothing of the charge that was dropped', async () => {
  for (const kind of LAWYER) {
    const { rows } = await answer(kind, offer()),
      row = re => rows.find(r => re.test(r[0]));
    assert.deepEqual(
      [/^Concurrent/, /^Consecutive/].map(re =>
        row(re)
          .slice(1)
          .map(x => x.replace(/ \(.*| or .*restrictive.*/, '')),
      ),
      [
        ['4 to 7 months', '90 days', '7 years', '$1,500 to $25,000'],
        ['6 to 12 months', '90 days', '12 years', '$1,500 to $25,000'],
      ],
    );
    assert.ok(!rows.some(r => /Aggravated|§ 9714|§ 9718/.test(r.join(' '))));
    const p = await first(kind, offer());
    assert.doesNotMatch(p, /66 to 78|72 to 90|weapon used|OGS 21/);
    assert.match(p, /gain/);
  }
});
test('each other result keeps its own four figures on its own lines', async () => {
  /* Corrected by hand on December 27, 2026, for finding P02: page one is a bench sheet that names each open fact, and the table with the four figures of each result stands whole behind it. The figures are the same. */
  for (const kind of LAWYER) {
    const rows = await inFull(kind, offer()),
      n = rows.findIndex(r => /earlier § 3802\(h\)\(1\) conviction/.test(r.join(' '))),
      h1 = rows[n].concat(/^Consecutive/.test(rows[n + 1][0]) ? rows[n + 1] : []).join(' | ');
    /* § 3804(c.2): the DUI then runs after any other sentence, so both columns read the same: 7 and 7 years, 16 to 22 and 2 to 5 months. */
    for (const re of [/18 to 27 months/, /1 year\b/, /14 years/, /\$2,500 to \$30,000/]) assert.match(h1, re);
    assert.doesNotMatch(h1, /90 days|12 years|\$1,500/);
    const all = await inFull(kind, three()),
      i = all.findIndex(r => /two or more earlier crimes of violence/.test(r.join(' '))),
      two = [all[i], all[i + 1]];
    /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum now reads “or more”, because it is no limit. */
    assert.match(two[0].join(' | '), /25 years \| 50 years or more/);
    assert.match(two[1].join(' | '), /25 years plus 90 days \| 62 years or more/);
  }
});
test('one charge: the results stand right under it, and there is no second table of totals', async () => {
  for (const kind of LAWYER) {
    const { rows } = await answer(kind, caseOf([charge(THEFT)], { prs: '0' }));
    assert.match(rows[0][0], /Theft by unlawful taking/);
    assert.deepEqual(
      rows[0].slice(1).map(x => x.replace(/ or .*restrictive.*/, '')),
      ['1 to 4 months', 'None found', '7 years', 'Up to $15,000'],
    );
    /* What is open stands between the ordinary figures and the other results. */
    assert.match(rows[1][0], /^Unresolved\. Do not quote these figures as final\./);
    assert.match(rows[2].join(' | '), /proven gain.*Up to twice the gain/i);
    assert.ok(!rows.some(r => /^Con(current|secutive)/.test(r[0])));
  }
});
test('at score 0 the theft reads 1 to 4 months, and 42 months stands only behind the answer, with its reason', async () => {
  for (const kind of LAWYER) {
    const all = flat((await pages(kind, caseOf([charge(THEFT)], { prs: '0' }))).join(' ')),
      limit = all.search(/42 months/);
    assert.ok(limit > at(all, /Authority/), kind + ': 42 months competes with the answer');
    assert.match(all, /Why the minimum cannot exceed 42 months/);
    assert.match(all.slice(limit), /half of the 7-year maximum|half of the maximum/);
    assert.doesNotMatch(all, /the highest minimum/);
  }
});
test('the page says that no single total may be quoted while a fact is open, names the facts, and stops saying so when nothing is open', async () => {
  for (const kind of LAWYER) {
    /* Corrected by hand on December 27, 2026, for finding P02: what has to be checked stands above the first figure, and the warning stays right under the totals. Both are on page one. */
    const p = await first(kind, three()),
      open = p.slice(0, at(p, /Do not quote a single total/) + 900);
    assert.ok(at(p, /No final total until the records below are checked/) < at(p, /Guideline range for the minimum/));
    for (const re of [
      /prior record score/i,
      /crime of violence/i,
      /victim’s age/i,
      /earlier DUI/i,
      /gain/i,
      /deadly weapon/i,
    ])
      assert.match(open, re, `${kind}: ${re}`);
    const known = caseOf([charge(RETAIL, { dw: 'no', dv: 'no', school: 'no', gang: 'no', gainStatus: 'none' })], {
        prsBasis: 'record',
        dates: { offense: '2026-08-12', hearing: '2026-12-30', sentencing: '2027-03-01' },
      }),
      q = await first(kind, known);
    assert.doesNotMatch(q, /Do not quote/, kind + ': ' + q);
  }
});
test('an older, a merged and an ended count keep their place and say why they have no figure in the totals', async () => {
  const c = three();
  c.charges[1] = { ...c.charges[1], outcome: 'merged' };
  c.charges[2] = { ...c.charges[2], outcome: 'withdrawn' };
  for (const kind of LAWYER) {
    const { rows } = await answer(kind, c),
      p = await first(kind, c);
    assert.match(p, /Merged for sentencing/i);
    assert.match(p, /Withdrawn or dismissed: charge 3/);
    assert.ok(!rows.some(r => /^3\. Theft/.test(r[0])));
    assert.match(rows.find(r => /^2\. DUI/.test(r[0]))[0], /not (?:added|in the totals)/i);
  }
});

/* ---- the client's first page ---- */
test('the client’s first page: what to do today, then the questions that cannot wait, then the pause before signing, then the numbers, and general advice only behind them', async () => {
  for (const c of [three(), offer()]) {
    const l = await pages('client', c),
      p = l[0],
      all = flat(l.join(' '));
    inOrder(p, [/Do this first/, /72 hours/, /Tell your lawyer today/, /Before you sign/, /The numbers in short/]);
    assert.ok(all.search(/This sheet lists what the law allows/) > all.search(/The numbers in short/));
    /* Corrected by hand on December 27, 2026, for accepted decisions A01 and A07. The figures and what they assume belong on page one, so the boxes stand right behind it and page one names the questions with a time limit. Citizenship is no question any more: the same reminder stands on every sheet, so the page tells nobody what was answered. */
    const box = l.findIndex(t => /Tell your lawyer today if any of these is true (?!Colloquy|DEMO)/.test(t)),
      ask = l[box].slice(at(l[box], /Tell your lawyer today if any of these is true (?!Colloquy|DEMO)/));
    assert.ok(box <= 1, 'the questions stand on the first two pages');
    for (const re of [
      /guns?/i,
      /ammunition/i,
      /protection order/i,
      /bail/i,
      /custody/i,
      /commercial/i,
      /earlier (?:conviction|case|plea)/i,
      /ARD|diversion/i,
      /license/i,
    ])
      assert.match(ask, re);
    for (const re of [/protection order/, /bail/, /custody/, /earlier (?:case|conviction)/, /ARD/, /24 hours/])
      assert.match(p.slice(at(p, /Tell your lawyer today/), at(p, /Before you sign/)), re);
    assert.match(p, /Speak privately with your lawyer about immigration before any plea/);
    assert.doesNotMatch(all, /You are not a U\.S\. citizen/);
    assert.match(all, /[Ww]ork or volunteer with children/);
    const sign = p.slice(at(p, /Before you sign/), at(p, /The numbers in short/));
    for (const re of [
      /different/,
      /stop|pause/i,
      /[Kk]eep following every/,
      /until your lawyer/,
      /[Bb]ring/,
      /admit/,
      /job/,
      /family/,
      /stay in the (?:country|United States)/,
    ])
      assert.match(sign, re);
    /* What was asked is not asked again at the end. */
    for (const s of ['You have a custody case or a custody order.', 'You drive for work or have a commercial license.'])
      assert.equal(all.split(s).length, 2, 'asked twice: ' + s);
  }
});
test('on the client’s first page the higher maximum stands beside the ordinary one, and 90 days cannot be read as the time to serve', async () => {
  const numbers = async c => {
      const p = await first('client', c);
      return p.slice(at(p, /The numbers in short/));
    },
    filed = await numbers(three()),
    plea = await numbers(offer());
  /* Corrected by hand on December 27, 2026, for accepted decisions A01 and A02: no fixed ceiling of 50 or 62 years, because a term of 25 to 50 years is an example and not a limit; and one sentence on what no figure says (in new words since December 31, 2026) where the page has no room for the longer sentence about the 90 days. */
  for (const re of [
    /20 years/,
    /32 years/,
    /25 to 50 years illustrates one term\. A longer sentence may be possible\./,
  ])
    assert.match(filed, re);
  for (const re of [/7 years/, /12 years/]) assert.match(plea, re);
  assert.doesNotMatch(filed, /62 years/);
  assert.doesNotMatch(plea, /62 years|20 years/);
  for (const t of [filed, plea]) {
    assert.match(t, /90 days/);
    assert.match(
      t,
      /The DUI minimum applies to that charge\. These figures do not say whether you will go to jail, or for how long\./,
    );
    assert.match(t, /still open|not settled|can change/i);
  }
});
test('what the lawyer has answered is not asked again on the client’s first page', async () => {
  const p = await first(
    'client',
    three({ profile: { gun: true, noncitizen: false, family: false, cdl: true, order: false, licensed: false } }),
  );
  const ask = p.slice(at(p, /Tell your lawyer today/), at(p, /Before you sign/));
  assert.doesNotMatch(ask, /citizen|custody case|commercial|protection order/i);
  assert.match(ask, /earlier/i);
});

/* ---- the same words as a page that can be read aloud ---- */
test('the reading view has the words of the PDF in the same order, with one title, headings in steps, column and row names, and links that are named by their citation', async () => {
  const { page } = await server.ssrLoadModule('/src/app/reading.js');
  for (const c of [offer(), three(), caseOf([charge(THEFT)], { prs: '0' })])
    for (const kind of KINDS) {
      const doc = await build(kind, c),
        html = page(doc.reading, { title: 'x' }),
        plain = flat(
          html
            .replace(/^[\s\S]*<main[^>]*>/, '')
            .replace(/<\/main>[\s\S]*$/, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'"),
        ).replace(/ ([.,;:)])/g, '$1');
      assert.match(html, /^<!doctype html>\s*<html lang="en-US">/i);
      assert.match(plain, /unofficial software test/i);
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      const steps = [...html.matchAll(/<h([1-6])\b/g)].map(m => +m[1]);
      steps.reduce((a, b) => (assert.ok(b <= a + 1, `a heading steps from h${a} to h${b}`), b));
      assert.doesNotMatch(html, /<th(?![^>]*scope=)/, 'a table heading without its scope');
      assert.doesNotMatch(html, /undefined|null|NaN/);
      for (const [, href, name] of html.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
        /* December 27, 2026: “At a glance” leads to the parts of the same page, and each part leads back [P03]. Those links are named by the part, and it has to be there (review-50). */
        if (href.startsWith('#')) {
          assert.equal((html.match(new RegExp(`<h2 id="${href.slice(1)}"`, 'g')) || []).length, 1, href);
          continue;
        }
        assert.match(href, /^https:\/\//);
        /* The name says what stands behind it: a section, a rule, a decision or an office with its document. */
        assert.ok(
          name.length > 9 && /\d|[A-Z]\w+,/.test(name) && !/https?:|\b(?:here|link|click)\b/i.test(name),
          'a link is named ' + name,
        );
      }
      /* Every line that was drawn between the page header and the page foot. Lines of one paragraph follow each other. */
      let from = 0;
      const squeeze = s => s.replace(/[\s–•-]+/g, '').toLowerCase(),
        text = squeeze(plain);
      for (const t of doc.said.filter(t => t.y > 50 && t.y < 740)) {
        const s = squeeze(flat(t.s));
        if (s.length < 9) continue;
        const i = text.indexOf(s, 0);
        assert.ok(i >= 0, `${kind}: “${t.s}” of page ${t.page} is not in the reading view`);
        from = Math.max(from, i);
      }
      assert.ok(from > text.length * 0.8);
    }
});
test('the PDF carries the same outline as tags: language, title, reading order, table headings and decoration set apart', async () => {
  for (const kind of KINDS) {
    const doc = await build(kind, offer()),
      raw = Buffer.from(doc.output('arraybuffer')).toString('latin1'),
      n = doc.getNumberOfPages();
    assert.match(raw, /\/Lang \(en-US\)/, kind);
    assert.match(raw, /\/MarkInfo\s*<<\s*\/Marked true\s*>>/, kind);
    assert.match(raw, /\/StructTreeRoot \d+ 0 R/, kind);
    assert.match(raw, /\/DisplayDocTitle true/, kind);
    assert.equal((raw.match(/\/StructParents \d+/g) || []).length, n, kind);
    for (const tag of ['/S /H1', '/S /H2', '/S /P', '/S /Table', '/S /TR', '/S /TH', '/S /TD'])
      assert.ok(raw.includes(tag), `${kind}: no ${tag}`);
    assert.match(raw, /\/Scope \/Column/, kind);
    assert.match(raw, /\/Scope \/Row/, kind);
  }
});
test('nothing in a PDF is drawn outside a tag: text belongs to an element, and lines, bars and page furniture are marked as decoration', async () => {
  const zlib = await import('node:zlib');
  for (const kind of KINDS) {
    const doc = await build(kind, three()),
      raw = Buffer.from(doc.output('arraybuffer')).toString('latin1');
    let streams = 0;
    for (const m of raw.matchAll(/\/Contents (\d+) 0 R/g)) {
      const from = raw.indexOf(`\n${m[1]} 0 obj`),
        at = raw.indexOf('stream', from),
        begin = raw.indexOf('\n', at) + 1,
        size = +/\/Length (\d+)/.exec(raw.slice(from, at))[1],
        body = zlib.inflateSync(Buffer.from(raw.slice(begin, begin + size), 'latin1')).toString('latin1');
      let open = 0;
      streams++;
      for (const line of body.split('\n')) {
        if (/\b(BDC|BMC)$/.test(line.trim())) open++;
        else if (line.trim() === 'EMC') open--;
        else if (/ (?:Tj|re|l|S|f)$|^(?:BT|S|f|B)$/.test(line.trim()))
          assert.ok(open > 0, `${kind}: “${line.trim().slice(0, 60)}” is outside every tag`);
        assert.ok(open >= 0 && open < 2, kind + ': the marks do not match');
      }
      assert.equal(open, 0, kind);
    }
    assert.equal(streams, doc.getNumberOfPages());
  }
});

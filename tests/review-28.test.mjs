/* Item 2 of the repair list of December 26, 2026 [D06, D13]: what a recorded admission does, and what stands first for second-degree murder.
   D06. 42 Pa.C.S. §§ 9714(d), 9718.2(c), read December 27, 2026: the court has the complete record of earlier convictions before it, the person gets a copy, and if either side contests the record the court must hold a hearing and decide by a
   preponderance of the evidence. So no answer in this app proves an earlier conviction, and none of the three answers may move a figure. Each has to say what is left to prove.
   D13. Commonwealth v. Lee, 357 A.3d 356 (Pa. 2026), as Commonwealth v. Collado, 2026 PA Super 269, slip op. 14–16, applies it after the stay of 120 days ran out: no automatic life without parole for second-degree murder. The court
   assesses individual culpability. It can impose life without parole, or a maximum of life with a minimum that it sets. The matrix, 204 Pa. Code § 303a.14, still prints LWOP in row H5. */
import { test, assert, server, M, charge, caseOf, pages, everywhere, nowhere, row, flat, done } from './review/kit.mjs';
const Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs');
test.after(done);
const AGG = 98, // § 2702(a)(1), F-1, 20 years
  THEFT = 430,
  RAPE = 266; // § 3124.2(a.1), listed in § 9799.14, F-3
const prior = (id, kind, convicted, event, more = {}) => ({
    id,
    kind,
    how: 'conviction',
    listed: 'yes',
    offense: +convicted.slice(0, 4) - 1 + '-06-01',
    convicted,
    sentenced: convicted.replace(/-01$/, '-28'),
    confined: 'yes',
    released: +convicted.slice(0, 4) + 2 + '-06-01',
    event,
    ...more,
  }),
  dates = { offense: '2026-03-01' },
  /* Two strikes in order: 25 years. a, b: what the person says to each. */
  two = (a, b, more = {}) =>
    caseOf([charge(AGG), charge(THEFT)], {
      dates,
      history: {
        ...blankHistory(),
        violent: 'some',
        list: [
          prior('p1', 'violent', '2008-04-01', 'A', { admitted: a }),
          prior('p2', 'violent', '2016-04-01', 'B', { admitted: b, strike: 'yes' }),
        ],
        ...more,
      },
    }),
  notes = s => M.caseView(s).views[0].min.notes.map(n => flat(n.text + ' ' + (n.cite || ''))),
  /* Every figure of the case, without the words around it. */
  figures = s => {
    const v = M.caseView(s);
    return JSON.stringify([
      v.totals.rows.map(r => [
        r.key,
        r.both,
        r.together,
        r.apart,
        (r.alts || []).map(a => [a.id, a.status, M.altText(a)]),
      ]),
      v.views.map(x => [
        x.max,
        x.min.text,
        x.fine,
        x.range && x.range.words,
        x.info.branches.map(b => [b.id, b.status]),
      ]),
    ]);
  };

/* ---- D06 ---- */
const YES = /admission recorded for (?:this prior|these priors) only/i,
  NO = /denied|denies/i,
  BLANK = /no answer on whether the person admits/i,
  ALL_FIVE = /identity, conviction, dates, separate transactions and sequence/;
test('D06: no answer on an admission moves a figure, and each of the three says something of its own', () => {
  const said = ['yes', 'no', ''].map(a => two(a, a));
  assert.equal(new Set(said.map(figures)).size, 1, 'the same figures three times');
  assert.match(figures(said[0]), /violent-two","fits","50 years/);
  const [yes, no, blank] = said.map(s => notes(s).join(' | '));
  assert.match(yes, YES);
  assert.match(
    yes,
    /Identify what the record establishes about identity, conviction, dates, separate transactions and sequence\. A note here does not establish a valid admission or waive a jury issue\./,
  );
  assert.doesNotMatch(yes, /denied|denies|no answer/i);
  assert.match(no, NO);
  assert.match(no, ALL_FIVE);
  assert.match(no, /Obtain the record before relying on this increase/);
  assert.match(no, /the court must hold a hearing/);
  assert.match(no, /42 Pa\.C\.S\. § 9714\(d\)/);
  assert.doesNotMatch(no, /admission recorded|no answer/i);
  assert.match(blank, BLANK);
  assert.match(blank, ALL_FIVE);
  assert.match(blank, /Obtain the record before relying on this increase/);
  assert.doesNotMatch(blank, /admission recorded|denied|denies/i);
});
test('D06: an answer belongs to one conviction, and the note names it', () => {
  const said = notes(two('yes', 'no'));
  const of = re => said.filter(t => re.test(t));
  assert.equal(of(YES).length, 1);
  assert.match(of(YES)[0], /^Earlier conviction 1 \(April 1, 2008\)/);
  assert.equal(of(/^Earlier convictions? .*(?:denied|denies)/).length, 1);
  assert.match(of(/^Earlier convictions? .*(?:denied|denies)/)[0], /^Earlier conviction 2 \(April 1, 2016\)/);
  assert.match(notes(two('no', 'no')).join(' | '), /Earlier convictions 1 \(April 1, 2008\) and 2 \(April 1, 2016\)/);
});
test('D06: one earlier conviction alone raises no question of separate transactions or of sequence', () => {
  const s = two('no', '');
  s.history.list = s.history.list.slice(0, 1);
  const said = notes(s).join(' | ');
  assert.match(said, /identity, conviction and dates/);
  assert.doesNotMatch(said, ALL_FIVE);
});
test('D06: a conviction that cannot count is not named, and neither is any once the court has ruled or there is none', () => {
  const s = two('no', 'no');
  s.history.list[1].how = 'vacated';
  assert.doesNotMatch(notes(s).join(' | '), /2016/);
  assert.match(notes(s).join(' | '), /Earlier conviction 1 /);
  for (const more of [{ ruling: { violent: 'two', sexual: '' } }, { violent: 'none' }])
    assert.doesNotMatch(notes(two('no', 'no', more)).join(' | '), /Earlier convictions? \d/, JSON.stringify(more));
});
test('D06: the same for § 9718.2, with its own subsection', () => {
  const s = caseOf([charge(RAPE)], {
      dates: { offense: '2026-10-03' },
      history: {
        ...blankHistory(),
        sexual: 'some',
        list: [prior('s1', 'sexual', '2008-04-01', 'A', { admitted: 'no' })],
      },
    }),
    said = notes(s).join(' | ');
  assert.match(said, /Earlier conviction 1 \(April 1, 2008\).*(?:denied|denies)/);
  assert.match(said, /42 Pa\.C\.S\. § 9718\.2\(c\)/);
});
test('D06: both reports for the lawyer say it, and Case counts the denials. The client, the plea page and what is read aloud do not repeat it', async () => {
  const s = two('yes', 'no'),
    said = await everywhere(s),
    v = M.caseView(s),
    aloud = flat([Spoken.sayTotals(v), ...v.views.map(x => Spoken.sayRow(x, s))].join(' '));
  for (const w of ['detail', 'short', 'full']) {
    assert.match(said[w], YES, w);
    assert.match(said[w], /Earlier conviction 2 \(April 1, 2016\)[^.]*(?:denied|denies)/, w);
  }
  nowhere(
    { plea: said.plea, client: said.client, totals: said.totals, aloud },
    /admission recorded|denied|denies|no answer on whether/i,
    'what the person told the lawyer',
  );
  assert.match(M.earlierText(s, 'violent'), /^2 entered, 1 denied/);
  assert.doesNotMatch(M.earlierText(two('yes', ''), 'violent'), /denied/);
});

/* ---- D13 ---- */
const MURDER = [25, 42, 64, 76, 342, 350], // second-degree murder in each of its lines: §§ 2502(b), 2505(a), 2507(b), 2604(b)(1), 3301(a)(2), 3301(a.1)(2)
  one = (id, o = {}) => caseOf([charge(id)], { prs: '0', dates: { offense: '2026-08-12' }, ...o }),
  WITHOUT = /without parole|LWOP/i;
/* The words of Lee have to come before the printed label does. */
const leeFirst = (words, where) => {
  const label = words.search(/LWOP|(?<!no automatic )(?<!No automatic )life(?: in prison)? without parole/i),
    lee = words.search(/individual culpability|for each person/i);
  assert.ok(lee >= 0, `${where} does not say what the court has to assess: ${words.slice(0, 300)}`);
  assert.ok(label < 0 || lee < label, `${where} says “${words.slice(Math.max(0, label - 80), label + 60)}” first`);
};
test('D13: no line of second-degree murder is announced as life without parole, on any surface', async () => {
  for (const id of MURDER) {
    const s = one(id),
      v = M.caseView(s),
      x = v.views[0];
    assert.equal(x.row.ogs, 'H5');
    assert.equal(x.max, 'Life');
    assert.doesNotMatch(`${x.range.big} ${x.range.unit}`, WITHOUT, id);
    assert.match(x.range.sub, /Life without parole remains possible, but it is not automatic/);
    assert.match(x.range.sub, /If parole is permitted, the court sets the minimum/);
    assert.match(x.range.sub, /No release date is calculated/);
    leeFirst(flat(x.range.words), 'the range');
    assert.match(x.range.words, /historical matrix entry: LWOP/);
    const aloud = flat(Spoken.sayRow(x, s));
    leeFirst(aloud, 'read aloud, the charge');
    assert.match(aloud, /not automatic/);
    leeFirst(flat(Spoken.sayTotals(v)), 'read aloud, the totals');
    const said = await everywhere(s);
    nowhere(said, /as printed/i, 'the old label');
    for (const w of ['totals', 'plea', 'short', 'full', 'client']) leeFirst(said[w], `line ${id}, ${w}`);
    /* The scores to compare print the matrix, so under Lee they do not repeat it. */
    for (const k of x.strip) assert.doesNotMatch(`${k.text} ${k.say}`, WITHOUT);
  }
});
test('D13: the note has the whole result, then the historical entry, then what to confirm', async () => {
  const x = M.caseView(one(25)).views[0],
    [n, ...more] = M.notesFor(x).filter(k => /Commonwealth v\. Lee/.test(k.cite || ''));
  assert.ok(n && n.stop && n.key && !more.length);
  assert.equal(
    flat(n.text),
    'Second-degree murder, adult. Life maximum. The court must assess individual culpability. Life without parole remains possible, but it is not automatic. If parole is permitted, the court sets the minimum. No release date is calculated. The historical matrix entry is LWOP. Confirm governing law and procedural posture, particularly for an older judgment.',
  );
  assert.match(n.cite, /Lee, 357 A\.3d 356/);
  assert.match(n.cite, /Collado, 2026 PA Super 269/);
  for (const kind of ['short', 'full'])
    assert.match(
      (await pages(kind, one(25))).join(' ').replace(/\s+/g, ' '),
      /Second-degree murder, adult\. Life maximum\./,
    );
});
test('D13: with another charge the total says that the court sets the minimum, and life stays the maximum', () => {
  const v = M.caseView(caseOf([charge(25), charge(THEFT)], { prs: '0', dates: { offense: '2026-08-12' } })),
    range = row(v, 'range');
  assert.equal(row(v, 'maximum').both || row(v, 'maximum').together, 'Life');
  leeFirst(flat(range.both || range.together), 'the total');
  assert.doesNotMatch(range.both || range.together, /as printed/);
});
test('D13, controls: first-degree murder, the murder of an unborn child in the first degree and the lines for a person under 18 stay as they were', () => {
  const words = id => {
    const x = M.caseView(one(id)).views[0];
    return [x.range.big, x.range.unit, x.range.words];
  };
  assert.deepEqual(words(22), ['Life', 'or death', 'Life without parole, or death']);
  assert.deepEqual(words(73), ['Life', 'without parole', 'Life without parole']);
  assert.match(words(23)[2], /^420 months/);
  /* § 2704 and § 2716(b)(1) are not second-degree murder. No decision was found that applies Lee to them. */
  for (const id of [120, 157])
    assert.deepEqual(words(id), ['Life', 'without parole', 'Life without parole as printed'], id);
  /* A count that brings mandatory life without parole decides the total. */
  const v = M.caseView(caseOf([charge(25), charge(73)], { prs: '0', dates: { offense: '2026-08-12' } }));
  assert.match(row(v, 'range').both || row(v, 'range').together, /^Life without parole$/);
});

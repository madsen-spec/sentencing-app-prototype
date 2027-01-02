/* Court view: the range and the maximum lead the page of a charge, the range first, and the totals and the spoken words keep the same order.
   Worked out by hand. Theft over $2,000 to $25,000 is an F-3 with a gravity score of 8: 2 to 5 months at a prior record score of 1, 204 Pa. Code § 303a.14, and up to 7 years, 18 Pa.C.S. § 1103(3). Aggravated assault with serious bodily injury is an F-1: up to 20 years, § 1103(1), and 50 or more for a third crime of violence, 42 Pa.C.S. § 9714(a)(2). A second DUI at the highest rate is an M-1 with a score of 9: 4 to 7 months, up to 5 years, 75 Pa.C.S. § 3803(b)(4), 18 Pa.C.S. § 1104(1).
   Every fact is made up. */
import { test, assert, server, M, list, charge, caseOf, flat, done } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
const app = await reader(server),
  S = await server.ssrLoadModule('/src/app/spoken.js'),
  F = await server.ssrLoadModule('/src/app/figures.jsx');
test.after(done);

const THEFT = 430,
  AGG = 98,
  DUI = 2034,
  FLAG = 19, // an M-2 with a gravity score of 3
  ASSUMES = 'Assumes an offense on or after January 1, 2024.',
  lines = s => app.screen('Court', s, { tab: 'case' }).seen.map(flat),
  /* The first page as far as the five scores to compare. */
  top = s => {
    const l = lines(s),
      end = l.findIndex(t => /^(?:Court view shows the case|On the record|Plea colloquy)/.test(t));
    return l.slice(0, end);
  },
  inOrder = (t, words) => {
    let at = -1;
    for (const w of words) {
      const i = t.indexOf(w, at + 1);
      assert.ok(i > at, `“${w}” in its place: ${t.slice(0, 900)}`);
      at = i;
    }
  },
  times = (t, w) => t.split(w).length - 1;

test('the large maximum and the words under it are the row of the charge page, letter for letter, on every line', () => {
  const wrong = [];
  let large = 0;
  for (const e of list) {
    const v = M.caseView(caseOf([charge(e.id)])).views[0],
      m = F.mostOf(v),
      line = M.maxLine(v, new Set(v.ranges.map(b => b.id))),
      again = [m.words || [m.big, m.unit].filter(Boolean).join(' '), m.more].filter(Boolean).join(', ');
    if (again !== line.replace(/^./, x => x.toUpperCase())) wrong.push(`${e.id}: ${again}, not ${line}`);
    /* A term is a number with its unit, and nothing else is cut into one. */
    if (m.big) large++;
    if (m.big && !/^(?:Life|\d+(?: or \d+)?)$/.test(m.big)) wrong.push(`${e.id}: ${m.big}`);
    if (!m.big === !m.words) wrong.push(`${e.id}: ${JSON.stringify(m)}`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(large > 2500, String(large));
});
test('the maximum is called ordinary where a longer one stands beside it', () => {
  const most = (id, facts) => F.mostOf(M.caseView(caseOf([charge(id, facts)])).views[0]);
  assert.deepEqual(most(THEFT), { name: 'Maximum', big: '7', unit: 'years', words: '', more: '' });
  assert.deepEqual(most(AGG), {
    name: 'Ordinary maximum',
    big: '20',
    unit: 'years',
    words: '',
    more: 'or 50 years or more under § 9714',
  });
  /* The longer one of the DUI has a range of its own, so it stands in a block below with that range. */
  const dui = most(DUI);
  assert.deepEqual([dui.name, dui.big, dui.more], ['Ordinary maximum', '5', '']);
  assert.match(top(caseOf([charge(DUI)])).join(' '), /With an earlier § 3802\(h\)\(1\) conviction.*Maximum 7 years\./);
});
test('the range comes first, then the maximum, and the maximum does not stand in the list again', () => {
  const t = top(caseOf([charge(AGG, { dw: 'used' })])).join(' ');
  /* A weapon that was used adds 3 to a score of 18: 66 to 78 months at a prior record score of 1. */
  inOrder(t, [
    'Standard range for the minimum',
    '66–78 months',
    'Ordinary maximum',
    '20 years',
    'or 50 years or more under § 9714',
    ASSUMES,
    'Without the weapon',
    'No attorney approval.',
    'Mandatory minimum',
    'Restrictive conditions (RC)',
    'Fine',
  ]);
  assert.equal(times(t.toLowerCase(), 'maximum'), 1);
});
test('without a score the page asks for it and still shows the maximum, and says once what it assumes', () => {
  const t = top(caseOf([charge(THEFT)], { prs: null })).join(' ');
  inOrder(t, [
    'The range needs a prior record score. Choose it on the charge page',
    'Maximum 7 years',
    ASSUMES,
    'No attorney approval.',
    'Mandatory minimum None found',
    'Fine',
    'Score 0',
  ]);
  assert.equal(times(t, ASSUMES), 1);
  assert.equal(times(t, 'No attorney approval.'), 1);
  assert.doesNotMatch(t, /Standard range|Restrictive conditions \(RC\)/);
});
test('a maximum in words is shown whole, and so is what a fact would bring', () => {
  /* § 6318: the grade of the crime that the contact was for, and at least an F-3. */
  const e = list.find(x => x.cite === '18 Pa.C.S. § 6318(a)(1)'),
    t = top(caseOf([charge(e.id)])).join(' ');
  inOrder(t, [
    'Needs the score of the underlying offense.',
    'Ordinary maximum Set by the grade of the underlying crime, at least 7 years',
    'or life under § 9718.2',
    ASSUMES,
  ]);
});
test('a charge whose figures are held back shows neither figure', () => {
  /* The line is for a second offense, and the entries know of none before it. Theft of May 1, 2023 goes by the edition before this one. */
  for (const s of [
    caseOf([charge(DUI)], { history: { dui: 'none' } }),
    caseOf([charge(THEFT, { offenseDate: '2023-05-01' })]),
  ]) {
    const [v] = M.caseView(s).views,
      t = top(s).join(' ');
    assert.ok(v.row.none?.closed, t);
    assert.doesNotMatch(t, /Standard range|Maximum (?:\d|Life)|Mandatory minimum/);
  }
});

test('the totals begin with the range, then the maximum, as on the Case page', () => {
  const s = caseOf([charge(THEFT), charge(DUI)]),
    l = lines(s),
    page = l.slice(l.indexOf('Total exposure')).join(' ');
  inOrder(page, ['Guideline range for the minimum', 'Ordinary maximum', 'Mandatory minimum', 'fines, added together']);
  /* Every figure with two values has its word right before it. */
  inOrder(page, [
    'Concurrent 4 to 7 months',
    'Consecutive 6 to 12 months',
    'Concurrent 7 years',
    'Consecutive 12 years',
  ]);
  assert.deepEqual(S.orderOf([{ key: 'maximum' }, { key: 'range' }]), [
    'range',
    'maximum',
    'minimum',
    'probation',
    'fine',
  ]);
});
test('in a case with probation alone the probation stands first, then the maximum', () => {
  /* A gravity score of 3 at a prior record score of 2 is 12 months of probation, and an M-2 brings up to 2 years. */
  const s = caseOf([charge(FLAG), charge(FLAG)], { prs: '2' }),
    l = lines(s),
    page = l.slice(l.indexOf('Total exposure')).join(' '),
    order = ['Probation', 'Concurrent 12 months', 'Maximum', 'Concurrent 2 years', 'Mandatory minimum'];
  inOrder(page, order);
  assert.doesNotMatch(page.slice(0, page.indexOf('Mandatory minimum')), /Guideline range/);
  inOrder(S.sayTotals(M.caseView(s)), [
    'Probation in the guideline ranges 12 months',
    'Maximum 2 years',
    'Mandatory minimum',
  ]);
});

test('Court view says the maximum right after the range, and the other pages keep their order', () => {
  const s = caseOf([charge(THEFT)]),
    [v] = M.caseView(s).views;
  assert.match(
    S.sayRow(v, s, [], true),
    /Standard range for the minimum 2 to 5 months\. Maximum 7 years\. No mandatory minimum found\. Restrictive conditions if eligible\.$/,
  );
  assert.match(
    S.sayRow(v, s),
    /Standard range for the minimum 2 to 5 months\. Restrictive conditions if eligible\. No mandatory minimum found\. Maximum 7 years\.$/,
  );
  const bare = caseOf([charge(THEFT)], { prs: null });
  assert.match(S.sayRow(M.caseView(bare).views[0], bare, [], true), /Choose a prior record score\. Maximum 7 years\./);
});

test('in Court view the test version says both of its warnings in one line, and no word of them is lost', () => {
  const say = joined => app.screen('AgeLine', null, { court: true }, { joined }),
    both = say(true),
    age = say(false);
  assert.match(flat(age.seen.join(' ')), /^(?:Sources|One|\d+ changes|Check the clock).*\. Details$/);
  assert.equal(flat(both.seen.join(' ')), 'Test version. Not approved by an attorney. ' + flat(age.seen.join(' ')));
  assert.match(both.said.join(' '), /^Test version and age of this copy/);
});

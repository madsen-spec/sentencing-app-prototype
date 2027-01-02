/* Three sentences of the client summary: what no figure on it says, both terms of probation for a second retail theft when the earlier theft is left out of the score, and on page one that a later page shows the offer beside the charges.
   The terms were read from the printed matrix, 204 Pa. Code § 303a.14. A second retail theft of goods under $150 has an offense gravity score of 5: 12 months of probation at a prior record score of 0, 18 months at 1, and at 2 24 months with 1 to 3 months of restrictive conditions. */
import { M, assert, charge, caseOf, done, pages, server, test } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const plain = (await server.ssrLoadModule('/content/plain.json')).default,
  AGG = 98, // § 2702(a)(1), first-degree felony
  GUN = 1103, // § 6105(a)(1), a felony of the first degree because of an earlier conviction
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense
  RETAIL = 595, // § 3929(a)(1), over $1,000
  AGAIN = 596, // § 3929(a)(1), a second offense at under $150
  THIRD = 597, // § 3929(a)(1), a third or later offense
  SIMPLE = 85, // § 2701(a)(1)
  THEFT = 430, // § 3921(a), over $2,000
  make = (ids, o = {}) =>
    caseOf(
      ids.map((id, i) => charge(id, {}, { n: i + 1 })),
      { prs: '2', dates: { offense: '2026-03-01' }, ...o },
    ),
  /* offer({ 1: AGG }): charge 1 as filed stays in the offer. */
  offer = l => Object.entries(l).map(([n, id]) => charge(id, {}, { uid: 'o' + n, n: +n })),
  times = (t, words) => t.split(words).length - 1,
  NUMBERS = 'The numbers in short';

/* ---- what no figure says ---- */
const HOME = 'These figures do not say whether you will go to jail, or for how long.';
test('the sentence on what no figure says stands once, right above the numbers in short', async () => {
  for (const [name, s] of Object.entries({
    'one charge': make([SIMPLE]),
    'three charges': make([AGG, DUI, RETAIL]),
    'no score': make([AGG, SIMPLE], { prs: null }),
    'the offer': make([AGG, SIMPLE], { offer: offer({ 2: SIMPLE }), side: 'offer' }),
  })) {
    const p = await pages('client', s),
      all = p.join(' '),
      head = p[0].slice(p[0].indexOf(NUMBERS));
    assert.ok(p[0].includes(NUMBERS), name + ': no numbers on page one');
    assert.equal(times(all, HOME), 1, name);
    assert.match(head, /jail, or for how long\. (?:Sentences at the same time|This charge)/, name);
    assert.doesNotMatch(all, /when you will go home/, name);
  }
});

test('six charges with guns, citizenship and a license reported still have their numbers on page one', async () => {
  /* It is as much as the page can hold: what gives way stands behind it, and the lines of the page move closer at the end. */
  const POSSESS = 1104, // § 6105(a)(1)
    DEALING = 1586, // 35 P.S. § 780-113(a)(30), a second or later offense
    reported = { gun: true, noncitizen: true, licensed: true, boards: ['nursing'] };
  for (const more of [{}, { offer: offer({ 1: AGG, 3: POSSESS, 4: DUI, 5: RETAIL, 6: DEALING }) }]) {
    const p = await pages('client', make([AGG, SIMPLE, POSSESS, DUI, RETAIL, DEALING], { profile: reported, ...more }));
    assert.ok(p[0].includes(NUMBERS) && p[0].includes(HOME), p[0]);
    /* § 2702(a)(1), § 6105 and the drug count: 20, 20 and 30 years. */
    assert.match(p[0], /longest sentence 30 years/);
  }
});

test('a second DUI: page one says once what an earlier DUI would bring, with the condition that decides it', async () => {
  const ROW = 'If an earlier DUI case counts',
    SHORT = 'Could be longer if an earlier DUI case counts.',
    EXACT =
      'If you have an earlier DUI that came after a diversion program such as ARD, the sentence for this charge is at least 1 year and up to 7 years.';
  for (const prs of [null, '1', '2']) {
    const [one] = await pages('client', make([DUI], { prs }));
    assert.equal(times(one, EXACT), 1, prs);
    assert.equal(times(one, SHORT), 1, prs);
    assert.ok(!one.includes(ROW), `${prs}: ${one}`);
    assert.equal(times(one, '7 years'), 1, prs);
  }
});
test('page one sets its lines closer before a task loses its words', async () => {
  const p = await pages('client', make([AGAIN, THEFT], { prs: '3' }));
  assert.match(
    p[0],
    /Tell the school in writing Do you work at a school, or have you applied to one\? Call your lawyer now\./,
  );
  assert.ok(p[0].includes(NUMBERS));
});

/* ---- a second retail theft ---- */
const LEFT_OUT = 'If your earlier theft does not count in your prior record score for ',
  ONLY = 'the conviction that raised this charge is the only one behind this score';
test('a second retail theft: the client reads both terms of probation, on the page of the charge, in the totals and beside the offer', async () => {
  const one = (await pages('client', make([AGAIN]))).join(' ');
  assert.ok(
    one.includes(LEFT_OUT + 'this charge: 12 or 18 months of probation, depending on your other convictions.'),
    one,
  );
  const s = make([AGG, AGAIN], { offer: offer({ 2: AGAIN, 3: SIMPLE }) }),
    all = (await pages('client', s)).join(' '),
    total = LEFT_OUT + 'charge 2: 12 or 18 months, depending on your other convictions.';
  /* Once with the totals and once for each side of the comparison. */
  assert.equal(times(all, total), 3);
  assert.ok(!all.includes(ONLY));
  /* An offer without the theft has nothing to say about it. */
  const out = (await pages('client', make([AGG, AGAIN], { offer: offer({ 1: AGG }) }))).join(' ');
  assert.equal(times(out, total), 2);
});
test('two such thefts have both terms at the same time and one after another', async () => {
  const all = (await pages('client', make([AGAIN, AGAIN]))).join(' ');
  assert.ok(
    all.includes(
      LEFT_OUT +
        'charges 1 and 2: 12 or 18 months if the sentences run at the same time. 24 months (2 years) or 36 months (3 years) if they run one after another. How long depends on your other convictions.',
    ),
    all,
  );
});
test('beside a charge whose probation is a range, or counted in days, both terms stand in words without a score', async () => {
  /* The same matrix at a gravity score of 2 and a prior record score of 2: up to 6 months of probation. A small amount of marijuana: up to 30 days, and 30 days at 3. */
  const MOCKING = 149, // § 2713.1(a)(3)
    LEAF = 1716, // 35 P.S. § 780-113(a)(31)(i)
    AT_ONCE = LEFT_OUT + 'charge 1: 12 or 18 months if the sentences run at the same time. ',
    OPEN = ' if they run one after another. How long depends on your other convictions.';
  for (const [id, prs, words] of [
    [MOCKING, '2', AT_ONCE + '12 to 18 months, or 18 to 24 months (1 year 6 months to 2 years)' + OPEN],
    [LEAF, '2', AT_ONCE + '12 months, up to 12 months plus 30 days, or 18 months, up to 18 months plus 30 days' + OPEN],
    [LEAF, '3', 'Between 12 months plus 30 days and 24 months plus 30 days' + OPEN],
  ]) {
    const all = (await pages('client', make([AGAIN, id], { prs }))).join(' ');
    assert.ok(all.includes(words), `${id} at ${prs}: ${all}`);
    assert.doesNotMatch(all, /\bPRS\b/, `${id} at ${prs}`);
  }
});
test('at a score of 3 there is a result between the two terms, and the longer one can have strict conditions', async () => {
  const all = (await pages('client', make([AGG, AGAIN], { prs: '3' }))).join(' ');
  assert.ok(
    all.includes(
      LEFT_OUT +
        'this charge: between 12 months and 24 months (2 years) of probation, depending on your other convictions. The longest can come with 1–3 months of strict conditions, such as house arrest.',
    ),
    all,
  );
  assert.ok(
    all.includes(
      LEFT_OUT + 'charge 2: between 12 months and 24 months (2 years), depending on your other convictions.',
    ),
    all,
  );
});
test('the range and the probation under it turn on the same condition, in the same words', async () => {
  const LEAF = 1716, // 35 P.S. § 780-113(a)(31)(i)
    BOTH = [/: probation only\./, /: between 12 months /];
  for (const [ids, whose, [range, probation] = BOTH, o = {}] of [
    [[AGAIN, AGAIN], 'charges 1 and 2'],
    [[AGAIN, LEAF], 'charge 1'],
    /* The matrix at a gravity score of 18 and a prior record score of 3: 72 to 84 months. */
    [[AGG, AGAIN], 'charge 2', [/: a minimum of 72 to 84 months /, BOTH[1]]],
    [[AGAIN, AGAIN], 'charges 1 and 2', BOTH, { offer: offer({ 2: THEFT }) }],
  ]) {
    const all = (await pages('client', make(ids, { prs: '3', ...o }))).join(' '),
      after = all.split(LEFT_OUT + whose).slice(1);
    for (const r of [range, probation])
      assert.ok(
        after.some(t => t.search(r) === 0),
        `${ids} ${r}: ${all}`,
      );
    assert.doesNotMatch(all, /this score counts the conviction that raised/, `${ids}`);
  }
  /* Beside an offense of another kind that an earlier conviction raised, the range keeps its own words. */
  assert.ok(!(await pages('client', make([THIRD, LEAF], { prs: '3' }))).join(' ').includes(LEFT_OUT));
});
test('one result, no result and every other offense keep the sentence they had', async () => {
  const read = async (ids, o) => (await pages('client', make(ids, o))).join(' ');
  /* At a score of 1 nothing but 0 is left. */
  assert.ok((await read([AGAIN], { prs: '1' })).includes(`If ${ONLY}: 12 months of probation.`));
  for (const prs of ['0', '4', '5', null]) assert.ok(!(await read([AGAIN], { prs })).includes(LEFT_OUT), String(prs));
  for (const ids of [[THIRD], [DUI], [GUN], [RETAIL], [THEFT]])
    for (const prs of ['1', '2', '3'])
      assert.ok(!(await read(ids, { prs })).includes('your earlier theft'), `${ids} at ${prs}`);
  /* With a third offense beside it, one end of the total is no probation for that charge. */
  const beside = await read([AGAIN, THIRD]);
  assert.equal(times(beside, LEFT_OUT), 1, 'only the page of the second offense');
  assert.ok(beside.includes(`If ${ONLY}: 24 months (2 years) if the sentences run at the same time.`), beside);
});
test('the client reads no score by its short name beside those terms', async () => {
  for (const prs of ['1', '2', '3'])
    for (const ids of [[AGAIN], [AGAIN, AGAIN], [AGAIN, DUI], [AGAIN, THIRD]])
      assert.doesNotMatch((await pages('client', make(ids, { prs }))).join(' '), /\bPRS\b/, `${ids} at ${prs}`);
});

/* ---- the offer on a later page ---- */
const LATER = 'A later page shows what the offer changes.',
  NO_OFFER = 'No offer is shown.',
  TITLE = 'What the offer changes';
test('page one says that a later page compares the offer, on either side, and the heading stands there', async () => {
  for (const [ids, left, filed, offered] of [
    [[AGG], { 2: SIMPLE }, 'As charged.', 'The offer.'],
    [[AGG, DUI, RETAIL], { 1: AGG, 3: RETAIL }, 'As charged: charges 1, 2 and 3.', 'The offer: charges 1 and 3.'],
    [
      [AGG, SIMPLE, DUI, RETAIL, THEFT, AGAIN, AGG, SIMPLE, THEFT, RETAIL, SIMPLE, AGAIN],
      { 2: SIMPLE, 3: DUI },
      'As charged: charges 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 and 12.',
      'The offer: charges 2 and 3.',
    ],
  ])
    for (const [side, words] of [
      ['charged', filed],
      ['offer', offered],
    ]) {
      const p = await pages('client', make(ids, { offer: offer(left), side })),
        at = `${ids.length} charges, ${side}`;
      assert.ok(p[0].includes(`${words} ${LATER}`), at + ': ' + p[0].slice(0, 400));
      assert.equal(times(p.join(' '), LATER), 1, at);
      assert.ok(!p.join(' ').includes(NO_OFFER), at);
      assert.ok(!p[0].includes(TITLE), at + ': the comparison stands on page one');
      assert.ok(
        p.slice(1).some(t => t.includes(TITLE)),
        at + ': no comparison',
      );
    }
});
test('an offer that moves no figure says so above its two columns, and one that moves a figure does not', async () => {
  const NONE = 'The offer changes none of these figures.',
    read = async (kind, ids, o) => (await pages(kind, make(ids, o))).join(' '),
    same = { offer: offer({ 1: AGAIN, 2: THEFT }) };
  for (const side of ['charged', 'offer']) {
    const all = await read('client', [AGAIN, THEFT], { ...same, side });
    assert.equal(times(all, NONE), 1, side);
    assert.ok(all.indexOf(TITLE) < all.indexOf(NONE), side);
    assert.match(all.slice(all.indexOf(NONE)), /^\S.{39} As charged Offer /, side);
  }
  for (const [name, o] of Object.entries({
    'a charge less': { offer: offer({ 2: THEFT }) },
    'a lesser charge': { offer: offer({ 1: AGAIN, 2: SIMPLE }) },
    'another grade of one charge alone': { offer: offer({ 1: RETAIL, 2: THEFT }) },
  }))
    assert.ok(!(await read('client', [AGAIN, THEFT], o)).includes(NONE), name);
  assert.ok(!(await read('full', [AGAIN, THEFT], same)).includes(NONE), 'the lawyer');
  /* A line with two printed scores has no range here. With another prior record score in the offer the two columns look alike, and the ranges behind them differ. */
  const BOAT = 1796, // 30 Pa.C.S. § 5502(a)(1), refused testing, second offense
    alone = own => ({ offer: [charge(BOAT, {}, { uid: 'o1', n: 1, own })] });
  assert.ok((await read('client', [BOAT], alone(null))).includes(NONE));
  assert.ok(!(await read('client', [BOAT], alone('5'))).includes(NONE));
});
test('page one promises no comparison where there is none', async () => {
  const none = (await pages('client', make([AGG, SIMPLE])))[0];
  assert.ok(none.includes(`As charged: charges 1 and 2. ${NO_OFFER}`));
  for (const [name, s] of Object.entries({
    'no offer': make([AGG, SIMPLE]),
    'an empty offer': make([AGG, SIMPLE], { offer: [] }),
    'an offer without a conviction': make([AGG, SIMPLE], {
      offer: [{ ...charge(SIMPLE), uid: 'o2', n: 2, outcome: 'withdrawn' }],
    }),
    'a day that has not come': make([AGG, SIMPLE], {
      offer: [charge(SIMPLE, { offenseDate: '2099-01-01' }, { uid: 'o2', n: 2 })],
    }),
  })) {
    const all = (await pages('client', s)).join(' ');
    assert.ok(!all.includes(LATER), name);
    if (s.offer) assert.ok(!all.includes(NO_OFFER), name);
  }
});

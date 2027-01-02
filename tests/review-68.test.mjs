/* Two points that a check with made-up cases found on December 29, 2026: a client heading that keeps “second offense” after the only earlier conviction is taken out, and two windows that say nothing of a day of the offense after the sentence.
   Part of it as well: the hours of a DUI minimum are consecutive hours, 75 Pa.C.S. § 3804(b)(1)(i) and (c)(1)(i), and no page said so.
   No figure is part of it. 75 Pa.C.S. § 3806(a) makes a second offense turn on an earlier one, so a line for a second offense beside “there is none” names no number that a client could rely on. */
import { test, assert, server, done, flat, charge, caseOf } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  SECOND = 2034, // § 3802(c), second offense, M-1
  THEFT = 430, // § 3921(a), F-3
  PAST = {
    dui: 'some',
    list: [
      {
        id: 'd1',
        kind: 'dui',
        what: 'dui',
        state: 'pa',
        offense: '2020-01-10',
        convicted: '2020-05-10',
        sentenced: '2020-06-10',
      },
    ],
  },
  NONE = { dui: 'none', list: [] },
  read = async state => {
    const s = await app.surfaces(state);
    return k => flat((s[k] || s[k + ', as charged']).seen.join(' '));
  };

test('the heading of a client page names no second offense once the history says that there is none', async () => {
  const at = history =>
    read(
      caseOf([charge(SECOND)], {
        history,
        prs: '0',
        prsBasis: 'record',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '' },
      }),
    );
  const before = await at(PAST),
    after = await at(NONE);
  assert.match(before('Client report'), /treated as a second offense/, 'while the conviction stands');
  assert.doesNotMatch(after('Client report'), /second offense/, 'after it is taken out');
  assert.match(after('Client report'), /DUI: highest rate of alcohol/, 'the charge is still named');
  assert.match(after('Client report'), /Your lawyer must first settle which earlier DUI cases count/);
});

/* An offense after its own sentence has no figure any more, so no change in the law is compared for it and nothing is compared with an offer. The two windows say why. After an arrest alone the figures stay, and both name the days beside them, as they did for a sentence before. */
test('the window on the law and the comparison name a day of the offense that lies after the sentence or the arrest', async () => {
  const dates = { offense: '2026-08-10', hearing: '', sentencing: '2026-05-01' },
    held = await read(caseOf([charge(THEFT)], { dates, offer: [{ ...charge(THEFT), uid: 'c1' }] }));
  assert.match(
    held('Dates and changes in the law'),
    /This charge has an offense date that is after sentencing on May 1, 2026\. Check the days on the court papers\. Until one of them is corrected, no change in the law is compared for it\./,
  );
  assert.match(held('Comparison'), /because its offense date is after sentencing\./);
  assert.doesNotMatch(held('Dates and changes in the law'), /None is open/);
  const events = [{ id: 'e1', kind: 'arrest', at: '2026-05-01' }],
    SAID =
      /The day of the offense, August 10, 2026, is after the arrest on May 1, 2026\. Check both on the charging papers\./i,
    caught = { dates: { ...dates, sentencing: '' }, events },
    on = await read(caseOf([charge(THEFT)], { ...caught, offer: [{ ...charge(THEFT), uid: 'c1' }] }));
  for (const k of ['Dates and changes in the law', 'Comparison']) assert.match(on(k), SAID, k);
  assert.doesNotMatch(on('Dates and changes in the law'), /None is open/);
  /* One of two charges: it is named, once for both sides. */
  const two = await read(
    caseOf([charge(THEFT, { offenseDate: '2026-04-01' }), charge(THEFT)], {
      ...caught,
      offer: [
        { ...charge(THEFT, { offenseDate: '2026-04-01' }), uid: 'c1' },
        { ...charge(THEFT), uid: 'c2' },
      ],
    }),
  );
  for (const k of ['Dates and changes in the law', 'Comparison']) {
    assert.equal((two(k).match(/Charge 2: the day of the offense, August 10, 2026, is after/g) || []).length, 1, k);
    assert.doesNotMatch(two(k), /Charge 1: the day/, k);
  }
  /* The right order says nothing. */
  const fine = await read(caseOf([charge(THEFT)], { dates: { ...dates, sentencing: '2026-11-01' } }));
  assert.doesNotMatch(fine('Dates and changes in the law'), /is after/);
});

test('the sentence under a DUI minimum in hours says that they are consecutive', async () => {
  /* § 3802(b) and (c), first offense: “48 consecutive hours” and “72 consecutive hours”. A second one is counted in days. */
  for (const [id, words] of [
    [2014, 'The mandatory minimum is 48 consecutive hours. Instead of jail,'],
    [2031, 'The mandatory minimum is 72 consecutive hours. Instead of jail,'],
    [SECOND, '90-day mandatory minimum. Instead of jail,'],
  ]) {
    const on = await read(
      caseOf([charge(id)], {
        history: id === SECOND ? PAST : NONE,
        prs: '0',
        prsBasis: 'record',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '' },
      }),
    );
    for (const k of ['Charge detail 1', 'Full report']) assert.ok(on(k).includes(words), `${id} ${k}`);
  }
});

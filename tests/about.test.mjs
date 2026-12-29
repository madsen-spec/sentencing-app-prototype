/* “About the defendant”, as it was asked for on December 28, 2026: citizenship asked the plain way round with Yes, No and Unsure, and an explanation of the sheriff's notice, the bans that come from the person, and the custody form with its dates.
   18 Pa.C.S. §§ 6105(c)(1), (4), (5), (7), (8) and 6109(i) were read again for the explanations. Those on the custody form rest on what rules/duties.json records of Pa.R.Civ.P. 1915.3-2(a)(3), (4). */
import { test, assert, M, server, charge, caseOf, everywhere, nowhere, pages, flat, done } from './review/kit.mjs';
test.after(done);
const load = f => server.ssrLoadModule('/src/app/' + f),
  Areas = await load('areas.js'),
  Asks = await load('questions.js'),
  Risks = await load('risks.js'),
  Merge = await load('merge.js'),
  Settle = await load('settle.js'),
  Output = await load('output.js'),
  Form = await load('form/charges.mjs'),
  { custodyDates } = await server.ssrLoadModule('/src/engine/risks.mjs');
const THEFT = 430, // § 3921(a), F-3
  of = profile => caseOf([charge(THEFT)], { profile }),
  mine = c => M.forClient(M.caseView(c).consequences, c.profile).map(k => [k.id, k.status, k.headline]),
  known = c => Output.outputOf('client', c, M.caseView(c), new Date('2027-01-05T14:32:05')).answers;

/* ---- citizenship ---- */
test('the question is plain, has three answers, and what each one stands for is kept apart', () => {
  const f = Areas.FLAGS.find(x => x.id === 'noncitizen');
  assert.equal(f.q, 'Is the person a U.S. citizen?');
  assert.deepEqual(
    Areas.CITIZEN.map(x => x[1]),
    ['Yes', 'No', 'Unsure'],
  );
  assert.equal(new Set(Areas.CITIZEN.map(x => x[2])).size, 3);
  /* A window of 0.4.0 that is still open prints the kept word under “Not a U.S. citizen, or not sure.” A bare “no” would say the opposite there. */
  assert.deepEqual(
    Areas.CITIZEN.map(x => String(x[2])),
    ['false', 'not a citizen', 'unsure'],
  );
  /* Only a citizen's answer reads as “nothing here applies”. */
  assert.deepEqual(
    Areas.CITIZEN.map(x => !!x[2]),
    [false, true, true],
  );
});
test('No, Unsure and the answer of an earlier version all bring the immigration rules; Yes and no answer do not', () => {
  const on = mine(of({ noncitizen: true }));
  assert.equal(on.length, 1);
  assert.equal(on[0][0], 'noncitizen');
  for (const v of ['not a citizen', 'unsure']) assert.deepEqual(mine(of({ noncitizen: v })), on, v);
  for (const profile of [{}, { noncitizen: false }]) assert.deepEqual(mine(of(profile)), []);
  /* Every one of them is an answer: the question is not listed as open. */
  for (const v of [false, 'not a citizen', 'unsure', true])
    assert.ok(!M.caseView(of({ noncitizen: v })).unasked.some(f => f.id === 'noncitizen'), String(v));
  assert.ok(M.caseView(of({})).unasked.some(f => f.id === 'noncitizen'));
  /* What nobody knew stays among what to ask in private, although it was asked. */
  const toAsk = v => M.caseView(of({ noncitizen: v })).toAsk.some(f => f.id === 'noncitizen');
  assert.deepEqual([undefined, 'unsure', 'not a citizen', false, true].map(toAsk), [true, true, false, false, false]);
});
test('nobody is called a noncitizen because nobody knew', async () => {
  assert.deepEqual(known(of({ noncitizen: 'not a citizen' })), ['not a U.S. citizen']);
  assert.deepEqual(known(of({ noncitizen: 'unsure' })), ['U.S. citizenship not known']);
  assert.deepEqual(known(of({ noncitizen: false })), []);
  /* An answer of an earlier version says what was asked then. */
  assert.deepEqual(known(of({ noncitizen: true })), ['not a U.S. citizen, or not sure']);
  const said = await everywhere(of({ noncitizen: 'unsure' }));
  nowhere(said, /(?<!If the )(?:person|client|defendant) is (?:not )?a (?:U\.S\. )?citizen\b(?! and leaves)/);
  /* The client's first page tells no answer, whichever was given. */
  const [no, unsure, yes] = await Promise.all(
    ['not a citizen', 'unsure', false].map(async v => flat((await pages('client', of({ noncitizen: v })))[0])),
  );
  assert.equal(unsure, no);
  assert.equal(yes, no);
});
test('two windows with different answers: each one is named in the words of the question', () => {
  const base = of({}),
    a = of({ noncitizen: 'unsure' }),
    b = of({ noncitizen: false }),
    words = (x, y) =>
      Settle.conflictsOf(Merge.mergeCase(base, x, y).value).map(q => [q.label, q.values.map(v => v.words).sort()]);
  assert.deepEqual(words(a, b), [['Is the person a U.S. citizen?', ['Unsure', 'Yes']]]);
  assert.deepEqual(words(of({ noncitizen: 'not a citizen' }), of({ noncitizen: true })), [
    ['Is the person a U.S. citizen?', ['No', '“Not a U.S. citizen, or not sure”, from an earlier version'].sort()],
  ]);
});
test('the intake form asks the same question: its yes and no are taken over as such, unknown stays open', () => {
  const at = citizen => Form.personOf({ citizen }).noncitizen;
  assert.equal(at('yes'), false);
  assert.equal(at('no'), 'not a citizen');
  for (const v of ['', 'unknown', undefined]) assert.equal(at(v), undefined, String(v));
});

/* ---- the explanations ---- */
const words = l => flat(l.map(([, label, q]) => [label, q.why || '', q.cite || ''].join(' ')).join(' '));
test('the notice about the license says who sends it, what to do with the license and by when', () => {
  const [, label, q] = Asks.RISK.gun.find(x => x[0] === 'notice');
  assert.match(label, /sheriff.*license to carry.*received/);
  assert.match(q.why, /revokes it by a written notice sent by certified mail/);
  assert.match(q.why, /turn the license in to the sheriff within five days of receiving that notice/);
  assert.match(q.why, /blank if no notice has come/);
  assert.match(q.why, /In Philadelphia the police issue the license/);
  assert.equal(q.cite, '18 Pa.C.S. § 6109(i)');
});
test('the bans that come from the person are a list, each with its clause, and the reader is told what to do with it', () => {
  assert.deepEqual(
    Risks.OWN_BANS.list.map(x => x[1].replace(/18 Pa\.C\.S\. § /, '')),
    ['6105(c)(1)', '6105(c)(4)', '6105(c)(5)', '6105(c)(7), (8)', '18 U.S.C. § 922(g)(1); 6105(b), (c)'],
  );
  assert.match(Risks.OWN_BANS.lead, /nothing to do with this charge.*stay even if this charge is dismissed/);
  assert.match(Risks.OWN_BANS.end, /treat guns as barred until it has been checked/);
  /* A commitment that the person chose is not in the statute, and a wanted driver of a summary offense is left out by it. */
  assert.match(Risks.OWN_BANS.list[1][0], /involuntary/i);
  assert.match(Risks.OWN_BANS.list[0][0], /other than for a summary traffic offense/);
  /* The federal ban reaches far more convictions than the list of the state. */
  assert.match(Risks.OWN_BANS.list[4][0], /maximum of more than one year, or more than two for a state misdemeanor/);
});
test('each custody question stands on its own, and each day that an answer gives is the day the explanation names', () => {
  const l = Asks.RISK.custody,
    all = words(l);
  assert.doesNotMatch(all, /in-person contact|the next one|the change to report/);
  for (const [k, label] of l) assert.match(label, /custody|first appearance|first form|change/i, k);
  /* Before the first appearance: a day before it and by it, or 30 days after service. */
  const first = custodyDates({ met: 'no', contact: '2027-03-10', served: '2027-02-01' }, '2027-02-02T12:00');
  assert.deepEqual([first.serve.due, first.file.due], ['2027-03-03', '2027-03-03']);
  assert.match(all, /served at least one day before this date, and filed by this date/);
  assert.match(all, /served and filed within 30 days of it/);
  const near = custodyDates({ met: 'no', contact: '2027-02-10', served: '2027-02-01' }, '2027-02-02T12:00');
  assert.deepEqual([near.serve.due, near.file.due], ['2027-02-09', '2027-02-10']);
  /* After it: five and 14 days from the change, or one and five days before a proceeding. */
  const later = custodyDates({ met: 'yes', change: '2027-02-01' }, '2027-02-02T12:00');
  assert.deepEqual([later.serve.due, later.file.due], ['2027-02-06', '2027-02-15']);
  assert.match(all, /served within five days of the change and filed within 14 days of it/);
  /* Two changes that nobody reported: the days run from the first one. */
  assert.match(all, /earliest change that has not been reported.*the earliest one sets the deadline/);
  assert.match(all, /The rule does not say what counts as a change/);
  const soon = custodyDates({ met: 'yes', change: '2027-02-01', proceeding: '2027-02-10' }, '2027-02-02T12:00');
  assert.equal(soon.file.due, '2027-02-05');
  assert.match(all, /served at least one day before it, and filed at least five days before it/);
});

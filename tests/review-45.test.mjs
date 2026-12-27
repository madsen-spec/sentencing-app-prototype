/* A repeat-offender term is an example and never a limit [accepted decision A02 of December 26, 2026; readers brief § 5; findings D04 and D05].
   42 Pa.C.S. § 9714(a)(2): at least 25 years after two or more earlier crimes of violence. (a.1): a maximum of twice the minimum, so 50 years at 25. (e): the court may impose more. Life without parole is the court's own choice, if 25 years is not enough to protect the public safety.
   42 Pa.C.S. § 9718.2(a)(1), (b): at least 25 years after one listed sexual offense, and twice that as the maximum. (d): a greater sentence is not ruled out. It has no such choice of life.
   By hand, for assault, DUI and theft: 50 years with the assault alone, 50 + 5 + 7 = 62 one after another. */
import { M, Plea, assert, byCite, charge, caseOf, done, everywhere, flat, server, test } from './review/kit.mjs';
test.after(done);

const { outcome } = await server.ssrLoadModule('/src/app/outcome.js'),
  { blankHistory } = await server.ssrLoadModule('/src/engine/history.mjs'),
  Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  AGG = byCite('2702(a)(1)', /cause SBI$/),
  DUI = byCite('3802(c)', /2nd off\)$/),
  RETAIL = byCite('3929(a)(1)', />\$1,000/),
  RAPE = byCite('3121(a)(1)', /./),
  A02 =
    'With two qualifying priors, 25 to 50 years illustrates one term. A longer sentence may be possible. Life requires a separate decision.',
  three = (o = {}) => caseOf([charge(AGG), charge(DUI), charge(RETAIL)], { prs: '1', ...o }),
  /* Two strikes and one listed sexual offense, each as a court has ruled. */
  ruled = (state, kind, count) => {
    const h = blankHistory();
    return { ...state, history: { ...h, [kind]: 'some', dui: 'none', ruling: { ...h.ruling, [kind]: count } } };
  },
  /* A figure that holds the pair of a mandatory minimum and does not say that it is open. “25 to 50 years” is the pair itself, and “50 years at 25” says what it goes with. */
  CLOSED = /(?<!25 to )(?<!which is )\b(?:50|57|62|64|70|75) years\b(?! or more)(?! at 25)/;

test('no surface gives 50 or 62 years as a limit while the earlier convictions are open, and each that has a term says that it is one example', async () => {
  const said = await everywhere(three());
  for (const [where, words] of Object.entries(said)) {
    const hit = CLOSED.exec(words);
    assert.ok(!hit, `${where}: …${hit && words.slice(Math.max(0, hit.index - 80), hit.index + 60)}…`);
  }
  for (const where of ['detail', 'totals', 'plea', 'short', 'full']) assert.ok(said[where].includes(A02), where);
  assert.ok(said.client.includes(A02), 'client');
  assert.match(said.client, /only one example of such a sentence\. A longer sentence may be possible\./);
});
test('the same holds once a court has ruled that two priors count, and for a listed sexual offense', async () => {
  for (const [kind, count, state] of [
    ['violent', 'two', three()],
    ['sexual', 'one', caseOf([charge(RAPE), charge(RETAIL)], { prs: '0' })],
  ]) {
    const said = await everywhere(ruled(state, kind, count));
    for (const [where, words] of Object.entries(said)) {
      const hit = CLOSED.exec(words);
      assert.ok(!hit, `${kind}, ${where}: …${hit && words.slice(Math.max(0, hit.index - 80), hit.index + 60)}…`);
    }
    assert.match(said.totals, /50 years or more/, kind);
  }
});
test('one prior and two priors stay apart: 10 and 20 years for one, 25 and 50 years or more for two, and life only as the separate decision', () => {
  const t = M.caseView(three()).totals,
    of = id => t.scenarios.find(s => s.id === id),
    says = r => [r.both || r.together, r.both || r.apart];
  assert.deepEqual(says(of('violent-one').minimum), ['10 years', '10 years plus 90 days']);
  assert.deepEqual(says(of('violent-one').maximum), ['20 years', '32 years']);
  assert.deepEqual(says(of('violent-two').minimum), ['25 years', '25 years plus 90 days']);
  assert.deepEqual(says(of('violent-two').maximum), ['50 years or more', '62 years or more']);
  assert.ok(!of('violent-two').life);
  /* An ordinary maximum is a limit and stays one. */
  assert.deepEqual(says(t.rows.find(r => r.key === 'maximum')), ['20 years', '32 years']);
});
test('§ 9718.2 has no life term of the court’s own choice, in the words and in the data', async () => {
  const v = M.caseView(caseOf([charge(RAPE)], { prs: '0' })),
    one = v.totals
      ? v.totals.scenarios.find(s => s.id === 'sexual-one')
      : v.views[0].solo.scenarios.find(s => s.id === 'sexual-one'),
    of = (view, id) => outcome(view).conditional.find(c => c.id === id);
  assert.equal(
    flat(one.also.text),
    'With one qualifying prior, 25 to 50 years illustrates one term. A longer sentence may be possible. Section 9718.2(d) does not rule one out.',
  );
  assert.deepEqual(of(v.views[0], 'sexual-one').maximum, { n: 50, unit: 'years', orMore: true });
  assert.equal(of(v.views[0], 'sexual-one').mayAlso, undefined);
  const two = of(M.caseView(three()).views[0], 'violent-two');
  assert.deepEqual(two.maximum, { n: 50, unit: 'years', orMore: true });
  assert.equal(two.mayAlso.life, true);
});
test('at a plea hearing the term is read out as open, with what a longer one and life need', () => {
  for (const hearing of ['2026-12-30', '2027-01-20']) {
    const words = flat(JSON.stringify(Plea.plea(M.caseView(three({ dates: { hearing } })))));
    assert.match(
      words,
      /A maximum of 50 years or more if the person had already been convicted of two or more crimes of violence/,
    );
    assert.match(words, /62 years or more if /);
    assert.doesNotMatch(words, /[Uu]p to (?:50|62) years/);
    assert.ok(words.includes(A02), hearing);
  }
});
test('the spoken line says “or more” too', () => {
  const v = M.caseView(ruled(three(), 'violent', 'two')),
    said = flat(
      JSON.stringify(
        Object.values(Spoken).flatMap(f => {
          try {
            return [f(v)];
          } catch {
            return [];
          }
        }),
      ),
    );
  assert.match(said, /50 years or more/);
  assert.doesNotMatch(said, CLOSED);
});

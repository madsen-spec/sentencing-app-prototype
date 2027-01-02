/* A minimum that the court has ruled on, found with made-up cases on December 29, 2026. The totals gave it as the court ruled, while the charge page, the Court view and the client’s charge table still said that it depends on the facts. The answer about notice changed no page at all, and nothing said why an entered conviction does not count.
   The figures are the statute’s own, read by hand: 42 Pa.C.S. § 9714(a)(1) 10 years, (a)(2) 25 years, (a.1) a maximum of twice the minimum; § 9718.2(a)(1) 25 years, (b) 50 years, (a)(2) life. § 9716: the greater of two minimums controls. */
import { test, assert, M, server, done, flat, charge, caseOf, everywhere } from './review/kit.mjs';
import { reader } from '../tools/words.mjs';
test.after(done);
const app = await reader(server),
  INFLICTS = 412, // § 3701(a)(1)(i), F-1, a crime of violence under § 9714(g)
  THREATENS = 414, // § 3701(a)(1)(ii), F-1, the same
  RAPE = 244, // § 3121(a)(1), F-1, in § 9714(g) and in § 9799.14
  prior = (id, kind, more = {}) => ({
    id,
    kind,
    how: 'conviction',
    listed: 'yes',
    offense: '',
    convicted: '',
    sentenced: '',
    confined: '',
    released: '',
    strike: '',
    event: '',
    admitted: '',
    ...more,
  }),
  /* ruled: { violent: 'one' }; given: the answer about notice for each kind. */
  one = (ids, { ruled = {}, given = {}, list, events = [] } = {}) => {
    const kinds = Object.keys(ruled).length ? Object.keys(ruled) : ['violent'];
    return caseOf(
      ids.map((id, i) => charge(id, { dw: 'no', gang: 'no', dv: 'no', gainStatus: 'proven', event: events[i] || '' })),
      {
        prs: '0',
        dates: { offense: '2026-08-10', hearing: '', sentencing: '2026-09-30' },
        history: {
          violent: kinds.includes('violent') ? 'some' : '',
          sexual: kinds.includes('sexual') ? 'some' : '',
          dui: '',
          older: '',
          list: list || kinds.flatMap(k => [prior(k + 1, k, { event: 'A' }), prior(k + 2, k, { event: 'B' })]),
          notice: { violent: '', sexual: '', ...given },
          ruling: { violent: '', sexual: '', ...ruled },
          covers: Object.fromEntries(Object.keys(ruled).map(k => [k, ids.map((_, i) => 'c' + (i + 1))])),
        },
      },
    );
  },
  views = state => M.caseView(state).views,
  read = async state => {
    const s = await app.surfaces(state);
    return k => flat(s[k].seen.join(' | '));
  },
  OPEN = /Mandatory minimum \| Depends/;

test('a minimum the court has ruled on stands as the minimum on every page, and as nothing that is still open', async () => {
  for (const [ruled, least] of [
    ['one', '10 years'],
    ['two', '25 years'],
  ]) {
    const state = one([INFLICTS], { ruled: { violent: ruled }, given: { violent: 'yes' } }),
      [v] = views(state),
      on = await read(state),
      said = await everywhere(state);
    assert.equal(v.min.text, least);
    assert.equal(v.min.tone, 'yes');
    for (const k of ['Court view', 'Charge detail 1']) {
      assert.match(on(k), RegExp(`Mandatory minimum \\| ${least} \\|`), k);
      assert.doesNotMatch(on(k), OPEN, k);
      assert.match(on(k), /As the court ruled\. The maximum is then twice that minimum\. § 9714\(a\.1\)\./, k);
    }
    assert.match(on('Case'), RegExp(`as the court ruled \\(§ 9714\\).{0,40}${least}`));
    assert.doesNotMatch(on('Case'), /a fact that brings a mandatory minimum/);
    assert.match(said.plea, RegExp(`${least}\\. 42 Pa\\.C\\.S\\. § 9714\\(a\\)\\. As the court ruled`));
    for (const k of ['short', 'full']) assert.doesNotMatch(said[k], /a fact that brings a mandatory minimum/, k);
    /* The client reads who decided it, and no longer that it depends. */
    assert.match(said.client, RegExp(`As the judge ruled, ${least} is the least the law requires`));
    assert.match(said.client, /The first numbers count earlier convictions for violence, as the judge ruled\./);
    assert.match(
      said.client,
      RegExp(`${least}\\. The judge has ruled that this applies\\. The longest sentence is then twice as long\\.`),
    );
    assert.doesNotMatch(said.client, /as entered|If what your lawyer entered holds/);
  }
});
test('without the ruling it depends on the facts again', async () => {
  const state = one([INFLICTS]),
    on = await read(state);
  assert.equal(views(state)[0].min.tone, 'depends');
  for (const k of ['Court view', 'Charge detail 1']) assert.match(on(k), OPEN, k);
});
test('of two rulings on one count the greater minimum is shown', () => {
  const at = ruled => views(one([RAPE], { ruled, given: { violent: 'yes', sexual: 'yes' } }))[0].min;
  assert.equal(at({ sexual: 'one' }).text, '25 years');
  assert.equal(at({ violent: 'one', sexual: 'one' }).text, '25 years');
  assert.match(at({ violent: 'one', sexual: 'one' }).cite, /§ 9718\.2/);
  assert.equal(at({ sexual: 'two' }).text, 'Life');
  assert.equal(at({ violent: 'two', sexual: 'two' }).text, 'Life');
  assert.equal(at({ violent: 'one' }).text, '10 years');
});
test('the one 25-year term of an episode is not shown as the minimum of each of its counts', async () => {
  const both = { ruled: { violent: 'two' }, given: { violent: 'yes' } },
    state = one([INFLICTS, THREATENS], both),
    on = await read(state);
  /* Neither count has a minimum of its own, so the one without the term reads “open”. */
  for (const v of views(state)) {
    assert.equal(v.min.text, '25 years on one of charges 1 and 2, open on the other');
    assert.equal(v.min.tone, 'depends');
  }
  for (const k of ['Court view', 'Charge detail 1', 'Charge detail 2']) {
    assert.match(on(k), /Mandatory minimum \| 25 years on one of charges 1 and 2, open on the other/, k);
    assert.match(on(k), /One criminal episode brings only one such term\./, k);
  }
  assert.doesNotMatch((await everywhere(state)).client, /The minimum of 25 years.{0,30} applies to charge/);
  /* Each count named as an episode of its own can carry its own term. */
  for (const v of views(one([INFLICTS, THREATENS], { ...both, events: ['A', 'B'] })))
    assert.deepEqual([v.min.text, v.min.tone], ['25 years', 'yes']);
  /* The 10-year minimum applies to each count: Commonwealth v. Fields, 107 A.3d 738 (Pa. 2014). */
  for (const v of views(one([INFLICTS, THREATENS], { ruled: { violent: 'one' } })))
    assert.equal(v.min.text, '10 years');
});
test('the answer about notice is told where the minimum stands', async () => {
  const SAID = {
    yes: /Entered: the Commonwealth has given notice\./,
    no: /Entered: the Commonwealth has not given notice\. It can still give it/,
    '': /Not entered: whether the Commonwealth has given notice\./,
  };
  for (const ruled of [{}, { violent: 'one' }])
    for (const given of ['yes', 'no', '']) {
      const on = await read(one([INFLICTS], { ruled, given: { violent: given } }));
      for (const [k, re] of Object.entries(SAID))
        (k === given ? assert.match : assert.doesNotMatch)(on('Charge detail 1'), re, `${given} ${k}`);
    }
  /* A ruling and a notice that was not given do not fit, so the figure itself says it. */
  const state = one([INFLICTS], { ruled: { violent: 'one' }, given: { violent: 'no' } }),
    on = await read(state);
  /* The report breaks its lines where the page ends. */
  for (const k of ['Court view', 'Charge detail 1', 'Short report'])
    assert.match(
      on(k).replace(/ \| /g, ' '),
      /Notice is entered as not given, and without it this minimum may not be imposed\./,
      k,
    );
  assert.match((await everywhere(state)).client, /The prosecutor had to tell you that this law would be used\./);
});
test('a conviction that does not count comes with the reason', async () => {
  const on = await read(one([INFLICTS], { list: [prior('p', 'violent', { convicted: '2026-08-12' })] }));
  for (const k of ['Case', 'Charge detail 1'])
    assert.match(
      on(k),
      /No earlier conviction that you entered counts under § 9714\. The conviction came after this offense was committed\./,
      k,
    );
});

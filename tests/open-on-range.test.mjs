/* What nobody has answered and what would bring another range, named right under the range with the way to its question. An answer about a score belongs to that score.
   The ranges are those of the matrix of 204 Pa. Code § 303a.14, copied by hand: OGS 9 has 3 to 6 months at a score of 0, 4 to 7 at 1 and 5 to 8 at 2.
   The lines: 2034 a second DUI at the highest rate, OGS 9. 596 retail theft, second offense. 1541 heroin, second or subsequent offense. 98 aggravated assault. */
import { test, assert, server, M, list, done, flat, charge, caseOf } from './review/kit.mjs';
const { COUNT, EARLIER } = await server.ssrLoadModule('/src/app/questions.js'),
  { askFor } = await server.ssrLoadModule('/src/app/paper.js'),
  { openOn } = await server.ssrLoadModule('/src/app/screens/Summary.jsx'),
  { reader } = await import('../tools/words.mjs');
test.after(done);
const read = await reader(server),
  DAY = '2026-03-01',
  DUI = 2034,
  RETAIL = 596,
  HEROIN = 1541,
  AGG = 98,
  first = (c, o) => M.caseView(caseOf([c], { dates: { offense: DAY }, ...o })).views[0],
  open = (id, prs, facts) => M.openOnRange(first(charge(id, facts), { prs })).map(x => [x.text, x.ask]),
  /* The words of the page of a line that is looked up with one score, one after the other. */
  page = (id, prs, o = {}) =>
    flat(
      read
        .screen(
          'Detail',
          { ...caseOf([]), prs: null },
          { tab: 'charges', open: { spec: { offense: id }, facts: {}, ...(prs && { prs }), ...o } },
          { onBack() {}, backLabel: 'Results' },
        )
        .seen.join(' '),
    );

/* ---- 1. what is open, in the words of the calculation, with the question that settles it ---- */
test('a repeat offense names the open questions about its range, and the one about the score comes first', () => {
  assert.deepEqual(open(DUI, '1'), [
    ['whether this score counts an earlier DUI conviction', 'outDui'],
    ['whether the earlier conviction is under § 3802(h)(1)', 'dui'],
  ]);
  assert.deepEqual(open(DUI, '1', { outDui: 'yes' }), [
    ['whether the earlier conviction is under § 3802(h)(1)', 'dui'],
  ]);
  assert.deepEqual(open(RETAIL, '1')[0], [
    'whether this score counts the conviction that raised this charge',
    'outRaiser',
  ]);
  assert.deepEqual(open(RETAIL, '1', { outRaiser: 'yes' }), []);
  assert.deepEqual(open(HEROIN, '1')[0], [
    'whether the conviction that doubled this maximum can be counted in this score',
    'outRaiser',
  ]);
  /* A weapon that nobody has answered is a general finding with a sentence of its own. */
  assert.deepEqual(open(AGG, '1'), []);
});
test('every open question that a line can name at any score stands on its page or in the window for earlier convictions', () => {
  let named = 0;
  for (const e of list)
    for (const prs of ['0', '1', '2', '3', '4']) {
      const v = first(charge(e.id), { prs });
      if (!v.range) continue;
      const here = [...M.asksOf(v), ...M.questionsOf(v.row).map(q => q.id)],
        l = M.openOnRange(v);
      for (const x of l) {
        named++;
        const at = `${e.id} ${e.cite} with ${prs}: ${x.text}`;
        assert.ok(here.includes(x.ask), at);
        assert.ok(EARLIER[x.ask] || COUNT[x.ask] || M.questionsOf(v.row).some(q => q.id === x.ask), at);
        assert.match(x.text, /^(?:whether|which|how|for how|the) /, at);
        assert.doesNotMatch(x.text, /[.:]$/, at);
      }
      assert.equal(new Set(l.map(x => x.text)).size, l.length, e.id);
    }
  assert.ok(named > 3000, `${named} were named`);
});
/* § 2904(c) and § 5503(b) ask several things, and the link leads to the one that is named. */
test('where several questions decide one grade, the link leads to the one that is named', () => {
  const words = {};
  for (const e of list.filter(x => /§ (?:2904|5503)\b/.test(x.cite)))
    for (const one of [{}, { custodian: 'parent' }, { custodian: 'other' }, { publicIntent: 'yes' }, { alarm: 'yes' }])
      for (const two of [{}, { goodCause: 'yes' }, { goodCause: 'no' }, { paOrder: 'yes' }, { harmIntent: 'no' }])
        for (const [text, ask] of open(e.id, '1', { ...one, ...two })) (words[text] ||= new Set()).add(ask);
  const about = r =>
    Object.keys(words)
      .filter(t => r.test(t))
      .flatMap(t => [...words[t]]);
  assert.deepEqual([...new Set(about(/how many hours/))], ['custodyHours']);
  assert.deepEqual([...new Set(about(/child’s parent/))], ['custodian']);
  assert.deepEqual([...new Set(about(/substantial harm/))], ['harmIntent']);
});
/* The totals of a case with one charge name something open too, and the link there goes to the page of that charge. */
test('the link beside the totals leads to a question about what is named there first', () => {
  const at = (id, prs) => {
    const c = caseOf([charge(id, { dw: 'none' })], { prs, dates: { offense: DAY } }),
      v = M.caseView(c),
      [name] = openOn(v, c);
    return [name, name && askFor(v.live[0], name)];
  };
  assert.deepEqual(at(314, '1'), ['a finding that changes the gravity score', 'suicide']);
  assert.deepEqual(at(1944, '1'), ['what the refused test proves', 'refusedTest']);
  /* No question settles this one. */
  assert.deepEqual(at(1932, '1'), ['which of the two printed scores the court will use', undefined]);
  let led = 0;
  for (const { id } of list)
    for (const prs of ['0', '1', '2']) {
      const [name, ask] = at(id, prs);
      if (!ask) continue;
      led++;
      assert.equal(/^out/.test(ask), name === 'an earlier conviction that the score may have to leave out', name);
      assert.equal(!!EARLIER[ask], /^(?:whether )?earlier /.test(name), name);
    }
  assert.ok(led > 1000, `${led} led to a question`);
});
test('the line stands right under the range, before the weapon and before the rule about the score', () => {
  const t = page(DUI, '1'),
    at = w => {
      const i = t.search(w);
      assert.ok(i >= 0, `${w} is not on the page: ${t.slice(0, 900)}`);
      return i;
    };
  assert.match(t, /Still open: whether this score counts an earlier DUI conviction, and 1 more question\. Answer/);
  assert.match(t, /Not answered: deadly weapon\. The figures here are without it\. Answer/);
  assert.ok(at(/4–7/) < at(/Still open: whether/));
  assert.ok(at(/Still open: whether/) < at(/Not answered: deadly weapon/));
  assert.ok(at(/Not answered: deadly weapon/) < at(/An earlier DUI conviction is not scored on a DUI charge/));
  assert.match(page(RETAIL, '1', { facts: { outRaiser: 'yes' }, at: '1' }), /^(?!.*Still open: whether)/);
  /* Without a score there is no range, so there is nothing to stand under. */
  assert.doesNotMatch(page(DUI), /Still open: whether/);
});
test('Court view names none of it', () => {
  const c = caseOf([charge(DUI, { dw: 'none' })], { dates: { offense: DAY } }),
    t = flat(read.screen('Court', c, { tab: 'case' }).seen.join(' '));
  assert.match(t, /4 to 7|4–7/);
  assert.doesNotMatch(t, /Still open: whether this score/);
});

/* ---- 2. an answer about a score belongs to that number ---- */
test('a charge that is looked up shows an answer about the score only beside the score it was given for', () => {
  const s = caseOf([], { dates: { offense: DAY } }),
    look = (prs, at) =>
      M.lookedUp(s, { spec: { offense: DUI }, facts: { outDui: 'yes', dw: 'none' }, own: prs }, at).facts;
  assert.equal(look('1', '1').outDui, 'yes');
  assert.equal(look('2', '1').outDui, '');
  assert.equal(look('1', undefined).outDui, '');
  /* The other answers stay whatever the score is. */
  assert.equal(look('2', '1').dw, 'none');
  const facts = { outDui: 'yes', outBan: '', dw: 'used' };
  assert.deepEqual(M.toldIn(facts), { outDui: 'yes' });
  assert.deepEqual(M.untold(facts), { outDui: '', outBan: '', dw: 'used' });
});

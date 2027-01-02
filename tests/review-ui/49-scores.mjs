/* A05 and A03 of the accepted decisions, on the screens. A score of its own asks for its reason right where it stands, the reason goes with it, and what has to be checked before a figure is used stands beside that figure.
   At a score of 2: the firearm charge is OGS 18, 60-72 months at 2, 36-48 at 0 and 48-60 at 1. */
import { demo, seed, kept, charge, AGG, DUI, RETAIL } from './kit.mjs';
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
const GUN = 1104, // § 6105(a)(1), listed felony, in possession, F-1
  FIRST = 2031, // § 3802(c), first offense
  ASSUMED = 'Prior record score assumed. Confirm what still counts for each charge before using the combined figure.';
export default ({ test, open, tab, close, assert }) => {
  const said = async (p, s, n = 0) => flat(await p.locator(s).nth(n).innerText()),
    case2 = o => demo({ prs: '2', charges: [charge('a1', AGG), charge('a2', GUN), charge('a3', DUI)], ...o }),
    start = async (c, size = 'phone', o) => {
      const p = await open(size, o);
      await seed(p, c);
      await tab(p, 'Case');
      return p;
    },
    detail = async (p, n) => {
      await p.locator('.charge-row, .counts button.line-main, .line .line-main').nth(n).click();
      await p.waitForSelector('.detail');
    },
    why = p => p.locator('.detail select[data-id=own-why]'),
    /* The app writes a moment after an edit. */
    stored = async (p, i) => {
      await p.waitForTimeout(400);
      return (await kept(p)).charges[i];
    };

  /* Since December 28, 2026 the score itself stands before the first figure with the word “assumed”, and what to confirm about it comes right after the figures, so that the figures are in the first view of a phone. A score of its own that nobody explained still comes before them. */
  test('A05 the totals of the case say what the score rests on, before the first figure, and what to confirm right after', async () => {
    const p = await start(case2()),
      order = () =>
        p.evaluate(() => {
          const top = e => e && e.getBoundingClientRect().top;
          return {
            basis: top(document.querySelector('.totals [data-id=case-score]')),
            figure: top(document.querySelector('.totals .tr.range')),
            last: top([...document.querySelectorAll('.totals .tr')].pop()),
            check: top(
              [...document.querySelectorAll('.totals .checks')].find(e =>
                /Prior record score assumed/.test(e.innerText),
              ),
            ),
            open: top(document.querySelector('.totals .still-open')),
          };
        });
    assert.match(await said(p, '.totals [data-id=case-score]'), /^Prior record score 2, assumed$/);
    assert.ok((await said(p, '.totals .trs + .checks')).startsWith(ASSUMED));
    const y = await order();
    assert.ok(y.basis < y.figure && y.last < y.check, JSON.stringify(y));
    if (y.open) assert.ok(y.check < y.open, JSON.stringify(y));
    /* A score that was checked against the record needs no such words. */
    await seed(
      p,
      case2({
        prsBasis: 'record',
        history: { dui: 'none', list: [] },
        charges: [charge('a1', AGG), charge('a2', GUN)],
      }),
    );
    await tab(p, 'Case');
    assert.equal(await p.locator('.totals .checks').count(), 0);
    await close(p);
  });

  test('A05 a score of its own asks why, and says that no reason is there until one is picked', async () => {
    const p = await start(case2());
    await detail(p, 1);
    assert.equal(await why(p).count(), 0, 'a charge with the case score has nothing to explain');
    await p.locator('.detail .link', { hasText: 'Score separately' }).click();
    await p.locator('.detail .prs button, .detail .strip button').first().click();
    await why(p).waitFor();
    assert.equal((await stored(p, 1)).own, '0');
    assert.equal(
      await said(p, '.detail .checks'),
      'Score 0 for this charge only, no reason entered. Enter which conviction was left out before using the figures.',
    );
    const choices = (await why(p).locator('option').allInnerTexts()).map(flat);
    assert.ok(choices.includes('The conviction behind the ban left out (open question)'), choices.join(' | '));
    assert.ok(!choices.includes('Earlier DUI convictions left out'), 'that rule is for a DUI charge');
    await why(p).selectOption('outBan');
    assert.equal(
      await said(p, '.detail .checks'),
      'Score 0 for this charge only, the conviction behind the ban left out, an open question under 204 Pa. Code § 303a.4(b)(4)(i).',
    );
    assert.equal((await stored(p, 1)).facts.outBan, 'yes');
    await close(p);
  });

  test('A05 the Case page names each separate score with its reason, or that it has none', async () => {
    const own = o =>
        case2({ charges: [charge('a1', AGG), { ...charge('a2', GUN), own: '0', ...o }, charge('a3', DUI)] }),
      p = await start(own({}));
    assert.match(
      await said(p, '.totals .checks'),
      /Charge 2: score 0 for this charge only, no reason entered\. Enter which conviction was left out before using the figures\./,
    );
    await seed(p, own({ ownWhy: 'lapsed' }));
    await tab(p, 'Case');
    assert.match(
      await said(p, '.totals .checks'),
      /Charge 2: score 0 for this charge only, a lapsed conviction left out, 204 Pa\. Code § 303a\.4\(b\)\(4\)\(iii\), \(c\)\./,
    );
    await close(p);
  });

  test('A05 the case score again takes the reason away, and Undo brings both back', async () => {
    const p = await start(
      case2({ charges: [charge('a1', AGG), { ...charge('a2', GUN, { outBan: 'yes' }), own: '0' }, charge('a3', DUI)] }),
    );
    await detail(p, 1);
    assert.equal(await why(p).inputValue(), 'outBan');
    await p.locator('.detail .link', { hasText: 'Use the case score' }).click();
    assert.equal(await why(p).count(), 0);
    let x = await stored(p, 1);
    assert.deepEqual([x.own ?? null, x.ownWhy ?? null, x.facts.outBan], [null, null, '']);
    await p.locator('.toast button', { hasText: 'Undo' }).click();
    x = await stored(p, 1);
    assert.deepEqual([x.own, x.facts.outBan], ['0', 'yes']);
    await close(p);
  });

  test('A05 an answer about one score does not stay for another score', async () => {
    const p = await start(case2({ charges: [charge('a3', DUI, { outDui: 'no' }), charge('a4', RETAIL)] }));
    await detail(p, 0);
    assert.match(await said(p, '.detail'), /You answered that this score counts an earlier DUI conviction/);
    await p.locator('.detail .link', { hasText: 'Score separately' }).click();
    await p.locator('.detail .prs button, .detail .strip button').nth(1).click();
    const x = await stored(p, 0);
    assert.deepEqual([x.own, x.facts.outDui], ['1', '']);
    assert.doesNotMatch(await said(p, '.detail'), /You answered that this score counts/);
    await close(p);
  });

  test('A05 both ends of the open score stand under each other on the charge page, each with its score', async () => {
    for (const size of ['small', 'phone', 'desk']) {
      const p = await start(case2(), size);
      await detail(p, 1);
      const ways = (await p.locator('.detail .other-ranges .way').allInnerTexts()).map(flat);
      assert.deepEqual(ways, ['36 to 48 months with PRS 0', 'or 48 to 60 months with PRS 1'], size);
      assert.match(
        await said(p, '.detail .other-ranges'),
        /PRS 0 if no other conviction counts\. PRS 1 if one or two misdemeanors do\./,
      );
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 0, `${size}: ${over} px too wide`);
      await close(p);
    }
  });

  test('A03 a DUI charge says on its page that the number of the offense is only the filed description, until the record agrees', async () => {
    for (const [id, words] of [
      [
        FIRST,
        /First offense is the filed description\. Confirm the prior record before relying on this grade, minimum or fine\./,
      ],
      [
        DUI,
        /Second offense is the filed description\. Confirm the prior record before relying on this grade, minimum or fine\./,
      ],
    ]) {
      const p = await start(demo({ prs: '0', charges: [charge('a1', id)] }));
      await detail(p, 0);
      assert.match(await said(p, '.detail .hero'), words);
      /* It stands near the figure, before the facts and the questions. */
      assert.ok(
        await p.evaluate(() => {
          const a = document.querySelector('.detail .checks'),
            b = document.querySelector('.detail [data-part=facts], .detail [data-part=law]');
          return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        }),
      );
      await close(p);
    }
    const p = await start(demo({ prs: '0', charges: [charge('a1', FIRST)], history: { dui: 'none', list: [] } }));
    await detail(p, 0);
    assert.doesNotMatch(await said(p, '.detail'), /is the filed description/);
    await close(p);
  });
  test('the closed row with the five scores begins a new sentence after a range that ends as one', async () => {
    /* A first offense at the highest rate: 72 hours are the least and the most of the range at a score of 0, so both ranges beside it are none, each with its reason. */
    const p = await start(demo({ prs: '0', charges: [charge('a1', FIRST, { offenseDate: '2026-03-01' })] }));
    await detail(p, 0);
    const row = await said(p, '.detail [data-part=scores] .fold');
    assert.match(
      row,
      /With this score, mitigated none\. The mandatory minimum is the lowest sentence allowed\. Aggravated none/,
    );
    assert.doesNotMatch(row, /\.,/);
    await close(p);
  });
};

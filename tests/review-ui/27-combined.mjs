/* Item 2 of the repair list of December 26, 2026 [D03, D04, D19]. Two results that are both established stand together on Case, in Court view and in what is read aloud, before each of them alone and before the ordinary figures.
   The figures are worked out by hand at the top of tests/review-27.test.mjs. */
import { charge, demo, seed } from './kit.mjs';
export default ({ test, open, tab, assert, close }) => {
  /* On a wide screen the name in each cell is there for a screen reader alone, and Safari's engine gives out the name and the figure without the space between them. */
  const flat = t =>
      t
        .replace(/[\u200b\u2060]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .replace(/(Concurrent|Consecutive)(?=\d)/g, '$1 '),
    text = async (p, at = 'main') => flat(await p.locator(at).innerText()),
    /* The program ended on June 15, 2021. The DUI of January 5, 2026 led to a conviction under § 3802(h)(1) on April 14. */
    H1 = {
      id: 'd1',
      kind: 'dui',
      what: 'h1',
      state: 'pa',
      offense: '2026-01-05',
      completed: '2021-06-15',
      convicted: '2026-04-14',
      sentenced: '2026-04-14',
      seen: 'yes',
    },
    start = async (ruling, size) => {
      const p = await open(size);
      await seed(
        p,
        demo({
          charges: [charge('a1', 98), charge('a2', 2034), charge('a3', 595)],
          dates: { offense: '2026-08-12' },
          history: {
            violent: ruling ? 'some' : 'none',
            sexual: 'none',
            dui: 'some',
            older: '',
            list: [H1],
            notice: {},
            ruling: { violent: ruling },
          },
        }),
      );
      await tab(p, 'Case');
      return p;
    },
    BOTH =
      /With two or more earlier crimes of violence, as the court ruled \(charge 1, § 9714\), and an earlier § 3802\(h\)\(1\) conviction, as entered \(charge 2, §§ 3803, 3804\), together/;
  test('D03 Case: the two established results together, then each alone, then the ordinary figures', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await start('two', size),
        said = await text(p),
        from = said.search(/Total exposure/),
        total = said.slice(from, said.search(/Ordinary fine/)),
        [longest, rest] = total.split(/(?=Ordinary maximum)/);
      /* Corrected by hand on December 27, 2026, for accepted decision A02: the figures are the same, and a maximum that is only the pair of a mandatory minimum reads “or more”. */
      assert.match(longest, new RegExp(BOTH.source + ' Concurrent 57 years or more Consecutive 64 years or more'));
      assert.match(
        longest,
        /With two or more earlier crimes of violence alone, .* Concurrent 50 years or more Consecutive 62 years or more/,
      );
      assert.match(
        longest,
        /With an earlier § 3802\(h\)\(1\) conviction alone, .* Concurrent 27 years Consecutive 34 years/,
      );
      assert.match(
        longest,
        /With two qualifying priors, 25 to 50 years illustrates one term\. A longer sentence may be possible\. Life requires a separate decision\./,
      );
      assert.match(rest, /Ordinary maximum Concurrent 20 years Consecutive 32 years/);
      assert.match(rest, new RegExp(BOTH.source + ' 26 years '));
      /* Ninety days belong to the ordinary DUI, so they never follow the year of the raised one. */
      assert.doesNotMatch(total, /26 years (?:plus|and) 90 days|\b(?:69|71) years/);
      await close(p);
    }
  });
  test('D03 without the ruling the raised DUI stands alone, and nothing of the combined result is left', async () => {
    const p = await start(''),
      said = await text(p);
    assert.match(said, /With an earlier § 3802\(h\)\(1\) conviction, as entered .*27 years.*34 years/);
    assert.doesNotMatch(said, /earlier crimes of violence alone|as the court ruled|\b57 years|\b64 years|\b26 years\b/);
    await close(p);
  });
  test('D03 Court view: the page with the totals has the combined result', async () => {
    const p = await start('two');
    await p
      .getByRole('button', { name: /Court view/ })
      .first()
      .click();
    await p.waitForSelector('.court');
    /* The heading of the page alone: since December 27, 2026 every page has a button “Totals” in its head. */
    for (let i = 0; i < 6 && !/All charges/i.test(await p.locator('.court > header').innerText()); i++) {
      await p.locator('.court [aria-label=Next]').click();
      await p.waitForTimeout(120);
    }
    const said = await text(p, '.court .page:not([inert])');
    assert.match(said, /57 years/);
    assert.match(said, /64 years/);
    assert.match(said, /26 years/);
    assert.doesNotMatch(said, /26 years (?:plus|and) 90 days|\b(?:69|71) years/);
    await close(p);
  });
};

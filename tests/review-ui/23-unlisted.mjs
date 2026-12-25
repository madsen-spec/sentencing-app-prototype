/* Item 23 [M01]. The scores for unlisted offenses on a phone 320 pixels wide: the words of § 303a.11, straight columns, and nothing cut off. The figures are those of tests/fixtures/omnibus-303a.11.txt. */
import { wrong } from './24-numbers.mjs';
const GENERAL = [
    ['F-1, maximum over 20 years', '22', 'Prior offense group 3 or 4'],
    ['Other F-1', '14', 'Prior offense group 3'],
    ['F-2', '11', 'Prior offense group 3'],
    ['F-3 or unclassified felony', '9', 'Prior offense group 2'],
    ['M-1', '7', 'Prior offense group 1'],
    ['M-2', '4', 'Prior offense group 1'],
    ['M-3 or unclassified misdemeanor', '2', 'Prior offense group 1'],
  ],
  INFLUENCE = [
    ['1 year or more', '13', 'one more for each later offense, up to 15'],
    ['90 days to under 1 year', '9'],
    ['30 days to under 90 days', '8'],
    ['Under 30 days', '7'],
    ['6 months of probation', '4'],
  ];
/* The rows of a table, and how far the right edges of its scores lie apart. */
const table = t => {
  const edges = [...t.querySelectorAll('tbody td:nth-child(2)')].map(d => {
    const r = document.createRange();
    r.selectNodeContents(d);
    return r.getBoundingClientRect().right;
  });
  return {
    /* The name, the score, and the line under the name. */
    rows: [...t.querySelectorAll('tbody tr')].map(r =>
      [r.cells[0], r.cells[1], r.querySelector('small')]
        .filter(Boolean)
        .map(c => c.firstChild.data.replace(/\u2060/g, '').replace(/\u00a0/g, ' ')),
    ),
    apart: Math.max(...edges) - Math.min(...edges),
  };
};
export default ({ test, open, tab, text, assert, close }) => {
  const plain = t =>
    t
      .replace(/\u2060/g, '')
      .replace(/[\u00a0\n]+/g, ' ')
      .replace(/ +/g, ' ');
  for (const big of [undefined, 165])
    test(`M01 the scores for unlisted offenses on a phone 320 wide${big ? `, text at ${big}%` : ''}`, async () => {
      const p = await open('small', { big });
      await tab(p, 'Matrix');
      const fold = p.locator('.omni button.fold');
      assert.equal(await fold.getAttribute('aria-expanded'), 'false');
      await fold.click();
      const said = plain(await text(p, '.omni'));
      assert.match(said, /only for an offense that the Commission does not list\. A listed score always controls\./);
      const [general, influence] = await p
        .locator('.omni table')
        .evaluateAll((l, f) => l.map(eval('(' + f + ')')), String(table));
      assert.deepEqual(general.rows, GENERAL);
      assert.deepEqual(influence.rows, INFLUENCE);
      assert.ok(general.apart < 0.6 && influence.apart < 0.6, 'the scores stand in one column');
      assert.deepEqual(await p.evaluate(wrong), [], 'matrix');
      await tab(p, 'Charges');
      await p.locator('button.row', { hasText: 'Unlisted offense' }).click();
      await p.waitForSelector('.sheet');
      const { height } = await p.locator('.sheet-body').boundingBox();
      assert.ok(height > 568 / 2, `only ${Math.round(height)} pixels are left for the grades`);
      const sheet = plain(await text(p, '.sheet'));
      assert.match(
        sheet,
        /Use this score only for an offense that the Commission does not list\. A listed score always controls\./,
      );
      assert.match(sheet, /The prior offense group shown is the default/);
      assert.deepEqual(await p.evaluate(wrong), [], 'choice of the grade');
      await p.locator('.sheet button', { hasText: /F-\u2060?3/ }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
      /* The choice opens the charge. */
      await p.waitForSelector('.detail');
      assert.match(
        plain(await text(p, '.detail')),
        /Use this score only for an offense that the Commission does not list/,
      );
      assert.deepEqual(await p.evaluate(wrong), [], 'charge');
      await close(p);
    });
};

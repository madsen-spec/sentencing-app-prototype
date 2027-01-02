/* Item 18, the public test version [E14]: it never hands a client's summary to another app. A reviewer can look at the summary and save it on the device, with the words that it is not for a real client. The lawyer's own reports keep the share sheet. Only the web build has this, so the plain build is checked for the opposite. */
import { kept, seed, weapon } from './kit.mjs';

const plain = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, tab, row, assert, browser, url, WEB }) => {
  test(`E14 ${
    WEB ? 'the public test version only saves the client summary, and shares' : 'the app shares'
  } the lawyer’s reports`, async () => {
    const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
        acceptDownloads: true,
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      }),
      p = await c.newPage(),
      /* What the app itself says. The first page of the PDF stands in the preview since December 28, 2026, and a client’s page has such words of its own in every version. */
      sheet = async () =>
        plain(
          await p.locator('.sheet').evaluate(e => {
            const x = e.cloneNode(true);
            x.querySelectorAll('.page-one').forEach(y => y.remove());
            return x.textContent;
          }),
        ),
      ready = words => p.locator('.sheet .btn:not([disabled])', { hasText: words }).waitFor();
    p.setDefaultTimeout(9000);
    p.trouble = [];
    /* A phone that opens a share sheet for a PDF. It notes what it was given. */
    await p.addInitScript(() => {
      window.__shared = [];
      navigator.canShare = () => true;
      navigator.share = async x => void window.__shared.push(x.files[0].name);
    });
    await p.goto(url);
    await p.waitForSelector('.tabs');
    await seed(p, weapon({ dates: { offense: '2026-03-01' } })); // the client summary waits for a day of the offense
    await tab(p, 'Case');
    await row(p, 'Client summary').click();
    const name = /^TEST_Colloquy_As-charged_Client-summary_v\d{8}-\d{6}\.pdf$/;
    if (WEB) {
      await ready('Save test PDF');
      assert.equal(await p.locator('.sheet .btn', { hasText: 'Share' }).count(), 0);
      assert.match(await sheet(), /not for a real client/i);
      const d = p.waitForEvent('download');
      await p.locator('.sheet .btn', { hasText: 'Save test PDF' }).click();
      assert.match((await d).suggestedFilename(), name);
      assert.deepEqual(await p.evaluate(() => window.__shared), []);
    } else {
      await ready('Share test PDF');
      assert.doesNotMatch(await sheet(), /not for a real client/i);
      await p.locator('.sheet .btn', { hasText: 'Share test PDF' }).click();
      await p.waitForFunction(() => window.__shared.length);
      assert.match((await p.evaluate(() => window.__shared))[0], name);
    }
    await p.waitForSelector('.sheet', { state: 'detached' });
    await row(p, 'Short report').click();
    await ready('Share test PDF');
    assert.doesNotMatch(await sheet(), /not for a real client/i);
    /* Nothing of this changed the case. */
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.equal((await kept(p)).charges.length, 3);
    await c.close();
  });
};

/* Repair item 9 on the screen: the summary offenses that the search did not know [M01, M02, M03, M04, U05], a section number that stands in two titles, no gravity score for a summary offense, and the day of a suspicion [U06, U07]. */
import { demo, seed, kept, charge, unfold } from './kit.mjs';
const DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense
  HARASSMENT = 129; // 18 Pa.C.S. § 2709(a)(1), M-3 after a violation of an order under 23 Pa.C.S. § 6108
const flat = t =>
  t
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
export default ({ test, open, tab, find, close, assert }) => {
  const said = async (p, s) => flat(await p.locator(s).first().innerText()),
    hits = async p => (await p.locator('.results .line').allInnerTexts()).map(flat),
    /* The citation stands once above the lines that share it. */
    cites = async p => (await p.locator('.results .hit h2').allInnerTexts()).map(flat),
    look = async (p, q) => {
      await tab(p, 'Charges');
      await find(p, q);
      await p.waitForSelector('.results');
      await p.waitForTimeout(150);
    },
    filed = async p => {
      await p.waitForTimeout(400);
      const c = await kept(p);
      return c ? c.charges.map(x => x.spec.offense ?? x.spec.own) : [];
    };

  test('M01 harassment: the ordinary summary offense stands first, and the page of the charge says so', async () => {
    const p = await open();
    await seed(p, demo({ charges: [], prs: null }));
    await look(p, '18 Pa.C.S. § 2709(a)(1)');
    const l = await hits(p);
    assert.deepEqual(await cites(p), ['18 Pa.C.S. § 2709(a)(1)']);
    assert.match(l[0], /summary offense/);
    assert.doesNotMatch(l[0], /M-?3|Misdemeanor/);
    assert.match(l[1], /prev|order/i);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'facts', 'law'); // the questions stand behind their rows since December 28, 2026
    const t = await said(p, '.detail');
    assert.match(t, /Summary/);
    assert.match(t, /90 days/);
    assert.match(t, /\$300/);
    assert.doesNotMatch(t, /Gravity score ?\d/, 'a summary offense has no score');
    /* One degree higher only after an earlier violation. An order that is in force is no answer. */
    assert.match(t, /Had the person already violated a § 6108 protection order/);
    assert.match(t, /An order that is only in force does not count\./);
    await close(p);
  });

  test('M02 a section number in two titles: the search names both before anyone picks, and a typed title ends the question', async () => {
    const p = await open();
    await look(p, '6308');
    assert.equal(
      await said(p, '.results .notice.stop'),
      'Check the title on the original page. Section 6308 is in Title 18, the Crimes Code, and in Title 75, the Vehicle Code. These are different offenses.',
    );
    const l = await cites(p);
    assert.equal(l[0], '18 Pa.C.S. § 6308(a)');
    assert.ok(l.some(x => /^75 Pa\.C\.S\. § 6308/.test(x)));
    await look(p, '18 § 6308');
    assert.equal(await p.locator('.results .notice.stop').count(), 0);
    assert.deepEqual(await cites(p), ['18 Pa.C.S. § 6308(a)']);
    /* It can be added, and it stays after a reload. */
    await p.locator('.results .add').first().click();
    assert.equal((await filed(p)).length, 1);
    await p.reload();
    await p.waitForSelector('.tabs');
    await tab(p, 'Case');
    assert.match(flat(await p.locator('.case .line').first().innerText()), /Underage alcohol.*first violation/);
    await close(p);
  });

  test('U05 nothing found: the page says that a summary offense has no gravity score, before it offers one for a felony or misdemeanor', async () => {
    const p = await open();
    await look(p, '18 § 3111');
    const t = await said(p, '.results');
    assert.match(t, /A summary offense is not on the lists and has no gravity score\./);
    assert.match(t, /do not choose a score for one\./);
    assert.match(t, /Use an omnibus score for a felony or misdemeanor/);
    assert.ok(t.indexOf('has no gravity score') < t.indexOf('Use an omnibus score'));
    await close(p);
  });

  test('M04 towing: the fines are shown, and the class, the jail term and the score are left to counsel', async () => {
    const p = await open();
    /* The section is in effect since December 17, 2026. The day was January 5, 2027 here, and an offense cannot have a day that is still to come. */
    await seed(p, demo({ charges: [], prs: null, dates: { offense: '2026-12-18' } }));
    await look(p, '18 § 7332(b)');
    const l = await hits(p);
    assert.equal(l.length, 2);
    assert.match(l[0], /first violation/);
    assert.match(l[1], /second or later violation/);
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    const t = await said(p, '.detail');
    assert.match(t, /Up to \$2,500/);
    assert.match(t, /The statute names no jail term/);
    assert.match(t, /It names no grade and no jail term\./);
    assert.doesNotMatch(t, /Gravity score ?\d|Up to \d+ (?:days|months|years)/);
    await close(p);
  });

  test('M03 careless driving and an open container: a fine, no jail, and no guideline range', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', DUI)] }));
    for (const [q, fine] of [
      ['75 § 3714(a)', /\$25\b/],
      ['75 § 3809', /\$25\b/],
    ]) {
      await look(p, q);
      await p.locator('.results .add').first().click();
      await p.waitForTimeout(300);
      await p.locator('.results .line-main').first().click();
      await p.waitForSelector('.detail');
      const t = await said(p, '.detail');
      assert.match(t, fine, q);
      assert.match(t, /No jail/i, q);
      assert.doesNotMatch(t, /Gravity score ?\d/, q);
      await p.locator('.bar .back').click();
    }
    /* The DUI beside them keeps its own figures. */
    await tab(p, 'Case');
    const lines = (await p.locator('.case .line').allInnerTexts()).map(flat);
    assert.equal(lines.length, 3);
    assert.match(lines[0], /months/);
    assert.ok(lines.slice(1).every(x => !/\d+ to \d+ months/.test(x)));
    await close(p);
  });

  test('U06 the day of a suspicion is asked of someone who works with children, and of no one else', async () => {
    const p = await open(),
      ASK = /had cause to suspect someone/,
      CHILD = 1211, // § 6312(d), child sexual abuse material
      sheet = async () => {
        await tab(p, 'Case');
        await p.locator('[data-id="history"]').click();
        await p.waitForSelector('.sheet');
        const t = await said(p, '.sheet');
        await p.keyboard.press('Escape');
        await p.waitForSelector('.sheet', { state: 'detached' });
        return t;
      };
    await seed(p, demo({ charges: [charge('a1', CHILD)] }));
    assert.doesNotMatch(await sheet(), ASK);
    await seed(p, demo({ charges: [charge('a1', CHILD)], profile: { children: true } }));
    const t = await sheet();
    assert.match(t, ASK);
    assert.match(t, /The day of the offense, of the charge or of a report does not\./);
    /* Another charge brings no such day. */
    await seed(p, demo({ charges: [charge('a1', HARASSMENT)], profile: { children: true } }));
    assert.doesNotMatch(await sheet(), ASK);
    await close(p);
  });
};

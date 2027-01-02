/* Item 10 [A01, A04, U03, R01, B03, E05]. Guns, custody, protection orders and contempt on the screen: what is asked and when, what stands first, what stays when a charge goes, and what a courtroom never sees. The law behind each date is tested in tests/review-10.test.mjs. */
import { demo, charge, discard, seed, kept, toPlea, AGG } from './kit.mjs';
const SIMPLE = 85; // § 2701(a)(1), M-2
export default ({ test, open, tab, add, court, close, look, assert }) => {
  const flat = t => t.replace(/[\u200b\u2060]/g, '').replace(/[\u00a0\s]+/g, ' '),
    said = async (p, s) => flat(await p.locator(s).first().innerText()),
    pad = n => String(n).padStart(2, '0'),
    /* Pennsylvania clock time, so many hours from now. */
    hours = n => {
      const x = Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/New_York',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        })
          .formatToParts(Date.now() + n * 36e5)
          .map(y => [y.type, y.value]),
      );
      return `${x.year}-${x.month}-${x.day}T${x.hour}:${x.minute}`;
    },
    /* A calendar day, so many days from today, and the way the app writes it. Counted here by hand and not by the app. */
    day = n => {
      const [y, m, d] = hours(0).slice(0, 10).split('-').map(Number),
        x = new Date(Date.UTC(y, m - 1, d + n));
      return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
    },
    long = t =>
      new Date(t.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', {
        timeZone: 'UTC',
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    facts = o => ({
      paper: '',
      carry: '',
      notice: '',
      county: '',
      custody: {},
      orders: [],
      contempts: [],
      victim: {},
      done: {},
      proof: {},
      ...o,
    }),
    ORDER = {
      id: 'o1',
      kind: 'final',
      county: 'Berks',
      entered: hours(-3),
      served: hours(-1),
      until: day(900),
      surrender: 'yes',
      hearing: 'yes',
      partner: 'yes',
      restrains: 'yes',
      threat: 'yes',
    },
    CASE = {
      id: 'k1',
      how: 'private',
      economic: 'no',
      kind: 'final',
      order: 'Berks',
      violation: 'Northampton',
      filed: day(-1),
      approval: '',
      decided: '',
      heard: '',
      result: '',
    },
    /* Every private answer that this item asks about, with all that can follow. */
    full = (o = {}) =>
      demo({
        charges: [charge('a1', AGG), charge('a2', SIMPLE)],
        offer: [charge('b1', SIMPLE)],
        profile: { gun: true, family: true, order: true, noncitizen: false, children: false },
        events: [{ id: 'e0', kind: 'arrest', at: hours(-30) }],
        risks: facts({
          paper: 'information',
          carry: 'yes',
          custody: { met: 'yes', change: day(-1), set: 'no' },
          orders: [ORDER],
          contempts: [CASE],
        }),
        ...o,
      }),
    ask = (p, id, word) => p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name: word, exact: true }),
    /* A follow-up question by its words, inside a part of the sheet. */
    radio = (p, part, name, word) =>
      p
        .locator(`.sheet ${part}`)
        .getByRole('radiogroup', { name, exact: true })
        .getByRole('radio', { name: word, exact: true }),
    pick = (p, part, name, word) =>
      p.locator(`.sheet ${part}`).getByRole('combobox', { name, exact: true }).selectOption({ label: word }),
    /* A day, by the words above its field. */
    dayIn = (p, part, name) =>
      p
        .locator(`.sheet ${part} label.ask-row`)
        .filter({ has: p.locator('b', { hasText: new RegExp('^' + name + '$') }) })
        .locator('input[type=date]'),
    about = async p => {
      await p.locator('[data-id=about]').click();
      await p.waitForSelector('.sheet');
    },
    save = async p => {
      await p.locator('.sheet .btn', { hasText: 'Save' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    cancel = async p => {
      await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
      await p.waitForSelector('.sheet', { state: 'detached' });
    },
    row = (p, id) => p.locator(`.first [data-id=duty-${id}]`),
    rows = async p => (await p.locator('.first [data-id^=duty-]').allInnerTexts()).map(flat),
    /* What sticks out of the sheet or of the page. */
    wide = p =>
      p.evaluate(() => {
        const b = document.querySelector('.sheet-body');
        return [b ? b.scrollWidth - b.clientWidth : 0, document.documentElement.scrollWidth - innerWidth];
      });

  test('P10 the facts are asked only after a Yes, start unknown, and are kept apart from the answers', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', AGG)] }));
    await tab(p, 'Case');
    /* The row names three subjects and counts the others since December 28, 2026. The sheet behind it has them all. */
    assert.match(
      (await said(p, '.first [data-id=asks]')).trim(),
      /^Ask in private Firearms, citizenship, custody and \d+ more$/,
    );
    await about(p);
    for (const [id, part] of [
      ['gun', 'gun'],
      ['family', 'family'],
      ['order', 'order'],
    ]) {
      assert.equal(await p.locator(`.sheet [data-id=facts-${part}]`).count(), 0, id + ' asks before a Yes');
      await ask(p, id, 'No').click();
      assert.equal(await p.locator(`.sheet [data-id=facts-${part}]`).count(), 0, id + ' asks after a No');
      await ask(p, id, 'Yes').click();
      assert.equal(await p.locator(`.sheet [data-id=facts-${part}]`).count(), 1, id + ' does not ask after a Yes');
    }
    await ask(p, 'family', 'Not known').click();
    await ask(p, 'order', 'Not known').click();
    /* Not known is where each one starts. */
    assert.equal(
      await p.locator('.sheet').getByRole('combobox', { name: 'Charging paper on file', exact: true }).inputValue(),
      '',
    );
    assert.equal(
      await radio(p, '[data-id=facts-gun]', 'A license to carry', 'Not known').getAttribute('aria-checked'),
      'true',
    );
    await pick(p, '[data-id=facts-gun]', 'Charging paper on file', 'Information');
    await radio(p, '[data-id=facts-gun]', 'A license to carry', 'Yes').click();
    await dayIn(p, '[data-id=facts-gun]', 'Date the sheriff’s notice ending the license to carry was received').fill(
      day(-2),
    );
    await save(p);
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual(c.profile, { gun: true }); // the answers hold no fact of the case
    assert.equal(c.risks.paper, 'information');
    assert.equal(c.risks.carry, 'yes');
    assert.equal(c.risks.notice, day(-2));
    const guns = flat(await row(p, 'gun-pending').innerText());
    assert.match(guns, /In force/);
    assert.match(guns, /may not ship, transport or receive a gun or ammunition/);
    assert.doesNotMatch(guns, /possess|may not have/i);
    /* Five days from the notice, counted here. */
    assert.ok(flat(await row(p, 'gun-license').innerText()).includes(long(day(3))));
    /* A complaint is another answer. Cancel keeps nothing of it. */
    await about(p);
    await pick(p, '[data-id=facts-gun]', 'Charging paper on file', 'Criminal complaint only');
    await p.locator('.sheet .btn', { hasText: 'Cancel' }).click();
    await discard(p); // it asks first since December 30, 2026
    await p.waitForTimeout(400);
    assert.equal((await kept(p)).risks.paper, 'information');
    await about(p);
    assert.equal(
      await p.locator('.sheet').getByRole('combobox', { name: 'Charging paper on file', exact: true }).inputValue(),
      'information',
    );
    await pick(p, '[data-id=facts-gun]', 'Charging paper on file', 'Criminal complaint only');
    await save(p);
    assert.match(flat(await row(p, 'gun-pending').innerText()), /A complaint alone does not start this ban/);
    await close(p);
  });

  test('P10 an order and a contempt case are entered one by one, and stay when the last charge goes', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', SIMPLE)] }));
    await tab(p, 'Case');
    await about(p);
    await ask(p, 'order', 'Yes').click();
    const box = n => `[data-id=facts-order] .one-of:nth-of-type(${n + 1})`;
    await p.locator('.sheet .btn', { hasText: 'Add a protection order' }).click();
    await pick(p, box(0), 'Kind of order', 'Final');
    await pick(p, box(0), 'County that entered it', 'Berks');
    await dayIn(p, box(0), 'Last day of the order').fill(day(400));
    await p.locator('.sheet .btn', { hasText: 'Add a contempt case' }).click();
    await pick(p, box(1), 'How it was started', 'Private complaint');
    await pick(p, box(1), 'Kind of order it is about', 'Final');
    await pick(p, box(1), 'County that entered the order', 'Berks');
    await pick(p, box(1), 'County where it is said to have been broken', 'Berks');
    await dayIn(p, box(1), 'Day it was filed').fill(day(-1));
    /* A second one, added by mistake. */
    await p.locator('.sheet .btn', { hasText: 'Add another protection order' }).click();
    assert.equal(await p.locator('.sheet .one-of').count(), 3);
    await p.locator('.sheet .one-of').nth(1).getByRole('button', { name: 'Remove' }).click();
    assert.equal(await p.locator('.sheet .one-of').count(), 2);
    await save(p);
    await p.waitForTimeout(400);
    let c = await kept(p);
    assert.equal(c.risks.orders.length, 1);
    assert.equal(c.risks.contempts.length, 1);
    assert.deepEqual(c.profile, { order: true });
    assert.ok(flat(await row(p, 'order-force').innerText()).includes('Final order of Berks County'));
    assert.match(flat(await row(p, 'contempt-approval').innerText()), /District Attorney/);
    /* Ten days from filing, counted here. */
    assert.ok(flat(await row(p, 'contempt-case').innerText()).includes(long(day(9))));
    /* Berks County: the app knows no local rule and says so. */
    assert.equal(await row(p, 'contempt-local').count(), 0);
    await row(p, 'contempt-case').click();
    assert.match(await said(p, '.sheet'), /No local rule is in the app for Berks County/);
    assert.match(await said(p, '.sheet'), /fine of \$300 to \$1,000/);
    /* From there to the facts, and the county of the violation is another one. */
    await p.getByRole('button', { name: 'Change the facts behind this' }).click();
    await p.waitForSelector('.sheet [data-id=facts-order]');
    await pick(p, box(1), 'County where it is said to have been broken', 'Northampton');
    await save(p);
    /* Northampton's order turns on a fact that nobody has entered, so the app asks for it. */
    assert.equal(await row(p, 'contempt-local').count(), 0);
    await row(p, 'contempt-case').click();
    assert.match(
      await said(p, '.sheet'),
      /applies depends on whether only support or other money terms were broken\. Ask/,
    );
    await p.getByRole('button', { name: 'Change the facts behind this' }).click();
    await p.waitForSelector('.sheet [data-id=facts-order]');
    await radio(p, box(1), 'Only support or other money terms were broken', 'No').click();
    await save(p);
    const local = flat(await row(p, 'contempt-local').innerText());
    assert.match(local, /Northampton County/);
    assert.match(local, /PFA Office/);
    /* The only charge is withdrawn. The order and the contempt case are not. */
    await p.locator('.line-main').first().click();
    await p.getByRole('button', { name: 'Remove from the case' }).click();
    if (await p.locator('.detail').count()) await p.locator('.back').click();
    await p.waitForSelector('.taken-out');
    await p.waitForTimeout(400);
    c = await kept(p);
    assert.equal(c.charges.length, 0);
    assert.equal(c.risks.orders.length, 1);
    assert.equal(await row(p, 'order-force').count(), 1);
    assert.equal(await row(p, 'contempt-case').count(), 1);
    assert.equal(await row(p, 'contempt-local').count(), 1);
    await close(p);
  });

  test('P10 the 24 hours under an order close only with a day and an hour, and each step has its own proof', async () => {
    const p = await open();
    await seed(p, full());
    await tab(p, 'Case');
    /* 24 hours from the entry of the final order, which came before its service. */
    assert.match(
      flat(await row(p, 'order-surrender').innerText()),
      /Due .*24 hours after the entry of the final order/,
    );
    await row(p, 'order-surrender').click();
    const sheet = p.locator('.sheet'),
      at = hours(-0.5);
    assert.match(await said(p, '.sheet'), /60-day period does not apply/);
    assert.equal(await sheet.getByLabel('Turned in: hour').isDisabled(), true);
    await sheet.getByLabel('Turned in: day').fill(at.slice(0, 10));
    await sheet.getByLabel('Turned in: hour').fill(at.slice(11));
    assert.match(await said(p, '.sheet .stand'), /Turned in at .* in time/);
    await radio(p, '', 'Is there proof of it?', 'Yes').click();
    await save(p);
    /* What is done stands behind what is not. */
    assert.equal(await row(p, 'order-surrender').count(), 0);
    /* In a row of its own since the repair of December 27, apart from what is in force or for later [C04]. */
    await p.locator('[data-id=done-due]').click();
    assert.match(flat(await row(p, 'order-surrender').innerText()), /Done Turned in at/);
    await p.locator('[data-id=more-due]').click();
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.deepEqual(c.risks.done, { 'order-surrender:o1': at });
    assert.deepEqual(c.risks.proof, { 'order-surrender:o1': 'yes' });
    /* The license, the order and the contempt case each stay. */
    for (const id of ['gun-license', 'contempt-case']) assert.equal(await row(p, id).count(), 1, id);
    await close(p);
  });

  test('an answer in a sheet stays where it was tapped, and the page behind the sheet does not move', async () => {
    for (const size of ['small', 'phone', 'land']) {
      const p = await open(size);
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await seed(
        p,
        demo({
          charges: [charge('a1', SIMPLE), charge('a2', SIMPLE)],
          profile: { gun: true },
          events: [{ id: 'e1', kind: 'conviction', at: hours(-2) }],
          risks: facts({ carry: 'no' }),
        }),
      );
      await tab(p, 'Case');
      await row(p, 'gun-domestic').click();
      await p.waitForSelector('.sheet');
      await p.waitForTimeout(500);
      const list = p.locator('.sheet .ask-row select'),
        top = n => list.nth(n).evaluate(e => e.getBoundingClientRect().top),
        rolled = () =>
          p.evaluate(() => [document.scrollingElement.scrollTop, document.querySelector('.sheet-body').scrollTop]),
        [y] = await rolled();
      assert.equal(await list.count(), 2);
      /* What stands above the two questions gets shorter and longer again with these answers. */
      for (const [n, label] of [
        [1, 'Spouse or former spouse'],
        [1, 'None of these'],
        [0, 'None of these'],
        [0, 'Spouse or former spouse'],
      ]) {
        await list.nth(n).scrollIntoViewIfNeeded();
        await p.waitForTimeout(100);
        const was = await top(n),
          [, room] = await rolled();
        await list.nth(n).selectOption({ label });
        await p.waitForTimeout(350);
        const now = await top(n);
        assert.equal((await rolled())[0], y, `${size}, ${label}: the page behind moved`);
        /* At the start of the sheet there is nothing to scroll back. */
        if (room > 60) assert.ok(Math.abs(now - was) <= 2, `${size}, ${label}: from ${was} to ${now}`);
      }
      await close(p);
    }
  });
  test('P10 who the victim was decides the 24 hours after a conviction', async () => {
    const p = await open(),
      at = hours(-2);
    await seed(
      p,
      demo({
        charges: [charge('a1', SIMPLE)],
        profile: { gun: true },
        events: [{ id: 'e1', kind: 'conviction', at }],
        risks: facts({ carry: 'no' }),
      }),
    );
    await tab(p, 'Case');
    assert.match(flat(await row(p, 'gun-domestic').innerText()), /Ask now Ask today exactly who the victim was/);
    await row(p, 'gun-domestic').click();
    /* Finding K3-1: “Family, or lived with the person” took in ties that do not count, so each tie is an answer of its own. */
    for (const label of ['None of these', 'Another relative, or a housemate']) {
      await p.locator('.sheet select').selectOption({ label });
      assert.match(await said(p, '.sheet .stand'), /no longer applies/);
    }
    assert.equal(await p.locator('.sheet select option', { hasText: 'tie not entered' }).count(), 0);
    await p.locator('.sheet select').selectOption({ label: 'Spouse or former spouse' });
    assert.match(
      await said(p, '.sheet .stand'),
      /Due by .*24 hours after the plea or verdict\. The ban on having a gun has already begun/,
    );
    await save(p);
    const t = flat(await row(p, 'gun-domestic').innerText());
    assert.match(t, /Due by/);
    assert.ok(t.includes(long(day(hours(22).slice(0, 10) === day(0) ? 0 : 1))), t);
    await p.waitForTimeout(400);
    assert.deepEqual((await kept(p)).risks.victim, { a1: 'spouse' });
    /* The state's 60 days have no place beside it. */
    assert.equal(await row(p, 'gun-transfer').count(), 0);
    await close(p);
  });

  test('P10 after a conviction the ban on having guns is read before the last day to sell them', async () => {
    for (const size of ['phone', 'ipad']) {
      const p = await open(size);
      await seed(
        p,
        demo({
          charges: [charge('a1', AGG)],
          profile: { gun: true },
          events: [{ id: 'e1', kind: 'conviction', at: day(-1) }],
          risks: facts({ carry: 'no', victim: { a1: 'none' } }),
        }),
      );
      await tab(p, 'Case');
      const l = await rows(p),
        ban = l.findIndex(t => /may not have a gun or ammunition/.test(t)),
        sell = l.findIndex(t => /last day to sell or transfer/i.test(t));
      assert.equal(ban, 0, size + ': ' + l.join(' | '));
      assert.ok(sell > ban);
      assert.match(l[sell], /This is not permission to keep or use a gun/);
      /* Sixty days from the conviction, counted here, on whatever day of the week that is. */
      assert.ok(l[sell].includes(long(day(59))), l[sell]);
      await close(p);
    }
  });

  test('P10 custody: one set of questions and dates before the first in-person contact, another after it', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', SIMPLE)] }));
    await tab(p, 'Case');
    await about(p);
    await ask(p, 'family', 'Yes').click();
    const part = '[data-id=facts-family]',
      /* The questions were put into plain words on December 28, 2026, on request. */
      met = 'Has the person already appeared in person in the custody case?',
      field = name => dayIn(p, part, name);
    await radio(p, part, met, 'No').click();
    assert.equal(await field('Date of the earliest change that has not been reported yet').count(), 0);
    await field('Date the person was served with the custody papers').fill(day(-2));
    await field('Date of the first appearance, if it is scheduled').fill(day(60));
    await save(p);
    /* Thirty days from service comes first, for both steps, and each step has its own row. */
    for (const id of ['custody-first-serve', 'custody-first-file'])
      assert.ok(flat(await row(p, id).innerText()).includes(long(day(28))), id);
    await about(p);
    await radio(p, part, met, 'Yes').click();
    assert.equal(await field('Date the person was served with the custody papers').count(), 0);
    await field('Date of the earliest change that has not been reported yet').fill(day(0));
    await radio(p, part, 'Is another custody conference, hearing or trial scheduled?', 'No').click();
    assert.equal(await field('Date of the next custody conference, hearing or trial').count(), 0);
    await save(p);
    assert.equal(await row(p, 'custody-first-serve').count(), 0);
    assert.ok(flat(await row(p, 'custody-serve').innerText()).includes(long(day(5)))); // the fifth day after the change
    assert.ok(flat(await row(p, 'custody-file').innerText()).includes(long(day(14)))); // the 14th
    await close(p);
  });

  /* 18 Pa.C.S. § 6109(i): five days from the notice. A simple assault bars no license by itself, and the notice still has its last day. */
  test('P10 a notice from the sheriff keeps its last day whatever the charge is', async () => {
    const p = await open();
    await seed(p, demo({ charges: [charge('a1', SIMPLE)], profile: { gun: true }, risks: facts({ carry: 'yes' }) }));
    await tab(p, 'Case');
    await p.waitForSelector('.first');
    assert.equal(await row(p, 'gun-license').count(), 0);
    await about(p);
    /* The bans that no charge brings are asked about here, in private. */
    assert.match(
      await said(p, '.sheet [data-id=facts-gun]'),
      /Ask in private about each one:.*fugitive.*mental health.*lawful status.*juvenile.*treat guns as barred/,
    );
    await dayIn(p, '[data-id=facts-gun]', 'Date the sheriff’s notice ending the license to carry was received').fill(
      day(-1),
    );
    await save(p);
    assert.ok(
      (await said(p, '.first [data-id=duty-gun-license]')).includes(long(day(4))),
      'the fifth day is not shown',
    );
    await row(p, 'gun-license').click();
    await p.waitForSelector('.sheet');
    assert.match(await said(p, '.sheet'), /The five days run all the same\. Read the notice for its reason/);
    assert.deepEqual(await wide(p), [0, 0]);
    await close(p);
  });
  test('P10 the comparison names the order and the contempt case, and the offer ends neither', async () => {
    const p = await open('ipad');
    await seed(p, full());
    await tab(p, 'Case');
    await p.getByText('What the offer changes').first().click();
    await p.waitForSelector('.sheet');
    const t = await said(p, '.sheet');
    assert.match(t, /Separate cases that the offer does not end/);
    assert.match(t, /Protection order, final, Berks County/);
    assert.match(t, /Contempt of a protection order/);
    assert.match(t, /\$300 to \$1,000/);
    await close(p);
  });

  test('P10 contempt goes from the search to the case, to court view and to the plea page', async () => {
    const p = await open();
    await add(p, 'pfa violation');
    await add(p, 'simple assault');
    await tab(p, 'Case');
    assert.match(await said(p, '.line'), /Indirect criminal contempt/);
    /* A contempt count with no case behind it asks for one. */
    assert.match(flat(await row(p, 'contempt-case').innerText()), /Ask now/);
    await p.locator('.line-main').first().click();
    await p.waitForSelector('.detail');
    const d = await said(p, '.detail');
    assert.match(d, /\$300 to \$1,000/);
    assert.match(d, /6 months/);
    assert.match(d, /The sentencing guidelines do not cover contempt/);
    assert.doesNotMatch(d, /Summary offense|Not graded here|§§ 1101, 1103/);
    await p.locator('.bar .back').click();
    await court(p);
    const v = await said(p, '.court');
    assert.match(v, /Contempt, no grade/);
    assert.match(v, /No guideline range for contempt/);
    assert.match(v, /\$300 to \$1,000/);
    await toPlea(p);
    await close(p);
  });

  test('P10 court view says that something is due, and never what about the person', async () => {
    const p = await open('ipad');
    await seed(p, full());
    await tab(p, 'Case');
    await court(p);
    const t = await said(p, '.court > header');
    /* The line now holds a link of its own to that list, since the repair of December 27 [C07]. */
    assert.match(t, /Urgent tasks/);
    assert.doesNotMatch(t, /gun|firearm|licen|custody|protection|contempt|order|PFA|victim/i);
    await close(p);
  });

  test('P10 a long list keeps what is due in sight and names what is behind it', async () => {
    const p = await open();
    await seed(p, full());
    await tab(p, 'Case');
    const more = p.locator('[data-id=more-due]'),
      before = await rows(p);
    assert.equal(await more.getAttribute('aria-expanded'), 'false');
    const head = flat(await more.innerText());
    assert.match(head, /In force, and for later/);
    assert.match(head, /Gun bans at the plea or verdict/);
    assert.match(head, /Northampton County/);
    /* What is in force today stands above the figures with what is due, since December 28, 2026. Before, it was behind this row. */
    for (const t of [/Guns while the case is open/, /A protection order is its own case/]) {
      assert.doesNotMatch(head, t);
      assert.ok(
        before.some(r => t.test(r) && /In force/.test(r)),
        String(t),
      );
    }
    /* Nothing that is due, overdue or unasked is behind it. */
    for (const t of before) assert.match(t, /Due|Check today|Ask now|Counsel decides|In force/);
    await more.click();
    const after = await rows(p);
    assert.equal(await more.getAttribute('aria-expanded'), 'true');
    assert.equal(after.length, before.length + +head.match(/(\d+)/)[1]);
    await close(p);
  });

  test('P10 every sheet fits at 320 points and at twice the type size', async () => {
    for (const [size, more] of [
      ['small', {}],
      ['phone', { big: 200 }],
      ['ipadp', { scheme: 'dark' }],
    ]) {
      const p = await open(size, more);
      await seed(p, full());
      await tab(p, 'Case');
      await p.locator('[data-id=more-due]').click();
      assert.deepEqual(await wide(p), [0, 0], size + ': the case is wider than the screen');
      await about(p);
      assert.equal(await p.locator('.sheet .one-of').count(), 2);
      assert.deepEqual(await wide(p), [0, 0], size + ': the private questions are wider than the screen');
      /* No field leaves its box. */
      const out = await p.evaluate(
        () =>
          [...document.querySelectorAll('.sheet input, .sheet select, .sheet .seg')].filter(e => {
            const b = e.closest('.one-of, .group').getBoundingClientRect(),
              r = e.getBoundingClientRect();
            return r.width && (r.right > b.right + 1 || r.left < b.left - 1);
          }).length,
      );
      assert.equal(out, 0, size + ': a field leaves its box');
      await cancel(p);
      for (const id of await p.locator('.first [data-id^=duty-]').evaluateAll(l => l.map(e => e.dataset.id))) {
        await p.locator(`.first [data-id=${id}]`).first().click();
        await p.waitForSelector('.sheet');
        assert.deepEqual(await wide(p), [0, 0], `${size}: ${id} is wider than the screen`);
        await cancel(p);
      }
      await close(p);
    }
  });

  test('P10 in large type every day stays readable, with no year cut in two', async () => {
    for (const [size, big] of [
      ['small', 200],
      ['phone', 200],
      ['phone', 165],
    ]) {
      const p = await open(size, { big });
      await seed(p, full());
      await tab(p, 'Case');
      const cut = where =>
        p.evaluate(s => {
          /* A year whose digits stand on two lines. */
          const out = [];
          for (const e of document.querySelectorAll(s)) {
            const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
            for (let n; (n = walk.nextNode()); )
              for (const m of n.data.matchAll(/\b20\d\d\b/g)) {
                const r = document.createRange();
                r.setStart(n, m.index);
                r.setEnd(n, m.index + 4);
                if (new Set([...r.getClientRects()].map(b => Math.round(b.top))).size > 1) out.push(n.data);
              }
          }
          return out;
        }, where);
      assert.deepEqual(await cut('.first em'), [], size + ' ' + big);
      await row(p, 'order-surrender').click();
      await p.waitForSelector('.sheet .stand');
      assert.deepEqual(await cut('.sheet .stand'), [], size + ' ' + big + ': the sheet');
      await close(p);
    }
  });

  test('P10 a charge that was only looked up asks about guns and custody, and never about an order', async () => {
    const p = await open();
    await look(p, 'simple assault');
    const t = await said(p, '.detail .first');
    assert.match(t, /Ask in private/);
    assert.doesNotMatch(t, /protection order|contempt/i);
    await close(p);
  });
};

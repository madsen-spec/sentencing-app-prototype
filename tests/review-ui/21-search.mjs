/* Item 21, search, selection and moving about under pressure [B01, D10, C01, C02, C03, C06]. The lines, grades and scores that are expected here come from the Commission's printed table and the statutes named beside them. Everything is a browser at the size of a phone, never a phone. */
import fs from 'node:fs';
import { charge, demo, discard, kept, openScore, seed, showAll, unfold, weapon } from './kit.mjs';
export default ({ test, find, tab, look, close, open, text, assert, eng, WEB, browser, url, S }) => {
  const plain = t =>
      t
        .replace(/[\u2060\u200b]/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    all = async (p, s) => (await p.locator(s).allInnerTexts()).map(plain),
    radio = (p, q, a) => p.getByRole('radiogroup', { name: q }).getByRole('radio', { name: a, exact: true }),
    CHILD = 'Was a passenger under 18 in the vehicle?',
    PAST = 'How did the earlier DUI end?';
  /* What a finger would hit in the middle of a control, and near each of its edges. */
  const free = (p, selector) =>
    p.locator(selector).evaluateAll(list =>
      list.map(e => {
        const r = e.getBoundingClientRect(),
          at = (x, y) => {
            const hit = document.elementFromPoint(x, y);
            return !!hit && (e.contains(hit) || hit.contains(e));
          };
        return {
          words: e.innerText.trim() || e.getAttribute('aria-label'),
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          free:
            at(r.left + r.width / 2, r.top + r.height / 2) &&
            at(r.left + 4, r.top + 4) &&
            at(r.right - 4, r.bottom - 4),
        };
      }),
    );
  const nothing = async p => {
    await p.waitForTimeout(400);
    const c = await kept(p);
    assert.equal(c ? c.charges.length : 0, 0, 'a charge was added by itself');
    assert.equal(await p.locator('.detail').count(), 0, 'a charge was opened by itself');
  };

  test('B01 “dui second”: five tiers wrap in view, then a passenger and a diversion are asked, and no line is picked', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['phone', 200],
      ['small', 200],
      ['ipadp', 0],
    ]) {
      const p = await open(size, big ? { big } : {}),
        name = size + ' ' + (big || 100) + '%',
        width = await p.evaluate(() => document.documentElement.clientWidth);
      await find(p, 'dui second');
      await p.waitForSelector('.chip');
      assert.deepEqual(await all(p, '.chip'), ['General', 'High', 'Highest', 'Drugs', 'Refusal'], name);
      /* Changed by hand on December 27, 2026: one line now stands above the tiers and says that each line below is only a candidate [C01]. */
      assert.match(
        await text(p, '.results'),
        /* And on December 28, 2026: “Not known” stands after the tiers, with the number of lines, and shows them all. */
        /^Select a candidate\. Confirm the prior and passenger facts before using a sentence\.\s+Second DUI: choose the tier[\s\S]*Not known\. Show all \d+ lines\s*$/,
        name,
      );
      for (const c of await free(p, '.chip'))
        assert.ok(
          c.left >= 0 && c.right <= width,
          `${name}: “${c.words}” stands at ${c.left} to ${c.right} of ${width}`,
        );
      if (!big) for (const c of await free(p, '.chip')) assert.ok(c.free, `${name}: “${c.words}” is covered`);
      assert.equal(
        await p.locator('.results [role=radiogroup]').count(),
        0,
        'nothing is asked before the tier is known',
      );
      await nothing(p);
      await p.locator('.chip', { hasText: /^Highest$/ }).click();
      for (const q of [CHILD, PAST])
        assert.equal(await radio(p, q, 'Not known').getAttribute('aria-checked'), 'true', `${name}: ${q}`);
      const heads = await all(p, '.results h2');
      assert.equal(heads[0], 'If the earlier DUI was a conviction', name);
      assert.ok(
        heads.includes('DUI after diversion') && heads.includes('First offense'),
        name + ': ' + heads.join(' | '),
      );
      await nothing(p);
      await close(p);
    }
  });
  test('B01 the answers leave the lines the statute leaves, and a “no” goes along to the charge', async () => {
    const p = await open(),
      lines = () => all(p, '.results .line-main');
    await find(p, 'dui second');
    await p.locator('.chip', { hasText: /^Highest$/ }).click();
    await radio(p, CHILD, 'No').click();
    await radio(p, PAST, 'Conviction').click();
    /* 75 Pa.C.S. § 3803(b)(4): highest rate, second offense, is a misdemeanor of the first degree. The Commission scores it 9. */
    let l = await lines();
    assert.match(l[0], /Highest rate of alcohol.*2nd offense.*M-1.*9 OGS/);
    assert.doesNotMatch(l[0], /minor/);
    assert.equal(
      (await all(p, '.results h2'))[1],
      'Only after an earlier conviction for homicide by vehicle while DUI, § 3735',
    );
    assert.equal(l.length, 2, l.join('\n'));
    /* A passenger under 18 has lines of its own. */
    await radio(p, CHILD, 'Yes').click();
    l = await lines();
    assert.ok(
      l.slice(0, 2).every(t => /minor occupant/.test(t) && /M-1/.test(t)),
      l.join('\n'),
    );
    /* § 3806(a) as amended in 2025: ARD alone is not a prior offense at sentencing. § 3802(h)(1) is the other charge. */
    await radio(p, CHILD, 'No').click();
    await radio(p, PAST, 'Diversion, ARD or similar').click();
    assert.deepEqual((await all(p, '.results h2')).slice(0, 2), ['DUI after diversion', 'First offense']);
    l = await lines();
    assert.match(l[0], /M-1.*9 OGS/);
    assert.match(l[1], /Highest rate of alcohol.*1st offense.*M\b.*7 OGS/);
    assert.match(await text(p, '.results'), /ARD alone is not a prior offense at sentencing/);
    await nothing(p);
    /* The answer “no” is the charge's own answer. Back finds the choices as they were. */
    await radio(p, PAST, 'Conviction').click();
    await p.locator('.results .line-main').first().click();
    await p.waitForSelector('.detail');
    await unfold(p, 'law');
    assert.equal(
      await p
        .locator('.law-facts .ask-row', { hasText: /passenger/i })
        .locator('select, [role=radio][aria-checked=true]')
        .evaluate(e => e.value || e.innerText),
      'none',
    );
    await p.locator('.bar .back').click();
    await p.waitForSelector('.results');
    assert.equal(await p.locator('.chip[aria-pressed=true]').innerText(), 'Highest');
    assert.equal(await radio(p, CHILD, 'No').getAttribute('aria-checked'), 'true');
    assert.equal(await radio(p, PAST, 'Conviction').getAttribute('aria-checked'), 'true');
    await close(p);
  });
  test('B01 “pwid cocaine 12 grams” brings the line for 10 to under 50 grams first', async () => {
    const p = await open();
    await find(p, 'pwid cocaine 12 grams');
    await p.waitForSelector('.hit');
    assert.match((await all(p, '.results .line-main'))[0], /^Cocaine \(10 to under 50 g\).*12 OGS$/);
    const [first] = await free(p, '.results .line-main >> nth=0');
    assert.ok(first.free, 'the first line is in view');
    await nothing(p);
    await close(p);
  });
  test('B01 “3929” shows the way to the summary offense in the first view', async () => {
    for (const size of ['phone', 'small']) {
      const p = await open(size);
      await find(p, '3929');
      await p.waitForSelector('.hit');
      const way = p.getByRole('button', { name: 'Open the summary offense' }),
        box = await way.boundingBox(),
        bar = await p.locator('.tabs').boundingBox();
      assert.ok(box.y > 0 && box.y + box.height <= bar.y, `${size}: at ${box.y}`);
      await nothing(p);
      await way.click();
      await p.waitForSelector('.detail');
      /* 18 Pa.C.S. § 3929(b)(1)(i): a first offense under $150 is a summary offense. The guidelines cover no summary offense. */
      assert.match(await text(p, '.detail'), /3929\(a\)\(1\)/);
      assert.match(await text(p, '.charge-head'), /first offense, under \$150/i);
      await unfold(p, 'sources');
      assert.match(await text(p, '.detail .facts'), /Grade\s*Summary/);
      await close(p);
    }
  });
  test('B01 “theft $8,000” suggests movable property as a question, F-3 and score 8, and never takes it', async () => {
    const p = await open();
    await find(p, 'theft $8,000');
    await p.waitForSelector('.hit');
    /* The second part is long, so it stands closed since December 28, 2026, and its heading counts its lines. */
    const heads = await all(p, '.results h2');
    assert.equal(heads[0], 'Movable property?');
    assert.match(heads[1], /^Other theft offenses \d+ lines$/);
    /* 18 Pa.C.S. §§ 3903(a.1), 3921(a): over $2,000 is a felony of the third degree. The Commission scores $2,000.01 to $25,000 at 8. */
    assert.match((await all(p, '.results .line-main'))[0], /movable property.*\$2,000.*\$25,000.*F-3.*8 OGS/i);
    assert.match(await text(p, '.maybe'), /If movable property was taken, this line fits\. Confirm that first\./);
    await nothing(p);
    await p.locator('.maybe .line-main').click();
    await p.waitForSelector('.detail');
    await p.waitForTimeout(400);
    assert.equal((await kept(p))?.charges.length || 0, 0, 'opening a line adds nothing');
    await p.locator('.bar .back').click();
    await p.waitForSelector('.maybe');
    await close(p);
  });

  /* ---- moving about [D10, C06] ---- */
  const charges = async p => {
      await p.waitForTimeout(400);
      return (await kept(p)).charges;
    },
    name = (p, n) => p.getByRole('button', { name: n, exact: true });
  test('D10 Case, a charge, Charges, New search: the words go into the search field and never into Count number', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['small', 200],
      ['land', 0],
    ]) {
      const p = await open(size, big ? { big } : {}),
        at = size + ' ' + (big || 100) + '%';
      await look(p, 'burglary');
      await p.locator('.act', { hasText: 'Add to case' }).click();
      await tab(p, 'Case');
      await p.locator('.line-main').first().click();
      await p.waitForSelector('.count-no');
      await tab(p, 'Charges');
      await p.waitForSelector('.count-no');
      assert.ok((await free(p, '.again'))[0].free, at + ': New search is covered');
      /* The words stand beside the sign where there is room. At every size it is a 44 px target, and nothing in the bar is cut or on two lines. */
      if (size === 'phone') assert.equal(plain(await p.locator('.again').innerText()), 'New search', at);
      assert.deepEqual(
        await p.locator('.bar').evaluate(b =>
          [...b.querySelectorAll('.back, .again, .act')]
            .map(e => [e.className, e.getBoundingClientRect(), e.scrollWidth - e.clientWidth])
            .filter(
              ([, r, over], i, all) =>
                over > 1 ||
                r.left < 0 ||
                r.right > innerWidth ||
                r.height > 50 ||
                r.height < 43.5 ||
                r.width < 43.5 ||
                (i && r.left < all[i - 1][1].right),
            )
            .map(([c]) => c),
        ),
        [],
        at,
      );
      /* An iPhone opens its keyboard only for a field that takes the focus within the tap itself. */
      const now = await name(p, 'New search').evaluate(b => {
        b.click();
        const a = document.activeElement;
        return [a.type, a.value, scrollY].join();
      });
      assert.equal(now, 'search,,0', at);
      await p.keyboard.type('theft');
      assert.equal(await p.inputValue('input[type=search]'), 'theft', at);
      assert.ok((await free(p, 'input[type=search]'))[0].free, at + ': the search field is covered');
      assert.deepEqual(
        (await charges(p)).map(c => c.count || ''),
        [''],
        at,
      );
      /* The same from the Add button of the case. */
      await tab(p, 'Case');
      if (await p.locator('.detail').count()) await p.locator('.bar .back').click();
      const then = await p.locator('main .link', { hasText: /^Add$/ }).evaluate(b => {
        b.click();
        const a = document.activeElement;
        return [a.type, a.value].join();
      });
      assert.equal(then, 'search,', at);
      await close(p);
    }
  });
  test('D10 Back says where it leads, and the list is where it was, with its chip and its length', async () => {
    const p = await open(),
      back = p.locator('.bar .back');
    await find(p, 'theft');
    await p.waitForSelector('.chip');
    await p.locator('.chip', { hasText: /^F-3$/ }).click();
    await showAll(p);
    await p.getByRole('button', { name: /^Show \d+ more$/ }).click();
    const rows = p.locator('.results .line-main'),
      n = await rows.count(),
      i = n - 4;
    await rows.nth(i).scrollIntoViewIfNeeded();
    await p.waitForTimeout(80);
    const y = await p.evaluate(() => scrollY);
    await rows.nth(i).click();
    await p.waitForSelector('.detail');
    assert.equal(plain(await back.innerText()), 'Results');
    assert.equal(await back.getAttribute('aria-label'), 'Back to results');
    await back.click();
    await p.waitForSelector('.results');
    await p.waitForTimeout(80);
    assert.equal(await rows.count(), n);
    assert.equal(await p.locator('.chip[aria-pressed=true]').innerText(), 'F-3');
    assert.ok(Math.abs((await p.evaluate(() => scrollY)) - y) < 2, 'the list moved');
    assert.ok(await rows.nth(i).evaluate(e => e === document.activeElement), 'the focus is on the row that was opened');
    /* From the case. */
    await p.waitForTimeout(400);
    await seed(p, demo());
    await tab(p, 'Case');
    await p.locator('.line-main').first().click();
    assert.equal(plain(await back.innerText()), 'Case');
    assert.equal(await back.getAttribute('aria-label'), 'Back to Case');
    await close(p);
  });
  test('C06 Add and Undo stay in the row that was tapped, and nothing lies over the next one', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['phone', 200],
      ['ipad', 0],
    ]) {
      const p = await open(size, big ? { big } : {}),
        at = size + ' ' + (big || 100) + '%';
      await find(p, 'theft');
      await showAll(p);
      await p.waitForSelector('.hit');
      const adds = p.locator('.results .add'),
        put = await adds.first().elementHandle(),
        top = () => put.evaluate(e => e.getBoundingClientRect().top);
      await put.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await p.waitForTimeout(60);
      const before = await top();
      await put.click();
      await p.waitForSelector('.added');
      await p.waitForTimeout(60);
      assert.equal(await p.locator('.toast').count(), 0, at + ': a message lies over the list');
      assert.equal(
        plain(await p.locator('.line:has(.added) .added').innerText()),
        'Added as charge 1 and counted Undo',
        at,
      );
      if (!big) assert.ok(Math.abs((await top()) - before) < 1.5, at + ': the button moved under the finger');
      const [mark, words] = await p.evaluate(() =>
        ['svg', 'span'].map(s =>
          document
            .querySelector('.added ' + s)
            .getBoundingClientRect()
            .toJSON(),
        ),
      );
      assert.ok(mark.right <= words.left && mark.bottom > words.top, at + ': the check mark stands above the words');
      const undo = p.locator('.added button');
      assert.ok((await free(p, '.added button'))[0].free, at + ': Undo is covered');
      assert.ok((await undo.boundingBox()).height >= 43.5, at);
      const next = adds.nth(1);
      await next.evaluate(e => e.focus());
      await p.waitForTimeout(60);
      assert.ok((await free(p, '.results .add >> nth=1'))[0].free, at + ': the next Add is covered');
      await next.click();
      assert.deepEqual((await p.locator('.added').allInnerTexts()).map(plain), [
        'Added as charge 1 and counted Undo',
        'Added as charge 2 and counted Undo',
      ]);
      /* Undo takes back its own row, and the other one keeps the right number. */
      await p.locator('.added button').first().click();
      assert.deepEqual(
        (await p.locator('.added').allInnerTexts()).map(plain),
        ['Added as charge 1 and counted Undo'],
        at,
      );
      assert.equal((await charges(p)).length, 1, at);
      assert.ok(await put.evaluate(e => e === document.activeElement), at + ': the focus is lost');
      /* The same line twice is two counts. */
      await next.click();
      assert.equal((await charges(p)).length, 2, at);
      /* A row right above the tabs: its strip comes into view, and a second tap at the same place never takes the charge out again. */
      const low = adds.nth(6),
        under = p.locator('.line:has(.added)').last();
      await low.evaluate((e, wide) => {
        const box = e.closest('.pane') || document.scrollingElement,
          edge = wide ? innerHeight : document.querySelector('.tabs').getBoundingClientRect().top;
        box.scrollBy({ top: e.getBoundingClientRect().bottom - edge + 2, behavior: 'instant' });
      }, size === 'ipad');
      await p.waitForTimeout(80);
      const b = await low.boundingBox(),
        x = b.x + b.width / 2,
        y = b.y + b.height - 12;
      await p.mouse.click(x, y);
      await p.waitForTimeout(120);
      assert.equal((await charges(p)).length, 3, at + ': the low row');
      assert.ok((await free(p, '.added button >> nth=-1'))[0].free, at + ': the strip of a low row is covered');
      assert.match(plain(await under.innerText()), /Added as charge 3 and counted Undo$/, at);
      await p.mouse.click(x, y);
      assert.ok((await charges(p)).length >= 3, at + ': a second tap took the charge out again');
      await close(p);
    }
  });
  test('C06 a copied offer says what comes next, and a charge leaves and returns in its own row', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['small', 200],
      ['ipad', 0],
    ]) {
      const p = await open(size, big ? { big } : {}),
        at = size + ' ' + (big || 100) + '%';
      await seed(p, demo());
      await tab(p, 'Case');
      await p.locator('button.row', { hasText: 'Compare with an offer' }).click();
      await p.waitForSelector('.copied');
      await p.waitForTimeout(150);
      assert.equal(await p.locator('.toast').count(), 0, at);
      assert.match(plain(await p.locator('.copied').innerText()), /^The offer is a copy of the 3 charges\./, at);
      assert.equal(await p.getByRole('radio', { name: /^Offer/ }).getAttribute('aria-checked'), 'true');
      /* Since the repair of December 27 the way out stands on the row of each charge, so nothing has to be switched on first [C06]. */
      assert.ok((await free(p, '.rows .line-acts'))[0].free, at + ': the next step is covered');
      const out = p.getByRole('button', { name: /^Remove from offer, charge 2, / });
      await out.scrollIntoViewIfNeeded();
      await out.click();
      const gone = p.locator('.taken-out');
      assert.match(
        plain(await gone.innerText()),
        /^DUI Charge 2, removed from the offer\. Check any earlier deadlines\. Undo As charged, then with the offer now: .* Compare totals$/,
        at,
      );
      assert.ok(await gone.locator('.undo').evaluate(e => e === document.activeElement), at + ': the focus is lost');
      /* It stands where the charge stood: after the first and before the last. */
      assert.deepEqual(
        await p.locator('.rows > *').evaluateAll(l => l.map(e => e.classList.contains('taken-out'))),
        [false, true, false],
        at,
      );
      await p.waitForTimeout(400);
      let c = await kept(p);
      assert.deepEqual(
        c.offer.map(x => x.spec.offense),
        [98, 595],
        at,
      );
      assert.equal(c.charges.length, 3, 'the charges as filed stay');
      await gone.locator('.undo').click();
      await p.waitForTimeout(400);
      c = await kept(p);
      assert.deepEqual(
        c.offer.map(x => x.spec.offense),
        [98, 2034, 595],
        at,
      );
      assert.equal(await p.locator('.taken-out').count(), 0, at);
      await close(p);
    }
  });
  /* The control with the focus: how high it is, and how much of that a finger can reach. */
  const reach = p =>
    p.evaluate(() => {
      const e = document.activeElement,
        r = e.getBoundingClientRect();
      let open = 0;
      for (let y = r.top + 1; y < r.bottom; y += 2) {
        const hit = document.elementFromPoint(r.left + r.width / 2, y);
        if (hit && e.contains(hit)) open += 2;
      }
      return {
        what: e.tagName + ' ' + (e.getAttribute('aria-label') || e.textContent).slice(0, 60),
        high: r.height,
        open,
      };
    });
  const TAB = eng === 'webkit' ? 'Alt+Tab' : 'Tab';
  test('C06 a message with an Undo never lies over the control that was used or over the next one', async () => {
    const flows = {
      'a charge removed from the search': async p => {
        await look(p, 'theft');
        await p.locator('.act', { hasText: 'Add to case' }).click();
        await p.getByRole('button', { name: 'Remove from the case' }).click();
      },
      'a new case score': async p => {
        await seed(p, demo());
        await tab(p, 'Case');
        await openScore(p);
        await p.locator('.prs button').nth(2).click();
        await p.locator('.sheet .btn', { hasText: 'Change 3 charges' }).click();
      },
      'a score for one charge': async p => {
        await seed(p, demo({ charges: [charge('a1', 98, {}, { own: '1' }), charge('a2', 2034)] }));
        await tab(p, 'Case');
        await p.locator('.line-main').first().click();
        await p.locator('.detail .prs button').nth(3).click();
      },
      'the offer removed': async p => {
        await seed(p, weapon({ side: 'offer' }));
        await tab(p, 'Case');
        await p.locator('button.row', { hasText: 'What the offer changes' }).click();
        await p.locator('.sheet .btn', { hasText: 'Remove the offer' }).click();
      },
    };
    for (const [size, big] of [
      ['phone', 0],
      ['small', 0],
      ['small', 200],
      ['ipad', 0],
    ])
      for (const [name, run] of Object.entries(flows)) {
        const p = await open(size, big ? { big } : {}),
          at = [size, (big || 100) + '%', name].join(', ');
        await run(p);
        await p.waitForSelector('.toast');
        await p.waitForTimeout(450);
        const ok = (r, which) =>
          assert.ok(
            r.open >= Math.min(r.high, 44) - 3 && (r.high > 150 || r.open > r.high * 0.9),
            `${at}: ${which}, ${r.what}, is ${Math.round(r.high)} px high and ${r.open} px of it are free`,
          );
        ok(await reach(p), 'the control with the focus');
        await p.keyboard.press(TAB);
        await p.waitForTimeout(60);
        ok(await reach(p), 'the next control');
        /* The last control of the page can be scrolled clear of the message and of the tabs. */
        const last = await p.evaluate(() => {
          const e = [...document.querySelectorAll('main button, main a, main input')]
              .filter(e => e.getClientRects().length)
              .at(-1),
            box = e?.closest('.pane') || document.scrollingElement;
          if (!e) return null;
          for (let y = box.scrollHeight; y > 0 && y > box.scrollHeight - box.clientHeight - innerHeight; y -= 20) {
            box.scrollTo({ top: y, behavior: 'instant' });
            const r = e.getBoundingClientRect(),
              hit = [r.top + 3, r.top + r.height / 2, r.bottom - 3].map(h =>
                document.elementFromPoint(r.left + r.width / 2, h),
              );
            if (hit.every(h => h && e.contains(h))) return null;
          }
          return e.textContent.slice(0, 40);
        });
        assert.equal(
          last,
          null,
          `${at}: “${last}” at the end of the page is under the message at every scroll position`,
        );
        await p.locator('.toast button', { hasText: 'Undo' }).click();
        await p.waitForTimeout(60);
        assert.equal(await p.locator('.toast').count(), 0, at);
        assert.notEqual(
          await p.evaluate(() => document.activeElement.tagName),
          'BODY',
          at + ': the focus is lost after Undo',
        );
        await close(p);
      }
  });
  test('C06 with the keyboard up, the field and the control after it stay in reach (a shorter window stands in for a keyboard)', async () => {
    for (const [size, high] of [
      ['phone', 508],
      ['small', 315],
    ]) {
      const p = await open(size);
      const keyboard = async on => {
        const v = p.viewportSize();
        await p.setViewportSize({ width: v.width, height: on ? high : { phone: 844, small: 568 }[size] });
        await p.evaluate(
          on =>
            dispatchEvent(
              Object.assign(new Event(on ? 'keyboardWillShow' : 'keyboardWillHide'), { keyboardHeight: 336 }),
            ),
          on,
        );
        await p.waitForTimeout(150);
      };
      await find(p, 'theft');
      await p.locator('input[type=search]').focus();
      await keyboard(true);
      const one = await reach(p);
      assert.ok(one.open > one.high * 0.9, size + ': the search field is covered');
      /* The classes to choose from stand above the keyboard. Since December 28, 2026 a long list begins with that question, so on a usual phone all of it is in reach, with the way to see every line. */
      const first = (await free(p, size === 'small' ? '.chip' : '[data-id=show-all]'))[0];
      assert.ok(first.free && first.bottom <= high, `${size}: “${first.words}” ends at ${first.bottom} of ${high}`);
      await keyboard(false);
      await p.locator('.by-cite .fold').first().click();
      await p.locator('.results .line-main').first().click();
      await p.locator('.act', { hasText: 'Add to case' }).click();
      const field = p.locator('.count-no');
      await field.scrollIntoViewIfNeeded();
      await field.focus();
      await keyboard(true);
      const two = await reach(p);
      assert.ok(two.open > two.high * 0.9, `${size}: Count number is covered, ${two.open} of ${two.high} px are free`);
      await p.keyboard.press(TAB);
      await p.waitForTimeout(60);
      const three = await reach(p);
      assert.ok(
        three.open > three.high * 0.9,
        `${size}: ${three.what} is covered, ${three.open} of ${three.high} px are free`,
      );
      await close(p);
    }
  });
  /* ---- what is chosen [C02] ---- */
  /* The page without its colors: every ground white, every letter black and of one weight. What still tells the chosen control from the same control when it is not chosen is a shape. */
  const FLAT = `*, ::before, ::after { background-color: #fff !important; color: #000 !important; font-weight: 500 !important; transition: none !important }`;
  /* How many points of two pictures of one size differ clearly. */
  const differ = (p, a, b) =>
    p.evaluate(
      async ([a, b]) => {
        const read = async t => {
          const i = new Image();
          i.src = 'data:image/png;base64,' + t;
          await i.decode();
          const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }),
            x = c.getContext('2d');
          x.drawImage(i, 0, 0);
          return x.getImageData(0, 0, i.width, i.height);
        };
        const [m, n] = [await read(a), await read(b)];
        let k = 0;
        for (let i = 0; i < Math.min(m.data.length, n.data.length); i += 4)
          if (Math.abs(m.data[i] - n.data[i]) > 90) k++;
        return k;
      },
      [a.toString('base64'), b.toString('base64')],
    );
  /* one: a control in its group. choose: what chooses it, after another was chosen. */
  const told = async (p, name, one, state, choose, other) => {
    const flat = await p.addStyleTag({ content: FLAT }),
      shot = async () => {
        const r = await one.boundingBox();
        return p.screenshot({
          animations: 'disabled',
          clip: { x: r.x, y: r.y - 7, width: r.width, height: r.height + 7 },
        });
      };
    await choose();
    await p.waitForTimeout(80);
    assert.equal(await one.getAttribute(state[0]), state[1], name + ': chosen, and says so');
    const on = await shot();
    await other();
    await p.waitForTimeout(80);
    assert.notEqual(await one.getAttribute(state[0]), state[1], name + ': no longer chosen, and says so');
    const n = await differ(p, on, await shot());
    assert.ok(n >= 12, `${name}: without its color the chosen control differs in ${n} points only`);
    await flat.evaluate(e => e.remove());
  };
  test('C02 what is chosen has a shape of its own, not only a color, and says that it is chosen', async () => {
    for (const [size, big] of [
      ['phone', 0],
      ['small', 200],
      ['ipad', 0],
    ]) {
      const p = await open(size, big ? { big } : {}),
        at = [size, (big || 100) + '%'].join(' ') + ', ',
        CHECKED = ['aria-checked', 'true'],
        wide = size === 'ipad';
      await find(p, 'dui second');
      const chip = n => p.locator('.chip').nth(n);
      await told(
        p,
        at + 'a tier',
        chip(1),
        ['aria-pressed', 'true'],
        () => chip(1).click(),
        () => chip(2).click(),
      );
      const yes = a => radio(p, CHILD, a);
      await told(
        p,
        at + 'an answer',
        yes('No'),
        CHECKED,
        () => yes('No').click(),
        () => yes('Yes').click(),
      );
      await p.waitForTimeout(400);
      await seed(p, weapon({ side: 'offer' }));
      const nav = t => p.locator('.tabs button', { hasText: t });
      await told(
        p,
        at + 'a tab',
        nav('Matrix'),
        ['aria-current', 'page'],
        () => nav('Matrix').click(),
        () => nav('Case').click(),
      );
      const side = n => p.getByRole('radio', { name: n });
      await told(
        p,
        at + 'a side of the case',
        side('Offer'),
        CHECKED,
        () => side('Offer').click(),
        () => side('As charged').click(),
      );
      /* The number of charges stays in view on both sides and is read with the name. */
      assert.deepEqual(
        (await p.getByRole('radiogroup', { name: 'Which charges' }).getByRole('radio').allInnerTexts()).map(plain),
        ['As charged 3 charges', 'Offer 2 charges'],
      );
      await p.locator('.line-main').first().click();
      const line = p.locator('.line-main').first();
      if (wide)
        await told(
          p,
          at + 'the row whose page is open',
          line,
          ['aria-current', 'true'],
          () => line.click(),
          () => p.locator('.line-main').nth(1).click(),
        );
      const score = n => p.locator('.detail .prs button').nth(n);
      await p.waitForTimeout(400);
      await seed(p, demo({ charges: [charge('a1', 98)] }));
      await tab(p, 'Case');
      if (!(await p.locator('.detail').count())) await p.locator('.line-main').first().click();
      await told(
        p,
        at + 'a score',
        score(1),
        CHECKED,
        () => score(1).click(),
        () => score(3).click(),
      );
      if (!wide) await p.locator('.bar .back').click();
      await p.locator('[data-id=about]').click();
      const gun = a => p.locator('.sheet [data-id=ask-gun]').getByRole('radio', { name: a, exact: true });
      await told(
        p,
        at + 'a private answer',
        gun('Yes'),
        CHECKED,
        () => gun('Yes').click(),
        () => gun('No').click(),
      );
      await told(
        p,
        at + 'a private question that was not asked',
        gun('Not known'),
        CHECKED,
        () => gun('Not known').click(),
        () => gun('No').click(),
      );
      await close(p);
    }
  });
  /* ---- answers are kept only by Save [C03] ---- */
  test('C03 Cancel, the cross, Escape and a tap beside the sheet drop the answers; Save says how many it keeps and for what', async () => {
    const p = await open();
    await seed(p, weapon({ side: 'charged' }));
    await tab(p, 'Case');
    const row = p.locator('[data-id=about]'),
      sheet = p.locator('.sheet'),
      ask = (id, a) => p.locator(`.sheet [data-id=ask-${id}]`).getByRole('radio', { name: a, exact: true }),
      profile = async () => {
        await p.waitForTimeout(400);
        return (await kept(p)).profile;
      },
      saves = async () => plain(await sheet.locator('.sheet-acts .btn').last().innerText());
    const before = plain(await row.innerText());
    for (const [name, leave] of [
      ['Cancel', () => sheet.getByRole('button', { name: 'Cancel' }).click()],
      ['the cross', () => sheet.getByRole('button', { name: 'Close' }).click()],
      ['Escape', () => p.keyboard.press('Escape')],
      ['a tap beside it', () => p.mouse.click(200, 10)],
    ]) {
      await row.click();
      await p.waitForSelector('.sheet');
      assert.equal(await saves(), 'Save', name + ': nothing is answered yet');
      assert.match(plain(await sheet.innerText()), /For this case, as filed and in the offer\./);
      await ask('gun', 'Yes').click();
      await ask('noncitizen', 'Yes').click(); // “Is the person a U.S. citizen?” since December 28, 2026
      await ask('cdl', 'Yes').click();
      assert.equal(await saves(), 'Save 3 answers', name);
      await ask('cdl', 'Not known').click();
      assert.equal(await saves(), 'Save 2 answers', name + ': a question mark is not an answer');
      await leave();
      await discard(p); // it asks first since December 30, 2026
      assert.deepEqual(await profile(), {}, name + ' kept an answer');
      assert.equal(plain(await row.innerText()), before, name);
      assert.ok(await row.evaluate(e => e === document.activeElement), name + ': the focus did not return');
    }
    await row.click();
    await ask('gun', 'Yes').click();
    await ask('noncitizen', 'Yes').click();
    await sheet.getByRole('button', { name: 'Save 2 answers' }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
    assert.deepEqual(await profile(), { gun: true, noncitizen: false });
    assert.ok(await row.evaluate(e => e === document.activeElement), 'Save: the focus did not return');
    /* The scope it names: both sides of this case, after a reload too, and no other case. */
    await p.reload();
    await tab(p, 'Case');
    for (const side of ['As charged', 'Offer']) {
      await p.getByRole('radio', { name: side }).click();
      /* The row counts the answers and does not name them [C04]. */
      assert.match(plain(await row.innerText()), /2 private answers saved/, side);
    }
    await p.getByRole('button', { name: 'New case', exact: true }).click();
    await p.waitForTimeout(100);
    if (await p.locator('.sheet').count()) await p.locator('.sheet .btn').first().click();
    /* An empty case is not written anywhere, so the screen is read, and once more after a reload. */
    assert.equal(plain(await row.innerText()), before, 'a new case starts with nothing answered');
    await p.reload();
    await tab(p, 'Case');
    assert.equal(plain(await row.innerText()), before, 'and it stays that way');
    await close(p);
  });
  /* ---- the way in [C01] ---- */
  /* The start page as tools/site.mjs puts it together, without the parts that need the finished site: the header with its links, home.html and site.css. */
  const front = async (size, { height, scheme } = {}) => {
    const c = await browser.newContext({
        viewport: { width: S[size][0], height: height || S[size][1] },
        hasTouch: true,
        reducedMotion: 'reduce',
        colorScheme: scheme || 'light',
      }),
      p = await c.newPage(),
      links = JSON.parse(
        /const NAV = (\[[^]*?\]),\n  CSP/
          .exec(fs.readFileSync('tools/site.mjs', 'utf8'))[1]
          .replace(/'/g, '"')
          .replace(/,(\s*\])/g, '$1'),
      ),
      put = {
        checkedDay: 'December\u00a024, 2026',
        Tasks: 'Nine',
        tasks: 'nine',
        picture:
          '<picture><img src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22780%22 height=%22970%22/%3E" width="780" height="970" alt="A picture"></picture>',
        tries: '<li><h3>A thing to try</h3></li>',
        cases: '12',
      },
      page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Start</title><link rel="icon" href="data:,"><link rel="stylesheet" href="site.css"></head><body class="home"><header class="wrap bar"><a class="brand" href="./"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" alt="" width="32" height="32">Colloquy</a><nav aria-label="Pages">${links
        .map(([to, name]) => `<a href="${to}">${name}</a>`)
        .join('')}</nav></header>${fs
        .readFileSync('web/site/home.html', 'utf8')
        .replace(/\{\{(\w+)\}\}/g, (all, k) => put[k] ?? all)}</body></html>`;
    p.trouble = [];
    await p.route(url + '/front/**', r => {
      const at = new URL(r.request().url()).pathname.slice(7);
      if (!at) return r.fulfill({ contentType: 'text/html', body: page });
      if (at === 'site.css')
        return r.fulfill({ contentType: 'text/css', body: fs.readFileSync('web/site/site.css', 'utf8') });
      const w = /^fonts\/public-sans-(\d+)\.woff2$/.exec(at)?.[1];
      if (!w) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({
        contentType: 'font/woff2',
        body: fs.readFileSync(`node_modules/@fontsource/public-sans/files/public-sans-latin-${w}-normal.woff2`),
      });
    });
    await p.goto(url + '/front/');
    await p.evaluate(() => document.fonts.ready);
    return p;
  };
  test('C01 the start page shows the warning and the whole Open button in the first view, and the longer words under it', async () => {
    /* 664 points are what Safari leaves of a screen of 844 while its bars show. This is a window of that height, not a phone. */
    for (const [size, height] of [
      ['phone', 844],
      ['phone', 664],
      ['small', 568],
      ['ipadp', 1180],
      ['ipad', 834],
    ]) {
      const p = await front(size, { height }),
        at = size + ' ' + height,
        box = s =>
          p.evaluate(s => {
            const e = document.querySelector(s),
              r = e.getBoundingClientRect(),
              hit = y => e.contains(document.elementFromPoint((r.left + r.right) / 2, y));
            return {
              top: r.top,
              bottom: r.bottom,
              whole: r.top >= 0 && r.bottom <= innerHeight && hit(r.top + 2) && hit(r.bottom - 2),
            };
          }, s),
        button = await box('main a.btn');
      assert.equal(plain(await p.locator('main a.btn').first().innerText()), 'Open the app');
      assert.ok(
        button.whole && button.bottom - button.top >= 44,
        `${at}: the button stands at ${Math.round(button.top)} to ${Math.round(button.bottom)}`,
      );
      const words = plain(await p.locator('main .note').first().innerText());
      for (const w of [
        'This is a draft.',
        'No attorney has approved the rules.',
        'Use made-up facts, never a client’s name, and do not rely on it in a real case.',
      ])
        assert.ok(words.includes(w), at + ': ' + w);
      const note = await box('main .note');
      assert.ok(note.top >= 0 && note.bottom <= button.top, at + ': the warning stands above the button');
      /* Nothing of the longer text is lost. */
      const under = plain(await p.locator('main .more').innerText()),
        more = await box('main .more');
      for (const w of [
        'An AI tool drafted the rules, the wording and the code, and compared the rules with their sources on December 24, 2026.',
        'The app does not give legal advice, and it is not a government site or an official calculator.',
        'If you are facing a charge, talk to a lawyer.',
        'Using this page does not create an attorney-client relationship.',
      ])
        assert.ok(under.includes(w), at + ': ' + w);
      const ask = await box('main .ask');
      assert.ok(more.top >= button.bottom && ask.top >= more.bottom, at + ': the order');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at + ': too wide');
      await p.context().close();
    }
  });
  if (WEB)
    test('C01 the whole line of the test version leads to the start page and is 44 points high', async () => {
      for (const [size, big] of [
        ['phone', 0],
        ['small', 0],
        ['small', 200],
        ['ipadp', 0],
        ['ipad', 0],
      ]) {
        const p = await open(size, big ? { big } : {}),
          at = size + (big ? ' 200%' : ''),
          r = await p.evaluate(() => {
            const a = document.querySelector('.strip a').getBoundingClientRect(),
              hit = (x, y) => !!document.elementFromPoint(x, y)?.closest('.strip a');
            return {
              h: a.height,
              all: [a.left + 8, (a.left + a.right) / 2, a.right - 8].every(x =>
                [a.top + 3, (a.top + a.bottom) / 2, a.bottom - 3].every(y => hit(x, y)),
              ),
              wide: a.width / innerWidth,
              strip: document.querySelector('.strip').getBoundingClientRect().bottom,
              first: document.querySelector('.large h1, .brand')?.getBoundingClientRect().top,
            };
          });
        assert.ok(r.h >= 44, at + ': ' + r.h);
        assert.ok(r.all && r.wide > 0.9, at + ': part of the line is not the link ' + JSON.stringify(r));
        assert.ok(r.first >= r.strip, at + ': the page begins under the line');
        assert.equal(
          await p.getByRole('link', { name: 'Test version. Not approved by an attorney. About this test' }).count(),
          1,
          at,
        );
        await close(p);
      }
    });
  test('C06 a charge removed on its own page leaves its Undo in the list', async () => {
    const p = await open();
    await seed(p, demo());
    await tab(p, 'Case');
    await p.locator('.line-main').nth(2).click();
    await p.getByRole('button', { name: 'Remove from the case' }).click();
    await p.waitForSelector('.taken-out');
    assert.equal(await p.locator('.toast').count(), 0);
    await p.waitForTimeout(300);
    assert.ok((await free(p, '.taken-out button'))[0].free, 'Undo is not in view');
    await p.locator('.taken-out button').click();
    assert.deepEqual(
      (await charges(p)).map(x => x.spec.offense),
      [98, 2034, 595],
    );
    await close(p);
  });
};

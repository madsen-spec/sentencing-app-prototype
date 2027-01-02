/* The screens a reviewer should see, in the order a lawyer would meet them. tools/site.mjs walks through each list in one window, takes the pictures and writes down what a screen reader is given.
   how: the way there. look: what to judge. sel: the part of the page that is pictured and described. words: a smaller part to describe. parts: how many pictures, each one screenful further down. few: how many lines of a long list are written down. */
/* Two made-up papers. The start page hands them out, so nobody needs a real one (tools/site.mjs). */
export const PAPERS = {
  complaint: 'tests/fixtures/complaint/Form.pdf',
  form: 'tests/fixtures/form/five.pdf',
};
const search = (p, q) => p.fill('input[type=search]', q),
  tab = (p, t) => p.locator('.tabs button', { hasText: t }).click(),
  sheet = p => p.waitForSelector('.sheet'),
  row = (p, t) => p.locator('button.row', { hasText: t }).first().click(),
  /* A window with entries that were not saved asks first, and its question takes no answer in the first half second. */
  shut = async p => {
    await p.keyboard.press('Escape');
    const asks = p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Discard' });
    await p.waitForFunction(
      () => !document.querySelector('.sheet') || document.querySelector('.scrim.gone, .sheet [role=alertdialog]'),
    );
    if (await asks.count()) {
      await p.waitForTimeout(600);
      await asks.click();
    }
    await p.waitForSelector('.sheet', { state: 'detached' });
  },
  add = async (p, q) => {
    await search(p, q);
    await p.locator('.results .add').first().click();
  },
  /* The first score of a case. It replaces none, so it applies at once. A later one would first open a sheet that says what would change. */
  score = async (p, n) => {
    await p.locator('.prs button').nth(n).click();
    await p.waitForFunction(
      n => document.querySelectorAll('.prs button')[n]?.getAttribute('aria-checked') === 'true',
      n,
    );
    if (await p.locator('.sheet').count()) throw new Error('The first score of a case opened a sheet');
  },
  /* Out of the window of a reader, with a yes to its question. */
  leave = async p => {
    await p.locator('.ci-top [aria-label=Close]').click();
    await p.locator('.ci-sure .btn', { hasText: 'Close' }).click();
    await p.waitForSelector('.ci-dialog', { state: 'detached' });
  },
  THREE = ['2702(a)(1)', 'persons not to possess within reach', 'dui 2nd offense highest'];
/* On through the pages of Court view, until the one with this name stands there. */
const forward = async (p, name) => {
  for (;;) {
    const at = (await p.locator('.court > header b').innerText()).trim();
    if (at === name) return;
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForFunction(was => document.querySelector('.court > header b').innerText.trim() !== was, at);
  }
};
/* A yes on the sheet about the defendant, where every question starts with no answer. */
export const yesTo = (p, words) =>
    p
      .locator('.sheet [data-id^=ask-]', { hasText: words })
      .first()
      .getByRole('radio', { name: 'Yes', exact: true })
      .click(),
  /* The list of licenses is one of several choices on that sheet. */
  license = (p, id) =>
    p
      .locator('.sheet select')
      .filter({ has: p.locator(`option[value=${id}]`) })
      .first()
      .selectOption(id),
  /* The button counts the new answers: “Save 3 answers”. */
  save = async p => {
    await p.locator('.sheet .btn', { hasText: /^Save( \d+ answers?)?$/ }).click();
    await p.waitForSelector('.sheet', { state: 'detached' });
  },
  /* The day of the offense, for the whole case. The client summary waits for it. */
  onDay = async p => {
    await row(p, 'Dates and earlier convictions');
    await p.locator('.sheet input[type=date]').first().fill('2026-03-01');
    await save(p);
  };
const area = (id, name, look, parts, few) => ({
  id,
  title: name + ' for one charge',
  how: `On the charge page, open “If convicted,” then ${name}.`,
  look,
  sel: '.sheet',
  parts,
  few,
  go: async p => {
    if (await p.locator('.sheet').count()) await shut(p);
    /* The list opens under its own name. */
    const list = p.locator('[data-part=convicted]');
    if (await list.locator('.fold[aria-expanded=false]').count()) await list.locator('.fold').click();
    await list.locator('button.row', { hasText: name }).click();
    await sheet(p);
  },
});
export const phone = [
  {
    id: 'home',
    title: 'Find a charge',
    how: 'The app opens here. The bar at the bottom moves between Charges, Case, Matrix and Guide.',
    look: 'Whether a lawyer who has never seen the app knows what to do. The yellow parts are only in this test version.',
    sel: '.screen',
    go: async () => {},
  },
  {
    id: 'search',
    title: 'Search results',
    how: 'Type “aggravated assault.” The lines stand under the subsection a complaint names. Press “Not known. Show all” for every line.',
    look: 'Whether the lines can be told apart quickly. The number on the right is the offense gravity score.',
    sel: '.screen',
    few: 24,
    go: async p => {
      await search(p, 'aggravated assault');
      await p.locator('[data-id=show-all]').click();
      await p.waitForSelector('.hit');
    },
  },
  {
    id: 'charge',
    title: 'One charge',
    how: 'Type “2702(a)(1),” open the first result and choose a prior record score of 2.',
    look: 'Whether the range, the maximum and the mandatory minimum can be read in a few seconds, and whether the bar helps.',
    sel: '.detail',
    parts: 3,
    go: async p => {
      await search(p, '2702(a)(1)');
      await p.locator('.results .line-main').first().click();
      await p.waitForSelector('.detail');
      await p.locator('.prs button').nth(2).click();
    },
  },
  area(
    'firearms',
    'Firearms',
    'Whether “Applies” and “Depends” are clear, and whether each rule says what it rests on.',
    2,
  ),
  /* Two general rules at its end are left to the page with all immigration rules. */
  area('immigration', 'Immigration', 'Whether unsettled law is shown as unsettled.', 1, 114),
  {
    id: 'elements',
    title: 'What has to be proved',
    how: 'On the page of the same charge, choose “Elements and full statute.”',
    look: 'Whether each element is right and rests on the words it names, and whether anything is missing.',
    sel: '.sheet',
    parts: 2,
    few: 30,
    go: async p => {
      await shut(p);
      await p.locator('[data-id=open-law]').click();
      await p.waitForSelector('.offense-law .elements');
    },
  },
  {
    id: 'statute',
    title: 'The full statute',
    how: 'In the same window, choose “Full statute.”',
    look: 'Whether the subsection that is charged is easy to find.',
    sel: '.sheet',
    few: 12,
    go: async p => {
      await p.locator('.offense-law .segmented').getByRole('radio', { name: 'Full statute' }).click();
      await p.waitForSelector('.offense-law .statute');
    },
  },
  {
    id: 'case',
    title: 'A case with three charges',
    how: 'Add “2702(a)(1),” “persons not to possess within reach” and “dui 2nd offense highest” from the search, then choose Case in the bar at the bottom. Choose 2 as the prior record score.',
    look: 'Whether the totals are right, and whether the difference between concurrent and consecutive is plain.',
    sel: '.screen',
    parts: 3,
    go: async p => {
      await shut(p);
      await tab(p, 'Charges');
      for (const q of THREE) await add(p, q);
      await search(p, '');
      await tab(p, 'Case');
      await score(p, 2);
    },
  },
  {
    id: 'about',
    title: 'About the defendant',
    how: 'In Case, open “About the defendant.” Answer Yes to “Owns or keeps firearms” and to “Licensed or regulated work,” then choose Nursing.',
    look: 'Whether these are the right questions, and whether any is missing.',
    sel: '.sheet',
    go: async p => {
      await p.locator('[data-id=about]').click();
      await sheet(p);
      for (const t of ['Owns or keeps firearms', 'Licensed or regulated work']) await yesTo(p, t);
      await license(p, 'nursing');
    },
  },
  {
    id: 'case-for-client',
    title: 'The same case for that defendant',
    how: 'Choose Save.',
    look: 'Whether the new section, For this defendant, has what matters to this person.',
    sel: '.screen',
    at: 'For this defendant',
    go: save,
  },
  {
    id: 'court',
    title: 'Court view: one charge',
    how: 'In Case, choose Court view.',
    look: 'Whether a judge’s question could be answered from this screen in a few seconds, at arm’s length.',
    sel: '.court',
    words: '.court .page:not([inert])',
    go: async p => {
      await p.evaluate(() => scrollTo(0, 0));
      await p.locator('.act', { hasText: 'Court view' }).click();
      await p.waitForSelector('.court');
    },
  },
  {
    id: 'court-total',
    title: 'Court view: all charges',
    how: 'Swipe, or press the right arrow, until you reach the page for all charges.',
    look: 'Whether the totals are the ones a judge would ask for.',
    sel: '.court',
    words: '.court .page:not([inert])',
    go: p => forward(p, 'All charges'),
  },
  {
    id: 'court-plea',
    title: 'Court view: plea colloquy',
    how: 'Go one page further. Choose “Enter the hearing date,” enter December 28, 2026 and save. The app comes back to this page.',
    look: 'Whether this list matches what a Pennsylvania court must put on the record on that day before it accepts a plea.',
    sel: '.court',
    words: '.court .page:not([inert])',
    go: async p => {
      await forward(p, 'Plea colloquy');
      await p.getByRole('button', { name: 'Enter the hearing date' }).click();
      await p.locator('.sheet input[type=date]').first().fill('2026-12-28');
      await save(p);
      await p.waitForSelector('.court');
      await forward(p, 'Plea colloquy');
    },
  },
  {
    id: 'offer',
    title: 'What an offer changes',
    how: 'Leave Court view. Choose “Compare with an offer,” open charge 2 and remove it from the offer, then open “What the offer changes.”',
    look: 'Whether this answers the client who asks what they gain, and whether it is careful about what a plea does not end.',
    sel: '.sheet',
    parts: 2,
    go: async p => {
      await p.keyboard.press('Escape');
      await p.waitForSelector('.court', { state: 'detached' });
      await row(p, 'Compare with an offer');
      await p.locator('.line-main').nth(1).click();
      await p.locator('.btn.danger').click();
      if (await p.locator('.detail').count()) await p.locator('.back').click();
      await row(p, 'What the offer changes');
      await sheet(p);
    },
  },
  {
    id: 'preview',
    title: 'Before a PDF is made',
    how: 'Close the sheet. In Case, open “Dates and earlier convictions,” enter March 1, 2026 as the day of the offense and save. Then choose Client summary under Reports.',
    look: 'Whether the right side, the charges, the open points and the person it is written for can be checked at a glance. No file is made before “Save test PDF.”',
    sel: '.sheet',
    parts: 2,
    go: async p => {
      await shut(p);
      await onDay(p);
      await row(p, 'Client summary');
      await p.locator('.sheet .btn:not([disabled])', { hasText: 'Save test PDF' }).waitFor();
    },
  },
  {
    id: 'matrix',
    title: 'Matrix',
    how: 'Close the sheet and open Matrix. The cells for the two charges left in the offer are marked, further down the page.',
    look: 'Whether it matches the official matrix, 204 Pa. Code § 303a.14, and whether it can be read on a phone. The official one is a picture. The app’s copy is written out as text under this screen.',
    sel: '.screen',
    table: true,
    go: async p => {
      await shut(p);
      await tab(p, 'Matrix');
      await p.waitForSelector('.marked');
    },
  },
  {
    id: 'guide',
    title: 'Guide',
    how: 'Open Guide.',
    look: 'Whether these are the questions that come up in court.',
    sel: '.screen',
    go: p => tab(p, 'Guide'),
  },
  {
    id: 'score',
    title: 'Prior record score helper',
    how: 'In Guide, open “Work out the prior record score” and count two earlier convictions in one group.',
    look: 'Whether a person who does not do this every day could get the score right.',
    sel: '.sheet',
    go: async p => {
      await row(p, 'Work out');
      await sheet(p);
      for (let i = 0; i < 2; i++) await p.locator('.st [aria-label^="One more"]').nth(1).click();
    },
  },
  {
    id: 'privacy',
    title: 'Privacy and saved data',
    how: 'In Guide, open “Privacy and saved data.”',
    look: 'Whether it is plain what stays where, and what erasing does not reach.',
    sel: '.sheet',
    go: async p => {
      await shut(p);
      await row(p, 'Privacy and saved data');
      await sheet(p);
    },
  },
  {
    id: 'limits',
    title: 'Sources and limits',
    how: 'In Guide, open “Sources and limits.”',
    look: 'Whether the limits are stated where a lawyer would look for them.',
    sel: '.sheet',
    go: async p => {
      await shut(p);
      await row(p, 'Sources and limits');
      await sheet(p);
    },
  },
  {
    id: 'scan',
    title: 'Scan or Import Charges',
    how: 'Close the sheet. On Charges, clear the search and choose “Scan or Import Charges.”',
    look: 'Whether it is plain which pages are needed, where the charges will go and what stays on the device.',
    sel: '.ci-dialog',
    go: async p => {
      await shut(p);
      await tab(p, 'Charges');
      await search(p, '');
      await p.locator('[data-id=scan]').first().click();
      await p.waitForSelector('.ci-dialog .ci-ways');
    },
  },
  {
    id: 'scan-check',
    title: 'A complaint, checked against its page',
    how: 'Choose the PDF of the made-up complaint, which the start page hands out, and then “Read the charges.”',
    look: 'Whether each row can be compared with the page quickly, and whether an entry in doubt stands out.',
    sel: '.ci-dialog',
    go: async p => {
      await p.locator('.ci-dialog input[accept*=pdf]').setInputFiles(PAPERS.complaint);
      const read = p.locator('.ci-foot .btn:not([disabled])');
      /* The reader comes over first, all 119 MB of it. */
      await read.waitFor({ timeout: 90000 });
      await read.click();
      await p.waitForSelector('.ci-dialog .ci-row', { timeout: 240000 });
      await p.waitForFunction(() => [...document.querySelectorAll('.pv img')].some(i => i.naturalWidth));
    },
  },
  {
    id: 'form',
    title: 'Intake form',
    how: 'Close the scan. On Charges, under “Other ways to start,” choose “Start from an intake form.”',
    look: 'Whether it is clear what the form is, where to get an empty one and how a filled one comes in.',
    sel: '.ci-dialog',
    go: async p => {
      await leave(p);
      await p.locator('[data-id=form]').first().click();
      await p.waitForSelector('[data-id=form-type]');
    },
  },
  {
    id: 'form-answers',
    title: 'Intake form: the answers, section by section',
    how: 'Choose the made-up form that the start page hands out.',
    look: 'Whether the answers can be compared with the page, and whether it is clear which of them go into the case.',
    sel: '.ci-dialog',
    parts: 2,
    go: async p => {
      await p.locator('.ci-dialog input[type=file]').setInputFiles(PAPERS.form);
      await p.waitForSelector('.fm-title', { timeout: 60000 });
    },
  },
];
/* The same three charges on an iPad, held sideways. Only the pictures are new. */
export const tablet = [
  {
    id: 'ipad-charge',
    title: 'iPad: the list and a charge side by side',
    how: 'On a tablet, type “2702(a)(1),” open the first result and choose a prior record score of 2.',
    look: 'Whether the wide screen is put to use.',
    go: phone[2].go,
  },
  {
    id: 'ipad-case',
    title: 'iPad: a case',
    how: 'Add the same three charges as on the phone, then open Case.',
    look: 'Whether the totals and the consequences can be read together.',
    go: async p => {
      await tab(p, 'Charges');
      for (const q of THREE) await add(p, q);
      await search(p, '');
      await tab(p, 'Case');
      await score(p, 2);
    },
  },
  {
    id: 'ipad-court',
    title: 'iPad: Court view',
    how: 'In Case, choose Court view.',
    look: 'Whether it can be read from a lectern.',
    go: phone.find(s => s.id === 'court').go,
  },
];
export const dark = [
  {
    id: 'dark-charge',
    title: 'Dark setting: a charge',
    how: 'The app follows the phone’s light or dark setting. It can also be set in Guide, under Appearance.',
    look: 'Whether it holds up in a dim courtroom.',
    go: phone[2].go,
  },
];

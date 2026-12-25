/* The screens a reviewer should see, in the order a lawyer would meet them. tools/site.mjs walks through each list in one window, takes the pictures and writes down what a screen reader is given.
   how: the way there. look: what to judge. sel: the part of the page that is pictured and described. words: a smaller part to describe. parts: how many pictures, each one screenful further down. */
const search = (p, q) => p.fill('input[type=search]', q),
  tab = (p, t) => p.locator('.tabs button', { hasText: t }).click(),
  sheet = p => p.waitForSelector('.sheet'),
  row = (p, t) => p.locator('button.row', { hasText: t }).first().click(),
  shut = async p => {
    await p.keyboard.press('Escape');
    await p.waitForSelector('.sheet', { state: 'detached' });
  },
  add = async (p, q) => {
    await search(p, q);
    await p.locator('.results .add').first().click();
  },
  THREE = ['2702(a)(1)', 'persons not to possess within reach', 'dui 2nd offense highest'];
const area = (id, name, look, parts) => ({
  id,
  title: name + ' for one charge',
  how: `On the charge page, open ${name} under “If convicted.”`,
  look,
  sel: '.sheet',
  parts,
  go: async p => {
    if (await p.locator('.sheet').count()) await shut(p);
    await p.locator('section:has(> h2:text-is("If convicted")) button.row', { hasText: name }).click();
    await sheet(p);
  },
});
export const phone = [
  {
    id: 'home',
    title: 'Charges',
    how: 'The app opens here. The bar at the bottom moves between Charges, Case, Matrix and Guide.',
    look: 'Whether a lawyer who has never seen the app knows what to do. The yellow parts are only in this test version.',
    sel: '.screen',
    go: async () => {},
  },
  {
    id: 'search',
    title: 'Search results',
    how: 'Type “aggravated assault.”',
    look: 'Whether the lines can be told apart quickly. The number on the right is the offense gravity score.',
    sel: '.screen',
    go: async p => {
      await search(p, 'aggravated assault');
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
  area('immigration', 'Immigration', 'Whether unsettled law is shown as unsettled.', 1),
  {
    id: 'case',
    title: 'A case with three charges',
    how: 'Add “2702(a)(1),” “persons not to possess within reach” and “dui 2nd offense highest” from the search, then choose Case in the bar at the bottom. The prior record score is 2.',
    look: 'Whether the totals are right, and whether the difference between concurrent and consecutive is plain.',
    sel: '.screen',
    parts: 3,
    go: async p => {
      await shut(p);
      await tab(p, 'Charges');
      for (const q of THREE) await add(p, q);
      await search(p, '');
      await tab(p, 'Case');
      await p.locator('.prs button').nth(2).click();
    },
  },
  {
    id: 'about',
    title: 'About the defendant',
    how: 'In Case, open “About the defendant.” Choose “Owns firearms” and “Licensed or regulated work,” then Nursing.',
    look: 'Whether these are the right questions, and whether any is missing.',
    sel: '.sheet',
    go: async p => {
      await p.locator('[data-id=about]').click();
      await sheet(p);
      for (const t of ['Owns firearms', 'Licensed']) await p.locator('.sheet .chip', { hasText: t }).click();
      await p.locator('.sheet select').selectOption('nursing');
    },
  },
  {
    id: 'case-for-client',
    title: 'The same case for that defendant',
    how: 'Close the sheet.',
    look: 'Whether the new section, For this defendant, has what matters to this person.',
    sel: '.screen',
    at: 'For this defendant',
    go: shut,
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
    go: async p => {
      for (let i = 0; i < 3; i++) await p.locator('.court [aria-label=Next]').click();
    },
  },
  {
    id: 'court-plea',
    title: 'Court view: plea colloquy',
    how: 'Go one page further.',
    look: 'Whether this list matches what a Pennsylvania court must put on the record before it accepts a plea.',
    sel: '.court',
    words: '.court .page:not([inert])',
    go: p => p.locator('.court [aria-label=Next]').click(),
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
      await p.locator('.prs button').nth(2).click();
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

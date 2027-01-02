/* The fictional cases that the interface tests of the December 24, 2026 review share. Line numbers are those of the reviewed list; tests/review/kit.mjs checks that they still name the same lines. */
export const AGG = 98, // § 2702(a)(1), caused serious bodily injury, F-1, OGS 18
  DUI = 2034, // 75 Pa.C.S. § 3802(c), second offense, M-1, OGS 9
  RETAIL = 595, // § 3929(a)(1), over $1,000, F-3, OGS 7
  THEFT = 430; // § 3921(a), over $2,000 to $25,000, F-3, OGS 8
const facts = f => ({
  inchoate: false,
  dw: 'none',
  school: false,
  gang: false,
  gangConfirmed: false,
  dv: false,
  underlying: '',
  ...f,
});
export const charge = (uid, id, f = {}, more = {}) => ({
  uid,
  spec: { offense: id },
  facts: facts(f),
  own: null,
  ...more,
});
export const demo = (o = {}) => ({
  id: 'demo1',
  label: 'DEMO ONLY',
  prs: '1',
  charges: [charge('a1', AGG), charge('a2', DUI), charge('a3', RETAIL)],
  offer: null,
  side: 'charged',
  profile: {},
  said: {},
  page: 0,
  updated: 1,
  ...o,
});
/* A deadly weapon used, and a two-count offer. */
export const weapon = (o = {}) =>
  demo({
    charges: [charge('a1', AGG, { dw: 'used' }), charge('a2', DUI), charge('a3', RETAIL)],
    offer: [charge('b1', DUI), charge('b2', THEFT)],
    ...o,
  });
/* One case on the device, as the reviewed version wrote it. What the window and the device held before goes, except the settings: a newer copy of the same case would win. */
export async function seed(p, c) {
  await p.evaluate(x => {
    sessionStorage.clear();
    for (const k of ['cases', 'current', 'place', 'recents']) localStorage.removeItem('colloquy2.' + k);
    localStorage.setItem('colloquy2.current', JSON.stringify(x));
  }, c);
  await p.reload();
  await p.waitForSelector('.tabs');
}
/* How the charge on one line ended: its button, one answer, Save. As charged the button is the mark at the end of the line. Since December 27 a charge of the offer has the words "Change outcome" under it instead [C06]. */
export async function ends(p, n, how) {
  await p.locator('.line [data-outcome]').nth(n).click();
  await p.locator('.sheet').getByRole('radio', { name: how }).check();
  await p.locator('.sheet .btn', { hasText: 'Save' }).click();
  await p.locator('.sheet').waitFor({ state: 'detached' });
}
/* Since December 30, 2026 a window with entries that were not saved asks before it closes. Discard is the answer that leaves the case as it was. */
export async function discard(p) {
  await p.locator('.sheet [role=alertdialog]').waitFor();
  await p.waitForTimeout(500); // the question takes no answer from a double tap
  await p.locator('.sheet [role=alertdialog]').getByRole('button', { name: 'Discard' }).click();
  await p.locator('.sheet').waitFor({ state: 'detached' });
}
/* The case on the screen as it is stored: in its window until someone presses Keep, and on the device afterwards. */
export const kept = p =>
  p.evaluate(() => JSON.parse(sessionStorage.getItem('colloquy2.current') || localStorage.getItem('colloquy2.current')));
/* The day of the offense for the whole case, on the open Case page. The client summary waits for it. */
export async function onDay(p, day = '2026-03-01') {
  await p.locator('button.row', { hasText: 'Dates and earlier convictions' }).click();
  await p.locator('.sheet input[type=date]').first().fill(day);
  await p.locator('.sheet .btn', { hasText: /^Save$/ }).click();
  await p.waitForSelector('.sheet', { state: 'detached' });
}
/* Turns court view to the plea page. */
export async function toPlea(p) {
  for (let i = 0; i < 12; i++) {
    if (/Plea colloquy/.test(await p.locator('.court > header b').innerText())) return;
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForTimeout(80);
  }
  throw new Error('no plea page');
}
/* ---- the simpler screens of December 28, 2026 ----
 * The facts, the five scores side by side, the consequences and the authorities of a charge stand behind rows that name them. So do the five scores of a case that has one. A long list of results asks first, or stands closed under its headings.
 * These three open them as a person does, with one tap on the row that names the part. A part that is open already stays open, and a part that this charge does not have is passed over. */
const PARTS = ['facts', 'law', 'scores', 'convicted', 'sources', 'lines'];
export async function unfold(p, ...parts) {
  await p.waitForSelector('.detail .pieces');
  for (const k of parts.length ? parts : PARTS) {
    const row = p.locator(`.detail [data-part=${k}] > .fold-h > .fold[aria-expanded=false]`);
    if (await row.count()) await row.first().click();
  }
}
/* Every closed row of an open sheet, from the last to the first, so that no row moves the next one. */
export async function unfoldSheet(p) {
  for (const b of (await p.locator('.sheet .fold[aria-expanded=false]').all()).reverse()) await b.click();
}
/* The other results of a figure of the case, two or more of which wait behind one row under it. */
export async function unfoldTotals(p) {
  for (const b of (await p.locator('.totals .fold.others[aria-expanded=false]').all()).reverse()) await b.click();
}
/* Every closed row of the Case page. */
export async function unfoldCase(p) {
  await p.waitForSelector('.case');
  for (const b of (await p.locator('.case .fold[aria-expanded=false]').all()).reverse()) await b.click();
}
/* The areas of consequences under “If convicted” on the Case page. */
export async function openAreas(p) {
  const row = p.locator('.case .listed .fold[aria-expanded=false]');
  if (await row.count()) await row.first().click();
}
export async function openScore(p) {
  const row = p.locator('.case [data-id=case-score][aria-expanded=false]');
  if (await row.count()) await row.click();
}
export async function showAll(p) {
  const all = p.locator('.results [data-id=show-all]');
  if (await all.count()) await all.click();
}

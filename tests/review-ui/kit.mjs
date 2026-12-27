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
/* The case on the screen as it is stored: in its window until someone presses Keep, and on the device afterwards. */
export const kept = p =>
  p.evaluate(() => JSON.parse(sessionStorage.getItem('colloquy2.current') || localStorage.getItem('colloquy2.current')));
/* Turns court view to the plea page. */
export async function toPlea(p) {
  for (let i = 0; i < 12; i++) {
    if (/Plea colloquy/.test(await p.locator('.court > header b').innerText())) return;
    await p.locator('.court [aria-label=Next]').click();
    await p.waitForTimeout(80);
  }
  throw new Error('no plea page');
}

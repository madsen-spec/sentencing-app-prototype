/* What the tests of the December 24, 2026 review share: one fictional case is read on every surface at once, so a correction in one place cannot hide a wrong figure in another.
   Every expected value in these tests was worked out by hand from the statute or the printed matrix, never copied from the app. */
import { test, assert, server, M, rules, list, mk, byCite, done } from '../setup.mjs';
import { jsPDF } from 'jspdf';
export const R = await server.ssrLoadModule('/src/app/report.js'),
  Plea = await server.ssrLoadModule('/src/app/plea.js'),
  Engine = await server.ssrLoadModule('/src/engine/index.mjs');
export { test, assert, server, M, rules, list, mk, byCite, done };

jsPDF.API.events.push([
  'initialized',
  function () {
    const doc = this,
      real = doc.text,
      own = (doc.said = []);
    doc.text = function (s, x, y) {
      const page = doc.getCurrentPageInfo().pageNumber,
        bold = /bold/i.test(doc.getFont().fontStyle);
      for (const line of [].concat(s)) own.push({ page, s: String(line), x, y, bold });
      return real.apply(doc, arguments);
    };
  },
]);
export const flat = s =>
  String(s)
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
/* Every string inside a value, however deep, without following a charge's whole listing. */
export function strings(x, out = [], seen = new Set()) {
  if (typeof x === 'string') out.push(x);
  else if (x && typeof x === 'object' && !seen.has(x)) {
    seen.add(x);
    for (const v of Array.isArray(x) ? x : Object.values(x)) strings(v, out, seen);
  }
  return out;
}
const say = (...x) => flat(strings(x).join(' | '));
/* charges: [id, facts, more]. The first list is the charges as filed. */
export const charge = (id, facts = {}, more = {}) => ({ ...mk(id, facts), ...more });
export const caseOf = (charges, o = {}) => ({
  label: 'DEMO ONLY',
  prs: '1',
  profile: {},
  offer: null,
  side: 'charged',
  said: {},
  ...o,
  charges: charges.map((c, i) => ({ ...c, uid: c.uid && c.uid !== 't' ? c.uid : 'c' + (i + 1) })),
});
/* The pages of a saved report, each as one run of text in the order it was drawn. */
export async function pages(kind, state) {
  const doc = await R.buildReport(kind, state, M.caseView(state)),
    out = [];
  doc.said.forEach(t => (out[t.page - 1] = (out[t.page - 1] || '') + ' ' + t.s));
  return out.map(flat);
}
/* The plea page, as the rule stood on the day of the hearing. With no day entered both versions are read, because neither may carry a wrong figure. */
const pleaPages = state =>
  ((state.dates || {}).hearing ? [state.dates.hearing] : ['2026-12-30', '2027-01-20']).map(hearing =>
    Plea.plea(M.caseView({ ...state, dates: { ...state.dates, hearing } })),
  );
/* What one case says on each surface. */
export async function everywhere(state) {
  const v = M.caseView(state),
    one = x => ({
      figures: [x.max, x.maxFull, x.fine, x.min.text, x.min.caution, x.range && x.range.words],
      others: ['maximum', 'minimum', 'fine'].flatMap(k =>
        M.altsOf(x.solo, k).map(a => `${M.altName(a)}: ${M.altText(a)}`),
      ),
      raw: [x.info.raw.mandatory, x.info.raw.questions, x.info.raw.overrides, x.info.raw.mandatorySummary, x.info.raw.sources, x.info.raw.maximum],
      when: x.info.minimum.when,
      notes: [x.min.notes, M.notesFor(x), M.minimums(x), M.conditionsOf(x)],
    });
  return {
    detail: say(v.views.map(one)),
    rules: say(v.consequences.map(m => [m.rule.id, m.rule.title, m.rule.text, m.rule.needs])),
    totals: say(v.totals && v.totals.rows, v.conditions, v.notes),
    plea: say(pleaPages(state)),
    short: (await pages('short', state)).join(' '),
    full: (await pages('full', state)).join(' '),
    client: (await pages('client', state)).join(' '),
  };
}
/* No surface may say this. The message names the surface. */
export function nowhere(said, re, why) {
  for (const [where, words] of Object.entries(said)) {
    const hit = re.exec(words);
    assert.ok(!hit, `${why}: ${where} says “…${hit && words.slice(Math.max(0, hit.index - 60), hit.index + 120)}…”`);
  }
}
export const row = (v, key) => v.totals.rows.find(r => r.key === key);

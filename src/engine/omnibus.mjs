/* The omnibus scores of 204 Pa. Code § 303a.11. They are a fallback: § 303a.3(a)(4) uses them for "any offense not listed in § 303a.9 or § 303a.10", so a listed score always controls.
 * The general table, § 303a.11(a), is part of the calculator (Logic.OMNIBUS). This file holds the tables for boating and driving under the influence, § 303a.11(b) and (c),
 * and the few lines whose printed figure departs from the Commission's own rule. Those keep the printed figure, and the app says so.
 *
 * Read on December 25, 2026 in the Pennsylvania Code. The same tables stand on page 13 of the Commission's list of unpublished offenses.
 */
export const ONLY_UNLISTED = {
  text: 'Use this score only for an offense that the Commission does not list. A listed score always controls.',
  cite: '204 Pa. Code §§ 303a.3(a)(4), 303a.11(a)',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.11.html',
};
/* A summary offense has no line in the lists either, and that is no reason to give it a score. */
export const NO_SCORE = {
  text: 'A summary offense is not on the lists and has no gravity score. The guidelines do not cover it, so do not choose a score for one.',
  cite: '204 Pa. Code § 303a.2(a)(1)',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.2.html',
};
/* The group in the table is a default as well. The general rule on groups comes first. */
export const DEFAULT_GROUP = {
  text: 'The prior offense group shown is the default. An unlisted third-degree felony or first-degree misdemeanor is in group 3 if it is in chapters 25 to 32 of Title 18 or in the Uniform Firearms Act, or is listed in 42 Pa.C.S. § 9799.14. Group 4 is for a crime of violence under 42 Pa.C.S. § 9714(g).',
  cite: '204 Pa. Code § 303a.4(a)(3)',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.4.html',
};
export const AMENDED = {
  text: 'A new subsection of a listed section, or a listed offense whose definition, grade, minimum or maximum has changed, has a rule of its own. That rule can give another score.',
  cite: '204 Pa. Code § 303a.3(a)(4)(ii), (iii)',
  url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/204/chapter303a/s303a.3.html',
};
export const INFLUENCE = { cite: '204 Pa. Code § 303a.11(b), (c)', url: ONLY_UNLISTED.url };
/* Both tables have the same five steps. A step holds from this many days of mandatory jail. */
export const STEPS = [
  { days: 365, least: '1 year or more', ogs: 13, later: 'one more for each later offense, up to 15' },
  { days: 90, least: '90 days to under 1 year', ogs: 9 },
  { days: 30, least: '30 days to under 90 days', ogs: 8 },
  { days: 0, least: 'Under 30 days', ogs: 7 },
  { probation: true, least: '6 months of probation', ogs: 4 },
];
export const MOST = 15;
/* The score of the class, where it is higher. Title 30 is boating and title 75 is driving. M is a misdemeanor with no grade. */
export const CLASSES = {
  30: { 'M-1': 7, 'M-2': 4, M: 2 },
  75: { 'F-2': 11, 'F-3': 9, 'M-1': 7, 'M-2': 4, M: 2 },
};
/* The score of an unlisted DUI or boating offense. least: its mandatory minimum, { y, m, d, h } of jail or { m: 6, probation: true }. later: how many offenses past the first that reaches a year. */
export function influence(title, least, cls = '', later = 0) {
  const days = (least.y || 0) * 365 + (least.m || 0) * 30 + (least.d || 0) + (least.h || 0) / 24,
    step = STEPS.find(s => (least.probation ? s.probation : !s.probation && days >= s.days)),
    own = step.later ? Math.min(MOST, step.ogs + later) : step.ogs;
  return Math.max(own, CLASSES[title][cls] || 0);
}
/* Lines whose printed score or group is not the one the Commission's rule gives, by permanent ID (registry.mjs). line: the citation. score: what the table gives. group: what § 303a.4(a)(3) gives.
 * tests/review-23.test.mjs works the rule out again for every line and finds exactly these. */
export const DEPARTS = {
  L0119: { line: '18 Pa.C.S. § 2703.1', group: 3 },
  L1794: {
    line: '30 Pa.C.S. § 5502(a)(1)',
    score: 7,
    step: 'a minimum under 30 days',
    table: 'boating under the influence',
    cite: '204 Pa. Code §§ 303a.10, 303a.11(b)',
  },
  L2406: { line: '18 Pa.C.S. § 3929.1(a)', group: 1 },
  L2650: { line: '30 Pa.C.S. § 5507(a)', group: 2 },
  L2670: { line: '75 Pa.C.S. § 3723(a)', score: 7, cite: '204 Pa. Code § 303a.11(a)' },
  L2672: { line: '75 Pa.C.S. § 3723(a)', group: 2 },
};
const CITES = new Set(Object.values(DEPARTS).map(d => d.line));
/* The departure of one line, or null. The ID is looked up only where the citation is one of these. */
export const departs = (e, idOf) => (CITES.has(e.cite) && DEPARTS[idOf(e.id)]) || null;
/* What the notes on an unlisted offense say. */
export const unlistedNotes = () => [{ key: true, ...ONLY_UNLISTED }, DEFAULT_GROUP, AMENDED];
/* What the app says about it. e: the line. grade: its grade in words. */
export function departure(d, e, grade) {
  if (d.group)
    return {
      key: true,
      text: `The Commission prints prior offense group ${e.pog.replace(
        'POG',
        '',
      )} for this line. The general rule in § 303a.4(a)(3) gives group ${
        d.group
      }. Check this before scoring it as a prior.`,
      cite: e.src === 'unpub' ? '204 Pa. Code § 303a.4(a)(3)' : `204 Pa. Code §§ 303a.4(a)(3), ${e.src}`,
    };
  return {
    key: true,
    text: d.table
      ? `The Commission lists this line at offense gravity score ${e.ogs}. Its table for ${d.table} gives ${d.score} for ${d.step}. The listed score controls. Check it before you rely on the range.`
      : `The Commission’s reference list prints offense gravity score ${e.ogs} for this line. The table for an unlisted ${grade} gives ${d.score}. The app uses the printed score. Check it before you rely on the range.`,
    cite: d.cite,
  };
}

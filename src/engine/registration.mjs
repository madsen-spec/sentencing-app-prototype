/* The calendar of sex offender registration, 42 Pa.C.S. §§ 9799.15 and 9799.25, kept apart from every sentence figure: registration years are never added to prison or probation.
 * Read in the official statute, and § 9799.25(a.1) on a mirror, December 2026. A blank is never read as "no". Nothing here ends a registration: the longest answer is that a person may ask a court.
 * tier: 1, 2 or 3. A day is 'YYYY-MM-DD'. A maximum is a number of months. */
import { addDays, addMonths, daysIn } from './supervision.mjs';
const blank = x => x === null || x === undefined || x === '';

/* § 9799.15(g)(1) to (9): what must be reported in person, and never by phone. Travel abroad is a separate duty, 21 days ahead, § 9799.15(i). */
export const CHANGES = [
    'name',
    'address',
    'job',
    'school',
    'phone',
    'vehicle',
    'temporary lodging',
    'internet names',
    'professional license',
  ],
  CHANGE_DAYS = 3,
  ABROAD_DAYS = 21;

/* § 9799.15(e), (h)(1). confined: held in a correctional institution, where the visits are suspended. center: a community corrections center or contract facility, where they are not. */
export function appearances({ tier, transient, confined = false, center = false }) {
  const cite = '42 Pa.C.S. § 9799.15(e), (h)(1)',
    suspended = !!confined && !center;
  if (blank(transient)) return { perYear: null, suspended, needs: ['whether the person has a residence'], cite };
  return { perYear: transient ? 12 : { 1: 1, 2: 2, 3: 4 }[tier], suspended, needs: [], cite };
}

/* § 9799.25(a.1). years: how much of the registration period has passed. compliant: through the first three years. convictedMax: the longest maximum of any conviction in those three years, 0 for none.
   failed: a later conviction under 18 Pa.C.S. § 4915.1. svp: found to be a sexually violent predator. */
export function phoneChecks({ tier, years, compliant, convictedMax, transient, svp, failed = false }) {
  const cite = '42 Pa.C.S. § 9799.25(a.1)',
    out = (answer, why, needs = []) => ({ answer, why, needs, inPerson: null, byPhone: null, cite });
  if (tier === 1) return out('no', 'A Tier I registrant already appears once a year.');
  if (failed) return out('no', 'A conviction for failing to comply ends the reduced schedule.');
  if (!blank(years) && years < 3) return out('no', 'It opens only after the first three years of registration.');
  if (compliant === false) return out('no', 'The first three years must all have been compliant.');
  if (!blank(convictedMax) && convictedMax > 12)
    return out('no', 'A conviction in the first three years was punishable by more than one year.');
  const needs = [
    [years, 'how much of the registration period has passed'],
    [compliant, 'whether the first three years were compliant'],
    [convictedMax, 'any conviction in the first three years, with its maximum'],
    [transient, 'whether the person has a residence'],
    [svp, 'whether the person was found to be a sexually violent predator'],
  ]
    .filter(([v]) => blank(v))
    .map(([, say]) => say);
  if (needs.length) return out('open', 'A fact that decides it is missing.', needs);
  if (transient || svp)
    return out('review', 'The statute does not clearly give the phone option to this group. Do not rely on it.');
  return {
    answer: 'may',
    why: 'One visit a year stays in person. The other checks may be made by phone within three business days of the date.',
    needs: ['the State Police confirm that the person is eligible'],
    inPerson: 1,
    byPhone: tier === 3 ? 3 : 1,
    cite,
  };
}

/* § 9799.15(a.2)(1), (c). The day on which 25 countable years are over. confined: [{ from, to, center }], null if not known. Days in a correctional institution do not count, and days in a community center do.
   The statute does not name the day the count begins, so this is an estimate for an attorney. */
export function twentyFive({ from, confined }) {
  if (blank(from) || !confined)
    return { on: null, needs: [blank(from) ? 'when registration began' : 'every period in custody since then'] };
  const lost = daysIn(
    confined.filter(c => !c.center && c.to >= from).map(c => ({ ...c, from: c.from < from ? from : c.from })),
  );
  return { on: addDays(addMonths(from, 300), lost), needs: [] };
}
/* § 9799.15(a.2). released: the release from custody after the most recent conviction for any offense, '' if there was none, null if not known. convictions: [{ date, max }] since registration began.
   refused: the date a denial became final. */
export function exemption({ tier, from, released, convictions, confined, on, refused = '' }) {
  const cite = '42 Pa.C.S. § 9799.15(a.2)',
    asks =
      'The court orders an assessment and holds a hearing. The court decides, on clear and convincing evidence, and it may refuse.',
    out = (answer, day, needs, why = asks) => ({ answer, on: day, needs, why, cite });
  if (tier !== 3)
    return out('no', null, [], 'The petition is for lifetime registrants. The court may refuse those too.');
  if (released === null || !convictions)
    return out('open', null, ['the last release from custody, and every later conviction']);
  const start = released && released > from ? released : from,
    later = convictions.filter(c => c.date >= start);
  if (later.some(c => !blank(c.max) && c.max > 12))
    return out('not yet', null, [
      'the release from custody after the latest conviction punishable by more than one year',
    ]);
  if (later.some(c => blank(c.max))) return out('open', null, ['the maximum for each later conviction']);
  const t = twentyFive({ from: start, confined });
  if (!t.on) return out('open', null, t.needs);
  const again = refused ? addMonths(refused, 60) : '',
    day = again > t.on ? again : t.on;
  return out(on < day ? 'not yet' : 'may ask', day, []);
}

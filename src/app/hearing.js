/* The day of the plea hearing, the version of Pa.R.Crim.P. 590 it brings, and what is known about the plea. The lists themselves are in plea.js. */
/* Raised when the words of a list change, so that a check made against the old words is taken off (checks.js). A test holds the two together. */
export const WORDING = '2026-12-27';
export const VERSIONS = {
  old: {
    id: 'old',
    heading: 'Hearing through December 31, 2026',
    name: 'the rule in force through December 31, 2026',
    cite: 'Pa.R.Crim.P. 590 and Comment, as in force through December 31, 2026',
    url: 'https://www.pacodeandbulletin.gov/secure/pabulletin/data/vol56/56-33/1155.html',
    note: 'If the plea is not finished by that day, enter the new date and go over the new list.',
  },
  new: {
    id: 'new',
    heading: 'January 1, 2027 onward • amended inquiries',
    name: 'the rule in force from January 1, 2027',
    cite: 'Pa.R.Crim.P. 590, as amended effective January 1, 2027',
    url: 'https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/234/chapter5/s590.html',
    note: '',
  },
};
/* A real day, written YYYY-MM-DD. */
export const isDay = t => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t || '')) return false;
  const d = new Date(t + 'T00:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === t;
};
export const versionOf = day => (!isDay(day) ? null : day < '2027-01-01' ? 'old' : 'new');
export const NO_DATE =
  'Enter the date of the plea hearing. Rule 590 changed on January 1, 2027, and the list depends on the date of the hearing.';
/* Without a date both lists can be read, each for its own days, and neither can be worked through [A10]. */
export const HOLD =
  'Both lists are below, so either can be read. Nothing can be checked off before the date is entered.';
export const NOT_HERE = {
  mdj: 'A plea before a magisterial district judge follows Pa.R.Crim.P. 550. This list is for a court of common pleas.',
};
export const PMC =
  'Philadelphia Municipal Court follows Rule 590 through Pa.R.Crim.P. 1000(B), unless a Chapter 10 rule covers the point. Attorney review.';
/* What is known about the plea. A blank is not a no. The first three hold for the hearing, the rest for one side of the case. */
export const blankSide = () => ({ kind: '', agreement: '', terms: '', sealed: '', murder: '', rev: 0 });
export const blankPlea = () => ({ forum: '', counsel: '', written: '', charged: blankSide(), offer: blankSide() });
export const pleaOf = (state, side) => {
  const p = { ...blankPlea(), ...state.plea };
  return { forum: p.forum, counsel: p.counsel, written: p.written, ...blankSide(), ...p[side] };
};

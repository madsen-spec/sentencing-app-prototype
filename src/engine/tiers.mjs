/* The tier that 42 Pa.C.S. § 9799.14 gives an offense, with each paragraph's own exceptions.
 * Section 9718.2 (repeat sexual offenders) and § 9718.5 (added probation) reach only “an offense set forth in section 9799.14,” so a whole section of Title 18 is never enough:
 * § 2904 leaves out a parent, guardian or other lawful custodian, and § 3124.2 is listed subsection by subsection, without (a.6).
 * Each entry below is one paragraph of § 9799.14: the subsections it names and, where it turns on a fact, the fact. It goes by the statute, so it holds when the Commission's list is renumbered or reworded.
 * Read in the statute as amended through Act 41 of 2026 (July 20, 2026). An attempt, solicitation or conspiracy takes the tier of its object: Act 16 of 2024.
 */
const LAW = '42 Pa.C.S. § 9799.14';
export const TIER_LAW = {
  cite: LAW,
  url: 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/42/00.097.099.014..HTM',
};
const MINOR = /3011\(b\)|minor being subjected/i;
export const TIERS = [
  { para: '(b)(1)', tier: 1, at: ['2902(b)'] },
  { para: '(b)(2)', tier: 1, at: ['2903(b)'] },
  { para: '(b)(3)', tier: 1, at: ['2904'], turnsOn: 'custodian' },
  { para: '(b)(4)', tier: 1, at: ['2910'] },
  { para: '(b)(4.1)', tier: 1, at: ['3011(a)(1)', '3011(a)(2)'], notDesc: MINOR },
  { para: '(b)(4.2)', tier: 1, at: ['3013'] },
  { para: '(b)(5)', tier: 1, at: ['3124.2(a)', '3124.2(a.4)(1)'] },
  { para: '(b)(6)', tier: 1, at: ['3126(a)(1)'] },
  { para: '(b)(8)', tier: 1, at: ['6301(a)(1)(ii)'] },
  { para: '(b)(9)', tier: 1, at: ['6312(d)'] },
  { para: '(b)(10)', tier: 1, at: ['7507.1'] },
  { para: '(c)(1)', tier: 2, at: ['3011(b)'] },
  { para: '(c)(1)', tier: 2, at: ['3011(a)(1)', '3011(a)(2)'], desc: MINOR },
  { para: '(c)(1.1)', tier: 2, at: ['3122.1(a)(2)'] },
  { para: '(c)(1.2)', tier: 2, at: ['3124.2(a.2)', '3124.2(a.3)'] },
  {
    para: '(c)(1.3)',
    tier: 2,
    at: ['3126(a)(2)', '3126(a)(3)', '3126(a)(4)', '3126(a)(5)', '3126(a)(6)', '3126(a)(8)'],
  },
  { para: '(c)(1.4)', tier: 2, at: ['3012'], turnsOn: 'servitude' },
  { para: '(c)(1.5)', tier: 2, at: ['3124.3'], from: '2025-06-30', act: 'Act 22 of 2025' },
  { para: '(c)(2)', tier: 2, at: ['3027(b)'] }, // § 3027 and this paragraph took effect together, September 18, 2026
  { para: '(c)(2), as it stood before Act 41 of 2026; (c)(17)', tier: 2, at: ['5902(b.1)'] },
  { para: '(c)(3)', tier: 2, at: ['5903(a)(3)(ii)', '5903(a)(4)(ii)', '5903(a)(5)(ii)', '5903(a)(6)'] },
  { para: '(c)(4)', tier: 2, at: ['6312(b)', '6312(c)'] },
  { para: '(c)(5)', tier: 2, at: ['6318'] },
  { para: '(c)(6)', tier: 2, at: ['6320'] },
  { para: '(d)(1)', tier: 3, at: ['2901(a.1)'] },
  { para: '(d)(2)', tier: 3, at: ['3121'] },
  { para: '(d)(3)', tier: 3, at: ['3122.1(b)'] },
  { para: '(d)(4)', tier: 3, at: ['3123'] },
  { para: '(d)(5)', tier: 3, at: ['3124.1'] },
  { para: '(d)(6)', tier: 3, at: ['3124.2(a.1)', '3124.2(a.4)(2)'] },
  { para: '(d)(7)', tier: 3, at: ['3125'] },
  { para: '(d)(8)', tier: 3, at: ['3126(a)(7)'] },
  { para: '(d)(9)', tier: 3, at: ['4302(b)'] },
];
export const longDate = d =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
const under = (key, want) => key === want || (key.startsWith(want) && /[(I]/.test(key[want.length]));
/* What the app asks about the person and the child, § 9799.14(b)(3). A line the Commission marks “parent/guardian” already answers it. */
export const CUSTODIAN = {
  parent: 'the child’s parent or guardian',
  other: 'another lawful custodian of the child',
  none: 'not the child’s parent, guardian or other lawful custodian',
};
const no = (why, para = '') => ({
  answer: 'no',
  tier: null,
  para,
  why,
  needs: '',
  cite: para ? LAW + para : LAW,
  url: TIER_LAW.url,
});
/* p: Limits.identify(row). f: the facts on the charge. inchoate: an attempt, solicitation or conspiracy to commit this offense. */
export function tierOf(p, f = {}, inchoate = false) {
  if (p.title !== '18') return no('The offense is not one of the Title 18 offenses in § 9799.14.');
  /* A line that names no object crime, §§ 901 to 903, takes the tier of the crime it was aimed at. */
  if (/^90[123](?!\d)/.test(p.key))
    return {
      answer: 'need',
      tier: null,
      para: '(b), (c), (d)',
      why: 'An attempt, solicitation or conspiracy takes the tier of the crime it was aimed at.',
      needs: 'the crime it was aimed at is listed in 42 Pa.C.S. § 9799.14',
      ask: 'object',
      cite: LAW + '(b), (c), (d)',
      url: TIER_LAW.url,
    };
  const x = TIERS.find(
    t => t.at.some(k => under(p.key, k)) && (!t.desc || t.desc.test(p.desc)) && !(t.notDesc && t.notDesc.test(p.desc)),
  );
  if (!x) return no('This subsection is not listed in § 9799.14.');
  const base = { tier: x.tier, para: x.para, cite: LAW + x.para, url: TIER_LAW.url, inchoate },
    yes = why => ({ answer: 'yes', why, needs: '', ...base }),
    need = (ask, why, needs) => ({ answer: 'need', ask, why, needs, ...base });
  if (x.turnsOn === 'custodian') {
    const who = /parent\s*\/\s*guardian/i.test(p.desc) ? 'parent' : f.custodian || '';
    if (who === 'parent' || who === 'other')
      return {
        ...no(
          `Section 9799.14(b)(3) leaves out a parent, guardian or other lawful custodian. Here the person is ${CUSTODIAN[who]}.`,
          x.para,
        ),
        excepted: who,
      };
    return who === 'none'
      ? yes('The person is not the child’s parent, guardian or other lawful custodian.')
      : need(
          'custodian',
          'Section 9799.14(b)(3) leaves out a parent, guardian or other lawful custodian.',
          'the person is not the child’s parent, guardian or other lawful custodian',
        );
  }
  if (x.turnsOn === 'servitude' && f.servitude !== 'sexual')
    return f.servitude === 'labor'
      ? no('Section 9799.14(c)(1.4) lists this offense only as it relates to sexual servitude.', x.para)
      : need(
          'servitude',
          'Section 9799.14(c)(1.4) lists this offense only as it relates to sexual servitude.',
          'the case involves sexual servitude',
        );
  if (x.from && !(f.offenseDate && f.offenseDate >= x.from))
    return need(
      'date',
      `${x.act} added this offense to the list. Whether it reaches earlier conduct is not settled.`,
      `the offense was committed on or after ${longDate(x.from)}`,
    );
  /* Act 16 of 2024 put an attempt, solicitation or conspiracy to commit §§ 3011(a), 3012 and 3013 on the list. One to commit § 3011(b) was there before it, in former § 9799.14(c)(18). */
  if (
    inchoate &&
    /^\(b\)\(4\.[12]\)$|^\(c\)\(1\.4\)$/.test(x.para) &&
    !(f.offenseDate && f.offenseDate >= '2024-05-08')
  )
    return need(
      'date',
      'Act 16 of 2024 put an attempt, solicitation or conspiracy to commit this offense on the list. Whether it reaches earlier conduct is not settled.',
      'the attempt, solicitation or conspiracy was on or after May 8, 2024',
    );
  return yes('');
}

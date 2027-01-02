/* Earlier DUI matters: what each one is, when it counts, and what it changes.
 *
 * history.dui: '' | 'none' | 'some'. Each matter stands in history.list with kind 'dui':
 *   what        ''           not known
 *               'dui'        a conviction under § 3802 or former § 3731 that is not under § 3802(h)(1)
 *               'h1'         a conviction for DUI after diversion, § 3802(h)(1)
 *               'unsure'     a DUI conviction whose subsection is not known
 *               'juvenile'   a juvenile adjudication for DUI
 *               'accepted'   ARD accepted and not completed          'completed'  ARD completed
 *               '3735'       homicide by vehicle while DUI           'refusal'    a reported test refusal without a conviction
 *   state       '' | 'pa' | 'nj' | 'nya' | 'ny' | 'other'            'nya' is New York's aggravated DWI, § 1192(2-a), and 'ny' another subdivision of that section
 *   offense, accepted, completed, convicted, sentenced      '' | 'YYYY-MM-DD'. On an 'h1' entry, completed is the day that diversion program ended. On a 'juvenile' entry, convicted is the day of the adjudication
 *   lowest      '' | 'yes' | 'no'      the person's first § 3802 offense, and an ungraded § 3802(a)(2)
 *   commercial  '' | 'yes' | 'no'      a commercial driver at the time
 *   seen        '' | 'yes' | 'no'      someone has seen the record
 *
 * One earlier matter answers several questions, and each statute asks its own. Each looks at ten years, but not from the same day:
 *   the offense number        the conviction, § 3806(a), (b)(1)                 an ARD alone never counts
 *   § 3802(h)(1)              the completion of the diversion program, § 3806(b)(4)
 *   a new ARD                 the guilty finding or the acceptance, § 3807(a)(2)(i)
 *   the full assessment       the sentence, § 3814(2)(i)
 *   the interlock exception   the completion, § 3805(a.1)(3)
 * Homicide by vehicle while DUI counts whatever came before its sentence, without a limit in time, § 3735(a)(1)(ii), (a)(3).
 * The lifetime loss of commercial driving looks back without a limit, § 1611(c), and there an ARD counts as a conviction, § 1603.
 * A blank is never read as “no.”
 *
 * Read in the statutes as they stood on December 25, 2026: 75 Pa.C.S. §§ 1603, 1611, 3735, 3802 to 3807, 3814; Act 58 of 2025; Act 36 of 2026.
 */
import { isDay } from './calendar.mjs';
import { CROSSED, dated } from './history.mjs';

export const ACT58 = '2025-12-22',
  ANY_FROM = '2027-11-20'; // § 3805(a.1) as Act 36 of 2026 rewrites it, 16 months after July 20, 2026
const DAY = 864e5,
  utc = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8));
export const spell = s =>
  new Date(utc(s)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

/* ---- ten years ---- */
/* A weekend day, or a day that is or may be a legal holiday. 1 Pa.C.S. § 1908 leaves such a day out at the end of a period. The list errs toward “may be,” because it only decides whether an answer stays open for a day or two. */
function idle(t) {
  const d = new Date(t),
    w = d.getUTCDay(),
    m = d.getUTCMonth() + 1,
    n = d.getUTCDate(),
    nth = Math.ceil(n / 7);
  return (
    w % 6 === 0 ||
    /^(?:1-1|2-12|6-14|6-19|7-4|11-11|12-25)$/.test(m + '-' + n) ||
    (w === 1 &&
      ((m < 3 && nth === 3) ||
        (m === 5 && n > 24) ||
        (m === 9 && nth === 1) ||
        (m === 10 && nth === 2) ||
        /^(?:1-2|6-20|7-5|11-12|12-26)$/.test(m + '-' + n))) ||
    (w === 2 && m === 11 && n > 1 && n < 9) ||
    (w === 4 && m === 11 && nth === 4) ||
    (w === 5 && ((m === 3 && n > 19) || (m === 4 && n < 24)))
  );
}
/* The same day so many years away. February 29 has no such day in most years, and then the end of the period is doubtful by a day. */
function yearsFrom(t, n) {
  const d = new Date(t),
    to = Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()),
    lost = new Date(to).getUTCMonth() !== d.getUTCMonth();
  return { day: lost ? to - DAY : to, lost };
}
/* Two ways to count ten years. Each says 'yes', 'no', or 'edge' where the last day of the period is one that § 1908 may leave out.
 * Forward from a day, as in § 3802(h)(1), “within 10 years after completing” the program: the last day is the tenth anniversary. */
export function tenYears(from, offense) {
  const end = yearsFrom(utc(from), 10),
    b = utc(offense);
  if (b <= end.day) return 'yes';
  let last = end.day + (end.lost ? DAY : 0);
  while (idle(last)) last += DAY;
  return b <= last ? 'edge' : 'no';
}
/* Back from the present offense, as in §§ 3806(b)(1)(i), (b)(4), 3807(a)(2)(i), 3814(2)(i) and 3805(a.1)(3), “within 10 years prior to”: the last day is the same day ten years earlier. */
export function withinTen(day, offense) {
  const a = utc(day),
    start = yearsFrom(utc(offense), -10);
  if (a >= start.day + (start.lost ? DAY : 0)) return 'yes';
  let first = start.day;
  while (idle(first)) first -= DAY;
  return a >= first ? 'edge' : 'no';
}
const EDGE =
  'whether the ten years had run, because their last day was a weekend day, February 29 or a day that may be a legal holiday, 1 Pa.C.S. § 1908';

/* ---- one matter, one question ---- */
/* The answers that belong to each kind of matter, besides the day of the offense, the commercial driver and the record. The form asks for no others (DUI_ASKED in src/app/questions.js). One that was given for another kind before stays in the saved case, where nobody sees it, so it is not read here. */
const ASKED = {
    dui: ['state', 'convicted', 'sentenced', 'lowest'],
    unsure: ['state', 'convicted', 'sentenced', 'lowest'],
    h1: ['completed', 'convicted', 'sentenced'],
    3735: ['convicted', 'sentenced'],
    juvenile: ['state', 'convicted'],
    completed: ['state', 'accepted', 'completed', 'lowest'],
    accepted: ['state', 'accepted', 'lowest'],
    refusal: [],
  },
  LEFT = ['state', 'offense', 'accepted', 'completed', 'convicted', 'sentenced', 'lowest', 'commercial', 'seen'],
  own = x => {
    const l = x.what ? ['offense', 'commercial', 'seen', ...(ASKED[x.what] || [])] : [];
    return { ...x, ...Object.fromEntries(LEFT.filter(k => x[k] && !l.includes(k)).map(k => [k, ''])) };
  };
/* The entered matters, while the answer is that there are any. After a change to “No” or “Not known” the entries stay in the saved case, where nobody sees them, so they are not read. */
export const enteredMatters = h => ((h && h.dui === 'some' && h.list) || []).filter(x => x.kind === 'dui').map(own);
/* The same with only the days that exist and that fit each other. */
export const mattersOf = h => enteredMatters(h).map(dated);
const saidOf = h => (h && h.dui) || '',
  IS_CONVICTION = /^(?:dui|h1|unsure|juvenile)$/,
  IS_ARD = /^(?:accepted|completed)$/,
  open = (...missing) => ({ answer: 'open', missing }),
  no = (why, cite) => ({ answer: 'no', why, ...(cite ? { cite } : {}) }),
  YES = { answer: 'yes' };
const THIS_DAY = 'the date of the present offense',
  WHAT = 'what the earlier matter was';
/* Commonwealth v. Molnar, 2026 PA Super 256, one judge dissenting. It read N.J.S.A. 39:4-50(a) and N.Y. Veh. & Traf. Law § 1192(2-a), and no other subdivision of § 1192. */
const UNLIKE = {
  nj: 'New Jersey’s DUI law is not substantially similar to § 3802.',
  nya: 'New York’s aggravated DWI law is not substantially similar to § 3802.',
};
export const MOLNAR = /New Jersey|New York/;
/* The state is asked only where it can differ: §§ 3802(h)(1) and 3735 are Pennsylvania’s. */
const stateOf = x => (/^(?:h1|3735)$/.test(x.what) ? 'pa' : x.state || '');
/* § 3806: is it a prior offense for the grade and the penalty of an offense on that day? sentencing is the day of sentence here. The earlier sentence has to come before it, § 3806(a), but not before the present offense, (b)(1)(ii). */
export function countsAsPrior(x, offense, sentencing = '') {
  if (IS_ARD.test(x.what)) return no('An ARD alone is not a prior offense.');
  if (x.what === 'refusal') return no('A refusal without a conviction is not a prior offense.');
  if (x.what === '3735')
    return no('The DUI conviction behind a conviction for homicide by vehicle while DUI is a matter of its own.');
  if (!x.what) return open(WHAT);
  const missing = [],
    state = stateOf(x),
    child = x.what === 'juvenile',
    judged = child ? x.convicted : x.sentenced;
  if (UNLIKE[state]) return no(UNLIKE[state]);
  if (state === 'ny') missing.push('whether that New York offense is substantially similar to § 3802');
  if (state === 'other') missing.push('whether that state’s law is substantially similar to § 3802');
  if (!state) missing.push('the state of the earlier conviction');
  if (!isDay(offense)) missing.push(THIS_DAY);
  if (x.wrong) missing.push(CROSSED);
  else {
    if (!isDay(x.convicted)) missing.push(child ? 'the day of the adjudication' : 'the day of the earlier conviction');
    if (!isDay(judged) && !child) missing.push('the day of sentence for the earlier conviction');
  }
  if (isDay(judged) && isDay(sentencing)) {
    if (judged > sentencing) return no('That case came to its sentence after this one.');
    if (judged === sentencing) missing.push('whether a DUI sentenced on the same day counts');
  } else if (isDay(judged) && isDay(offense) && judged >= offense)
    missing.push('the day of sentencing here, which has to come after that sentence');
  const at = [x.convicted, judged]
    .filter(isDay)
    .map(d => (!isDay(offense) ? '' : d >= offense ? 'yes' : withinTen(d, offense)));
  /* A sentence comes on the day of the conviction or after it. So an old day of sentence settles both, and an old day of conviction alone settles nothing: the sentence can lie within the ten years. */
  if (isDay(judged) && at.every(a => a === 'no'))
    return no('The earlier conviction came more than 10 years before this offense.');
  if (at.includes('edge')) missing.push(EDGE);
  else if (at.includes('yes') && at.includes('no'))
    missing.push('whether the day of conviction or the day of sentence counts');
  return missing.length ? open(...missing) : YES;
}
/* Two convictions with one offense date can come from one drive. § 3806(a) speaks of “any conviction,” with a judgment of sentence, and no criminal decision was found on whether one drive then counts once or twice.
   So such matters are one for sure, and more only perhaps. */
const ONE_DAY = 'whether two convictions with the same offense date count as one prior offense or as two',
  drives = l => new Set(l.map((x, i) => (isDay(x.offense) ? x.offense : i))).size;
/* What does not fit among the days of these matters, in words (history.mjs). Such days are not used, so the matter stays open. A line whose figures rest on it has none until they are corrected (dui-after.mjs). */
export const wrongIn = l => [...new Set(l.flatMap(x => x.wrong || []))];
/* How many prior offenses the entered matters come to: the fewest and the most. wrong: what does not fit among the days of the ones that may count. sound: the most without those. */
export function priorCount(history, offense, sentencing) {
  if (saidOf(history) === 'none')
    return { least: 0, most: 0, sound: 0, missing: [], said: 'none', left: [], wrong: [] };
  const l = mattersOf(history);
  if (saidOf(history) !== 'some' || !l.length)
    return {
      least: 0,
      most: Infinity,
      sound: Infinity,
      missing: ['the earlier DUI matters'],
      said: saidOf(history),
      left: [],
      wrong: [],
    };
  const read = l.map(x => countsAsPrior(x, offense, sentencing)),
    of = re => l.filter((x, i) => re.test(read[i].answer)),
    may = of(/^(?:yes|open)$/);
  return {
    least: drives(of(/^yes$/)),
    most: may.length,
    sound: may.filter(x => !x.wrong).length,
    missing: [...new Set([...read.flatMap(r => r.missing || []), ...(drives(may) < may.length ? [ONE_DAY] : [])])],
    said: 'some',
    left: [...new Set(read.filter(r => r.why).map(r => r.why))],
    wrong: wrongIn(may),
  };
}
/* § 3802(h)(1): did this offense come after a completed diversion program, and no more than ten years after it? A conviction under § 3802(h)(1) tells of such a program too. */
export function afterDiversion(x, offense) {
  if (isDay(offense) && offense < ACT58)
    return no('Section 3802(h) took effect on December 22, 2025, and this offense came before it.');
  if (!x.what) return open(WHAT);
  if (x.what === 'unsure') return open('the subsection of the earlier conviction');
  if (x.what === 'accepted') return no('The diversion program was accepted and not completed.');
  if (x.what !== 'completed' && x.what !== 'h1') return no('It was not a completed diversion program.');
  const state = stateOf(x);
  if (UNLIKE[state]) return no(UNLIKE[state]);
  if (!isDay(offense)) return open(THIS_DAY);
  if (!isDay(x.completed)) return open(x.wrong ? CROSSED : 'the day the diversion program was completed');
  if (x.completed > offense) return no('The diversion program was completed after this offense.');
  if (x.completed === offense) return open('which came first on that day, the completion or this offense');
  const t = tenYears(x.completed, offense);
  if (t === 'no') return no('The diversion program was completed more than 10 years before this offense.');
  const missing = [
    t === 'edge' && EDGE,
    !state && 'the state of that diversion program',
    /^(?:ny|other)$/.test(state) &&
      'whether that program and that state’s DUI law are substantially similar to Pennsylvania’s',
  ].filter(Boolean);
  return missing.length ? open(...missing) : YES;
}
/* Is this matter the conviction under § 3802(h)(1) that raises an offense on that day? */
const H1 = '75 Pa.C.S. § 3802(h)(1)',
  TOOK = 'Act 58 of 2025, §§ 3, 10';
function raises(x, offense, sentencing) {
  const early = [x.offense, x.convicted].some(d => isDay(d) && d < ACT58);
  if (IS_ARD.test(x.what))
    return no(
      'You entered an ARD and no conviction. Accepting or completing ARD is not a conviction under § 3802(h)(1).',
      '75 Pa.C.S. §§ 3802(h)(1), 3806(a)',
    );
  if (x.what === 'refusal' || x.what === '3735') return no('You entered no conviction under § 3802(h)(1).', H1);
  if (x.what !== 'h1') {
    if (early)
      return no(
        'You entered an earlier conviction from before December 22, 2025, the day § 3802(h)(1) took effect.',
        TOOK,
      );
    if (stateOf(x) && stateOf(x) !== 'pa')
      return no('You entered an earlier conviction under the law of another state, not under § 3802(h)(1).', H1);
    if (x.what === 'dui')
      return x.seen === 'yes'
        ? no('You entered an earlier conviction that is not under § 3802(h)(1), and its record was seen.', H1)
        : open('the record of the earlier conviction, which shows its subsection');
    return open(x.what ? 'the subsection of the earlier conviction' : WHAT);
  }
  const prior = countsAsPrior(x, offense, sentencing);
  if (prior.answer === 'no') return no(prior.why, '75 Pa.C.S. § 3806(a), (b)');
  const missing = [...(prior.missing || [])];
  if (early) missing.push('how a case from before December 22, 2025 became a conviction under § 3802(h)(1)');
  if (x.seen !== 'yes') missing.push('the record of the conviction under § 3802(h)(1)');
  if (!isDay(x.completed)) missing.push('the day that diversion program ended');
  else {
    if (isDay(x.offense) && x.completed >= x.offense)
      missing.push('how the diversion program ended before the offense that led to that conviction');
    const t = isDay(offense) && withinTen(x.completed, offense);
    if (t === 'no')
      return no(
        'You entered a conviction under § 3802(h)(1) whose diversion program ended more than 10 years before this offense, so it counts as an ordinary prior offense.',
        '75 Pa.C.S. § 3806(b)(4)',
      );
    if (t === 'edge') missing.push(EDGE);
  }
  return missing.length ? open(...missing) : { ...YES, x };
}
/* Does an earlier conviction under § 3802(h)(1) raise this offense? earlier: how many earlier offenses the charged line already counts, none on a line under § 3802(h)(1) itself. */
export function priorH1(history, offense, earlier = 1, sentencing = '') {
  if (isDay(offense) && offense < ACT58)
    return no(
      'You entered an offense before December 22, 2025, the day § 3802(h)(1) and the higher sentence after it took effect.',
      TOOK,
    );
  if (saidOf(history) === 'none')
    return no('You answered that there is no earlier DUI matter.', '75 Pa.C.S. § 3806(a)');
  const l = mattersOf(history);
  if (saidOf(history) !== 'some' || !l.length)
    return open(
      earlier
        ? `whether ${earlier > 1 ? 'one of the earlier convictions' : 'the earlier conviction'} is under § 3802(h)(1)`
        : 'whether there is an earlier conviction under § 3802(h)(1)',
      'the day that diversion program ended',
      ...(isDay(offense) ? [] : [THIS_DAY]),
    );
  const read = l.map(x => ({ ...raises(x, offense, sentencing), was: IS_CONVICTION.test(x.what) })),
    hit = read.find(r => r.answer === 'yes');
  if (hit) return hit;
  const missing = [...new Set(read.flatMap(r => r.missing || []))],
    entered = l.filter(x => !x.what || IS_CONVICTION.test(x.what)).length;
  if (entered && entered < earlier) missing.push('the other earlier conviction, which is not entered yet');
  return missing.length ? { answer: 'open', missing } : read.find(r => r.was) || read[0];
}

/* ---- homicide by vehicle while DUI, § 3735(a)(1)(ii), (a)(3) ---- */
/* It names a “conviction, adjudication of delinquency or other form of preliminary disposition” that came “before sentencing on the present violation.” An ARD is such a disposition by its words. Shifflett took it out of the count for the penalties of § 3804, and no decision on § 3735 was found. */
function beforeDeath(x, offense, sentencing) {
  if (!x.what) return open(WHAT);
  if (x.what === 'refusal') return no('A refusal without a conviction does not count.');
  const state = stateOf(x),
    ard = IS_ARD.test(x.what),
    day = ard ? x.accepted || x.completed : x.convicted,
    missing = [];
  if (UNLIKE[state]) return no(UNLIKE[state]);
  if (ard) missing.push('whether an ARD still counts for this offense after Commonwealth v. Shifflett');
  if (state === 'ny') missing.push('whether that New York offense is substantially similar to § 3802');
  if (state === 'other') missing.push('whether that state’s law is substantially similar to § 3802');
  if (!state) missing.push('the state of the earlier ' + (ard ? 'ARD' : 'conviction'));
  if (!isDay(day))
    missing.push(x.wrong ? CROSSED : ard ? 'the day the ARD was accepted' : 'the day of the earlier conviction');
  else if (isDay(sentencing) && day > sentencing) return no('That case was decided after the sentence here.');
  else if (isDay(sentencing) ? day === sentencing : !isDay(offense) || day >= offense)
    missing.push('the day of sentencing here, which has to come after that case was decided');
  return missing.length ? open(...missing) : YES;
}
const SEVEN = '75 Pa.C.S. § 3735(a)(3)';
/* wrong: what does not fit among the days of the ones that may count. one: is there an earlier matter at all? two: are there two? h1: is there a conviction under § 3802(h)(1)? The ten years of § 3806 do not hold here. */
export function deathPriors(history, offense, sentencing = '') {
  const l = mattersOf(history),
    early =
      isDay(offense) &&
      offense < ACT58 &&
      no(
        'You entered an offense before December 22, 2025, the day the seven years for a § 3802(h)(1) conviction took effect.',
        TOOK,
      );
  if (saidOf(history) === 'none') {
    const none = no('You answered that there is no earlier DUI matter.', SEVEN);
    return { wrong: [], one: none, two: none, h1: none };
  }
  if (saidOf(history) !== 'some' || !l.length)
    return {
      wrong: [],
      one: open('the earlier DUI matters'),
      two: open('how many earlier DUI matters there are'),
      h1: early || open('whether there is an earlier conviction under § 3802(h)(1)'),
    };
  const read = l.map(x => beforeDeath(x, offense, sentencing)),
    of = re => l.filter((x, i) => re.test(read[i].answer)),
    may = of(/^(?:yes|open)$/),
    sure = drives(of(/^yes$/)),
    most = may.length,
    all = list => [...new Set(list.flatMap(r => r.missing || []))],
    atLeast = n =>
      sure >= n
        ? YES
        : most >= n
        ? open(...new Set([...all(read), ...(drives(may) < may.length ? [ONE_DAY] : [])]))
        : no(
            `You entered ${
              sure
                ? 'one earlier matter that counts'
                : most
                ? 'only one earlier matter that may count'
                : 'no earlier matter that counts'
            }.${[...new Set(read.filter(r => r.why).map(r => ' ' + r.why))].join(
              '',
            )} Seven years need two, or a conviction under § 3802(h)(1).`,
            SEVEN,
          ),
    under = l.map((x, i) => {
      if (x.what !== 'h1') return raises(x, offense, sentencing);
      if (read[i].answer === 'no') return read[i];
      const missing = [
        ...(read[i].missing || []),
        ...([x.offense, x.convicted].some(d => isDay(d) && d < ACT58)
          ? ['how a case from before December 22, 2025 became a conviction under § 3802(h)(1)']
          : []),
        ...(x.seen === 'yes' ? [] : ['the record of the conviction under § 3802(h)(1)']),
      ];
      return missing.length ? open(...missing) : YES;
    });
  return {
    wrong: wrongIn(may),
    one: atLeast(1),
    two: atLeast(2),
    h1:
      early ||
      (under.some(r => r.answer === 'yes')
        ? YES
        : under.some(r => r.answer === 'open')
        ? open(...all(under))
        : under[0]),
  };
}

/* ---- the rules that wait for an answer (answers.mjs) ---- */
const factsOf = row => row.facts || {},
  every = l => (l.length < 3 ? l.join(' and ') : l.slice(0, -1).join(', ') + ', and ' + l[l.length - 1]),
  either = l => (l.length < 3 ? l.join(', or ') : l.slice(0, -1).join(', ') + ', or ' + l[l.length - 1]),
  none = h => saidOf(h) === 'none',
  /* One matter that says yes is enough. Without any matter entered, or with one that is not settled, the question stays open. */
  any = (h, read) => {
    if (none(h)) return 'no';
    const l = saidOf(h) === 'some' ? mattersOf(h).map(read) : [];
    return l.includes('yes') ? 'yes' : !l.length || l.includes('open') ? 'open' : 'no';
  };
/* .159, 0.16: a level as the laboratory writes it. */
export const LEVEL = /^0?\.\d{1,4}$/;
const sentencedBefore = offense => x => {
  if (IS_ARD.test(x.what) || x.what === 'refusal') return 'no';
  const child = x.what === 'juvenile', // an adjudication is not called a sentence, so within the ten years it stays open
    day = child ? x.convicted : x.sentenced;
  if (!isDay(offense) || !isDay(day)) return 'open';
  if (day >= offense) return 'no';
  const t = withinTen(day, offense);
  return t === 'no'
    ? 'no'
    : t === 'edge' || child || !IS_CONVICTION.test(x.what) || stateOf(x) !== 'pa'
    ? 'open'
    : 'yes';
};
/* § 3814(2): what makes the full assessment mandatory. */
export function assessment(row) {
  const f = factsOf(row),
    past = any(row.history, sentencedBefore(f.offenseDate)),
    level = LEVEL.test(f.bac || '') && f.bacAt === 'driving' ? (Number(f.bac) >= 0.16 ? 'yes' : 'no') : 'open',
    shown = f.evaluation || 'open',
    all = [past, level, shown];
  if (all.includes('yes')) return YES;
  if (!all.includes('open'))
    return {
      answer: 'no',
      why: 'You entered a BAC below 0.16% at the time of the offense, no DUI sentence in the 10 years before it and an evaluation that shows no need.',
      cite: '75 Pa.C.S. § 3814(2)',
    };
  return {
    answer: 'open',
    needs: either(
      [
        past === 'open' && 'the driver was sentenced for DUI within 10 years before this offense',
        level === 'open' &&
          'the BAC at the time of the offense was at least 0.16%' +
            (f.bacAt === 'later' ? ' (a later sample alone does not settle that)' : ''),
        shown === 'open' && 'the evaluation shows a need for counseling or treatment',
      ].filter(Boolean),
    ),
  };
}
/* § 3804(d): the judge's own finding. */
const treatment = row => {
  const t = factsOf(row).treatment;
  return t === 'yes'
    ? YES
    : t === 'no'
    ? {
        answer: 'no',
        why: 'You entered that the judge found no need for more treatment.',
        cite: '75 Pa.C.S. § 3804(d); Commonwealth v. Prince, 320 A.3d 698 (Pa. Super. 2024)',
      }
    : { answer: 'open' };
};
/* § 3807(a)(2): the three bars to ARD. Only “a charge brought under section 3802” counts for the first one, so a case from another state does not. */
const barredBy = offense => x => {
  const state = stateOf(x);
  if (x.what === 'refusal' || (state && state !== 'pa')) return 'no';
  if (!x.what || x.what === '3735') return 'open';
  const found = IS_ARD.test(x.what) ? x.accepted : x.convicted;
  if (!isDay(found) || !isDay(offense) || found > offense) return 'open';
  const t = withinTen(found, offense);
  if (t === 'no') return 'no';
  if (x.what === 'juvenile') return 'open'; // no “guilty” finding in the words of the statute
  if (x.what === 'h1') return t === 'edge' ? 'open' : 'yes'; // never the ungraded § 3802(a)(2) of the exception
  if (x.lowest === 'yes') return 'no';
  return t === 'edge' || !x.lowest || !state ? 'open' : 'yes';
};
export function ardBar(row) {
  const f = factsOf(row),
    past = any(row.history, barredBy(f.offenseDate)),
    hurt = f.hurt || 'open',
    child = { 13: 'yes', 14: 'no', none: 'no' }[f.passenger] || 'open',
    all = [past, hurt, child];
  if (all.includes('yes')) return YES;
  if (!all.includes('open'))
    return {
      answer: 'no',
      why: 'None of the three bars fits what you entered.',
      cite: '75 Pa.C.S. § 3807(a)(2)',
    };
  return {
    answer: 'open',
    needs: either(
      [
        past === 'open' && 'a guilty finding or an ARD acceptance on a § 3802 charge within 10 years bars it',
        hurt === 'open' && 'the accident killed or seriously injured someone else',
        child === 'open' && 'a passenger was under 14',
      ].filter(Boolean),
    ),
  };
}
/* § 3805(a.1). Through November 19, 2027 the exception wants every condition: no prior offense, and no DUI ARD completed in the prior ten years. From November 20, 2027 any one condition on a changed list is enough: no prior offense, on a line with the § 3804(a)(1) penalties, or no such ARD. Read literally, the last one alone frees a repeat offender too, so it is never used here to say that the exception fits.
   Act 36 does not say which event picks the text. The earlier one governs a license step before that day, and the later one an offense on or after it. In between an answer is given only where both agree. The statute does not say from which day the ten years for the ARD run either, so the offense and the license step have to agree too. */
export function interlockException(row) {
  const f = factsOf(row),
    h = row.history,
    D = f.offenseDate,
    R = isDay(f.restoration) ? f.restoration : '',
    prior = any(h, x => countsAsPrior(x, D, f.sentencingDate).answer),
    done = any(h, x => {
      if (/^(?:accepted|dui|refusal|juvenile)$/.test(x.what)) return 'no';
      if ((x.what !== 'completed' && x.what !== 'h1') || !isDay(x.completed)) return 'open';
      const t = [D, R].filter(isDay).map(d => (x.completed > d ? 'edge' : withinTen(x.completed, d)));
      if (t.length && t.every(a => a === 'no')) return 'no';
      return t.length === 2 && t.every(a => a === 'yes') && /^(?:pa)?$/.test(stateOf(x)) ? 'yes' : 'open';
    }),
    all = prior === 'yes' || done === 'yes' ? 'no' : prior === 'no' && done === 'no' ? 'yes' : 'open',
    later = prior === 'no' ? 'yes' : prior === 'yes' && done === 'yes' ? 'no' : 'open',
    anew = isDay(D) && D >= ANY_FROM,
    old = !anew && R && R < ANY_FROM,
    answer = anew ? later : old || all === later ? all : 'open';
  if (answer === 'yes') return YES;
  if (answer === 'no')
    return {
      answer: 'no',
      prior,
      why: old
        ? `You entered ${
            prior === 'yes' ? 'an earlier DUI conviction that counts' : 'a DUI ARD completed in the prior 10 years'
          }. Through November 19, 2027 every condition of the exception has to be met.`
        : 'You entered an earlier DUI conviction that counts and a DUI ARD completed in the prior 10 years, so no condition of the exception is met.',
      cite: '75 Pa.C.S. § 3805(a.1)',
    };
  return old ? { answer: 'open' } : { answer: 'open', needs: eitherText(prior, done, anew) };
}
const CLEAN = 'no earlier conviction counts as a prior offense',
  FREE = 'no DUI ARD was completed in the prior 10 years',
  LATER = 'the text in force from November 20, 2027 governs this case',
  ALONE =
    'the lack of a DUI ARD completed in the prior 10 years is enough there by itself. The words of § 3805(a.1)(3) from that day say so, and no decision reads them',
  SILENT = 'Act 36 of 2026 does not say whether that text reaches an offense from before that day';
/* What the exception still waits for, where the two texts part: the open facts, and which text governs. */
function eitherText(prior, done, anew) {
  const facts = [prior === 'open' && CLEAN, done === 'open' && FREE].filter(Boolean);
  if (anew) return prior === 'yes' ? every([...facts, ALONE]) : done === 'yes' ? CLEAN : `${CLEAN}, or ${ALONE}`;
  if (prior === 'yes') return `${every([...facts, LATER, ALONE])}. ${SILENT}`;
  if (done === 'yes') return `${every([...facts, LATER])}. There no prior offense is enough. ${SILENT}`;
  return done === 'no' ? CLEAN : `${every(facts)}, or ${LATER}. There no prior offense is enough. ${SILENT}`;
}
/* § 1611(a), (c), with § 1603: a DUI conviction, an ARD or a reported refusal, each time as a commercial driver, from separate incidents. The statute asks what the person was at the time of the violation. A license that the person has today answers nothing about that day, so the profile is not read here. */
/* The line itself says that a commercial vehicle was driven. The other lines of § 3802(f) also cover a school vehicle, so they do not say which one it was. */
export const saysCommercial = row => !!row.entry && row.entry.cite === '75 Pa.C.S. § 3802(f)(1)(i)';
export function commercial(row) {
  const { commercial: answer } = factsOf(row),
    /* A no against such a line settles nothing, so the rule waits as it does without an answer (notes.mjs, drivenNotes). */
    said = answer === 'no' && saysCommercial(row) ? '' : answer;
  return said === 'yes'
    ? YES
    : said === 'no'
    ? {
        answer: 'no',
        why: 'You answered that the person was not a commercial driver at the time.',
        cite: '75 Pa.C.S. § 1611(a)(1)',
      }
    : { answer: 'open' };
}
const HERE = 'the person was a commercial driver at the time of this offense too';
const BEFORE_M = '2006-01-01'; // § 1611(m) leaves out older offenses in a personal vehicle, and the entry does not say what was driven
export function commercialTwice(row) {
  const now = commercial(row).answer;
  if (now === 'no' || saidOf(row.history) !== 'some') return { answer: 'no' };
  const D = factsOf(row).offenseDate,
    read = mattersOf(row.history).map(x => {
      if (x.commercial === 'no') return { answer: 'no' };
      const missing = [];
      if (!x.what || x.what === '3735') missing.push('the earlier matter is one that § 1611(a) lists');
      if (x.what === 'juvenile') missing.push('a juvenile adjudication is a conviction under § 1603');
      if (!x.commercial) missing.push('the person was a commercial driver at the earlier incident too');
      if (!isDay(x.offense)) missing.push('the day of the earlier incident shows that it counts');
      else if (x.offense === D) missing.push('the two came from separate incidents');
      else if (x.offense < BEFORE_M) missing.push('an incident before 2006 counts, § 1611(c), (m)');
      return missing.length ? { answer: 'open', missing } : YES;
    });
  /* After an earlier incident that counts, this one brings the lifetime loss or nothing. One year is then no possible result, so the open answer takes the place of that rule too. */
  if (read.some(r => r.answer === 'yes')) return now === 'yes' ? YES : { answer: 'open', needs: HERE, instead: true };
  const l = now === 'yes' && read.find(r => r.answer === 'open');
  return l ? { answer: 'open', needs: l.missing.join(', and ') } : { answer: 'no' };
}
/* Two DUI counts of one case from separate incidents. Each conviction counts only if the person was a commercial driver at that incident. */
export function commercialBoth(row, other) {
  const said = [row, other].map(r => commercial(r).answer);
  return said.includes('no') ? { answer: 'no' } : said.includes('open') ? { answer: 'open' } : YES;
}
/* ARD: 'dui-ard-open' speaks when no bar fits, and then the prosecutor, the defendant and the judge still have to act. 'dui-ard-possible' takes the rules on what ARD brings away once it is barred.
   The interlock on a first offense: a prior offense brings the suspension that the device follows. A completed ARD alone does not, so there the suspension itself is still open. */
export const DUI_ANSWERS = {
  'dui-assessment': (s, row) => assessment(row),
  'dui-treatment': (s, row) => treatment(row),
  'dui-ard-bar': (s, row) => ardBar(row),
  'dui-ard-open': (s, row) => (ardBar(row).answer === 'no' ? { answer: 'yes', waits: true } : { answer: 'no' }),
  'dui-ard-possible': (s, row) =>
    ardBar(row).answer === 'yes'
      ? { answer: 'no', why: 'What you entered bars ARD.', cite: '75 Pa.C.S. § 3807(a)(2)' }
      : { answer: 'open' },
  'interlock-exception': (s, row) => interlockException(row),
  'interlock-lost': (s, row) => {
    const x = interlockException(row);
    return x.answer === 'no' ? { answer: 'yes', waits: x.prior !== 'yes' } : { answer: 'no' };
  },
  cdl: (s, row) => (s.inchoate ? { answer: 'open' } : commercial(row)),
  'cdl-twice': (s, row) => (s.inchoate ? { answer: 'no' } : commercialTwice(row)),
  'cdl-drives': Object.assign(() => ({ answer: 'open' }), { pair: commercialBoth }),
};
/* Which questions (questions.js) each of these answers reads. 'dui' stands for the earlier matters of the case. */
export const DUI_ASKS = {
  'dui-assessment': ['bac', 'bacAt', 'evaluation', 'dui'],
  'dui-treatment': ['treatment'],
  'dui-ard-bar': ['hurt', 'passenger', 'dui'],
  'interlock-exception': ['restoration', 'dui'],
  cdl: ['commercial'],
  'cdl-twice': ['commercial', 'dui'],
};

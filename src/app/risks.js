/* What can be due now, or already bars something, because of guns, a custody case, a protection order or a contempt case about one, in words for the screen, the reports and the client. The engine works out the rows and their dates (engine/risks.mjs). rules/duties.json and content/plain.json hold the sentences.
   Nothing here is a clearance. A fact that nobody knows is a question, and the state period of up to 60 days is never called permission to keep a gun. */
import plain from '../../content/plain.json';
import {
  ELSEWHERE,
  LOCAL,
  countiesOf,
  isCivil,
  isLater,
  orderNow,
  risksDue,
  risksOf,
  surrenderBy,
} from '../engine/risks.mjs';
import {
  dayOf,
  dayWords,
  daysBetween,
  hourWords,
  instant,
  isGap,
  isTime,
  isTwice,
  spanWords,
  timeWords,
  weekdayWords,
} from '../engine/calendar.mjs';
import { isClosed } from '../engine/holidays.mjs';
import { rules } from './data.js';
import { cap, namesOf, nb } from './model.js';

const or = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1]);
/* A line of dates on the screen. In a narrow column with large type a line may end before the year, so the year is never cut in two. */
export const dated = s => nb(s).replace(/(\d,)\u00a0(?=\d{4}\b)/g, '$1 ');
/* “Berks County”. */
export const countyWords = c => (c === ELSEWHERE ? 'another state' : c + ' County');
/* “10:00 a.m. on Thursday, March 4, 2027”, or “the end of Monday, March 8, 2027” for a day without an hour. */
export const byWords = t => (isTime(t) ? timeWords(t) : 'the end of ' + weekdayWords(t));
/* When the hours of a task began: at its event, at the plea or verdict behind it, or with its order. */
const beganAt = r => (r.order ? (surrenderBy(r.order) || {}).at : (r.event || r.runs || {}).at) || '';
/* What stands right behind the end of a time that runs by the hour, where the hour it runs from is missing or never was. Nothing stands there for a time that is counted in days, or for an hour that came twice. client: in the client’s words. */
export function openHour(r, client) {
  const began = beganAt(r);
  if (!isTime(r.due) || isTwice(began)) return '';
  if (isGap(began)) return client ? ' (the hour has to be checked)' : ' (hour to be checked)';
  return r.until ? (client ? ' (the hour is not on this page)' : ' (hour not entered)') : '';
}
/* The end of a time, and of one that has passed the last moment at which it can have ended. */
export const endOf = (r, client) => byWords(r.due) + openHour(r, client),
  lastOf = (r, client) => (r.until ? byWords(r.until) + ' at the latest' : byWords(r.due)) + openHour(r, client);
const day = t => dayWords(dayOf(t)),
  exactly = t => (isTime(t) ? `${hourWords(t)} on ${day(t)}` : day(t)),
  leftWords = (due, now) => {
    if (isTime(due)) return spanWords(instant(due) - instant(now)) + ' left.';
    const n = daysBetween(dayOf(now), due);
    return n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} left.` : 'Today is the last day.';
  };
/* 18 Pa.C.S. § 6105(c) also bars people because of who they are or what happened to them. No charge brings these, so the app cannot find them. */
export const OWN_BANS = {
  lead: 'Guns can be barred for reasons that have nothing to do with this charge. These bans come from the person’s own past or status, so they stay even if this charge is dismissed, and the app cannot find them. Ask in private about each one:',
  list: [
    ['Being a fugitive from justice, other than for a summary traffic offense', '18 Pa.C.S. § 6105(c)(1)'],
    [
      'An involuntary commitment for inpatient mental health treatment, or a court finding of incompetence',
      '18 Pa.C.S. § 6105(c)(4)',
    ],
    ['Being in the United States without lawful status', '18 Pa.C.S. § 6105(c)(5)'],
    [
      'A juvenile adjudication for certain serious offenses. Some of these bans end with time',
      '18 Pa.C.S. § 6105(c)(7), (8)',
    ],
    [
      'An earlier conviction. Federal law counts almost any offense with a maximum of more than one year, or more than two for a state misdemeanor, whatever the sentence was. Pennsylvania has a list of its own',
      '18 U.S.C. § 922(g)(1); 18 Pa.C.S. § 6105(b), (c)',
    ],
  ],
  end: 'If one of them applies, or may apply, treat guns as barred until it has been checked.',
};
/* The same in one paragraph, for the notice about a plea. */
export const OTHER_BANS =
  'Some bans come from the person’s own past or status and stay even if this charge is dismissed: being a fugitive from justice, an involuntary mental health commitment, some juvenile adjudications, and being in the country without lawful status. 18 Pa.C.S. § 6105(c)(1), (4), (5), (7), (8). An earlier conviction can bar guns too. Ask about each in private.';
/* What is not settled. Each is a question for the attorney, or a fact to ask for. A ban is treated as real until then. */
const OPEN = {
  business:
    '18 U.S.C. § 921(a)(20)(A) leaves out offenses on antitrust, unfair trade practices, restraints of trade and similar business rules. Courts ask whether an effect on competition or consumers is an element, and some also ask for the main purpose of the statute. No decision on this offense was found. Only the lawyer decides this, in writing and with the test that was used. Until then treat the ban as real.',
  grade:
    'The grade or the maximum of this offense is not settled here. The federal line is more than one year, or more than two for a state misdemeanor. Enter the grade.',
  ungraded:
    'This drug offense has a maximum of two years and no stated grade. Whether the two-year limit for a state misdemeanor in 18 U.S.C. § 921(a)(20)(B) reaches it is open.',
  relation:
    'Who the victim was decides this: a current or former spouse, the other parent of the person’s child, the person’s child or ward, or someone with whom the person lived as a spouse, parent or guardian. A sibling, another relative or a housemate alone does not count. For the federal ban a serious dating partner, now or recently, can count too. The charge does not have to say so.',
  domestic:
    'Whether this offense has physical force as an element is open. Courts may look at the charging paper and the plea record. Advise as if it counts.',
  bail: 'Read the bail bond for a term on guns. It can be stricter than any statute.',
  moral:
    'The rule names crimes of moral corruptness and gives no list. Whether this offense is one is open. Advise as if it is.',
  violence:
    'The rule names crimes of physical violence, child abuse and child neglect and gives no list. Whether this offense is one is open. Advise as if it is.',
  start:
    'Some decisions speak of a conviction together with the sentence (Commonwealth v. Getkin, 251 A.3d 425 n.7). The plea or verdict is the earlier day, so it leads here.',
};
/* The ties to the victim that start the 24 hours, and why a wider answer does not. score: the answer that raises the score, 23 Pa.C.S. § 6102. family: an answer of an earlier version. */
const IF_TIED = 'If it was a spouse or a live-in partner, now or before, a co-parent, or the person’s child or ward',
  TIE = {
    spouse: 'a spouse or former spouse',
    coparent: 'the other parent of the person’s child',
    child: 'the person’s child or ward',
    home: 'someone with whom the person lived as a spouse, parent or guardian',
  },
  WIDER = {
    score:
      'The score counts the victim as a family or household member. That is a wider group: another relative or a former intimate partner is in it too. So it does not settle this. Enter the exact tie.',
    family:
      'An earlier answer says that the victim was family or lived with the person. That took in more than the ties that count. Enter the exact tie.',
  };
/* What is open is a fact about the charge or the record, and not a point of law. only: the fact that decides the grade (model.js, hitsOf). */
const FACTS = ['only', 'fact', 'second', 'repeat'],
  factual = r => (r.why || []).length > 0 && r.why.every(w => w.what === 'grade' || FACTS.includes(w.what)),
  needsOf = id => (rules.find(r => r.id === id) || {}).needs || '',
  open = l =>
    l.map(w => {
      if (typeof w === 'string') return OPEN[w] || w;
      if (!FACTS.includes(w.what)) return OPEN[w.what] || w.what;
      const needs = w.only || needsOf(w.rule);
      return needs
        ? `This applies only if ${needs}. Ask, and look at the record.`
        : 'Whether the listed ban reaches this charge is not settled. Advise as if it does.';
    });

/* ---- guns ---- */
const PAPER = { information: 'An information is pending.', indictment: 'An indictment is pending.' },
  hearingWords = r => (r.hearing ? ` The plea hearing is on ${weekdayWords(dayOf(r.hearing))}.` : ''),
  /* mid: the sentence goes on after it. */
  since = (r, mid) =>
    r.event && r.event.at
      ? `the plea or verdict of ${day(r.event.at)}`
      : 'the plea or verdict, whose day is not entered' + (mid ? ',' : '');
const GUNS = {
  'gun-pending': r =>
    ({
      ask: 'Nobody has entered which paper is on file. Look at the docket today. A complaint alone does not start this ban. An information or an indictment does.',
      ahead:
        'Only a complaint is on file. A complaint alone does not start this ban. It starts on the day an information or an indictment is filed.',
      force: `${PAPER[r.paper]} The person may not ship, transport or receive a gun or ammunition until the case ends.`,
      counsel: `${
        PAPER[r.paper]
      } Whether this ban reaches the charge is open. Treat it as in force until the lawyer decides.`,
    }[r.status]),
  'gun-plea': r =>
    r.event
      ? r.status === 'force'
        ? `In force since ${since(r)}. The person may not have a gun or ammunition, whatever the sentence.`
        : `Whether ${since(r, true)} bars guns is open. Treat the ban as in force until the lawyer decides.`
      : (r.status === 'plea'
          ? 'Plan this before the plea. The ban on having guns starts with the plea or verdict, and federal law gives no time after it.'
          : 'Whether a plea bars guns is open here. Decide it before the plea, and treat the risk as real.') +
        hearingWords(r),
  'gun-domestic': r =>
    ({
      plea:
        'Plan this before the plea. Within 24 hours of a conviction every gun goes to the police or a licensed dealer, and any license to the sheriff.' +
        hearingWords(r),
      ask: r.event
        ? `Ask today exactly who the victim was. ${IF_TIED}, the 24 hours after ${since(r, true)} ${
            r.due ? 'end at ' + endOf(r) : 'may be running now'
          }.`
        : `Ask exactly who the victim was before the plea. ${IF_TIED}, every gun must be turned in within 24 hours of a conviction.` +
          hearingWords(r),
      open: 'The day of the plea or verdict is not entered. The 24 hours may be running now. Act today.',
    }[r.status]),
  'gun-transfer': r =>
    ({
      due:
        r.due &&
        `The last day to sell or transfer is ${weekdayWords(r.due)}. This is not permission to keep or use a gun.`,
      overdue:
        r.due &&
        `The last day to sell or transfer was ${weekdayWords(
          r.due,
        )}. Call counsel today. It was not permission to keep or use a gun.`,
      open: 'The day of the plea or verdict is not entered. The time to sell or transfer is running. This is not permission to keep or use a gun.',
    }[r.status]),
  /* stage: what is behind it. The charge by itself, a plea or verdict, a plea still ahead, or only the sheriff's notice. */
  'gun-license': r => {
    const done = r.stage === 'convicted',
      none = ' No notice from the sheriff is entered.';
    return {
      ask:
        'Ask whether there is a license to carry. ' +
        (done
          ? 'The plea or verdict can end it.'
          : r.stage === 'plea'
          ? 'A plea to this charge, or a guilty verdict, can end it.'
          : 'This charge can end it now, before any plea.'),
      plea:
        'Plan this before the plea. A conviction here ' +
        (r.why.length ? 'can bar a license to carry.' : 'bars a license to carry, and the sheriff must revoke it.') +
        hearingWords(r),
      open: `${
        done ? 'The plea or verdict' : 'This charge alone'
      } bars a license to carry, and the sheriff must revoke it.${none} Ask today whether one has come.`,
      counsel: `Whether ${
        done ? 'the plea or verdict' : 'this charge'
      } bars a license to carry is open. Counsel decides today.${none}`,
    }[r.status];
  },
};
const LICENSE_FROM = {
  notice: 'the fifth day after the sheriff’s notice',
  order: '24 hours under the protection order',
};
const licenseFrom = r =>
  LICENSE_FROM[r.from] ||
  `24 hours after the plea or verdict on ${namesOf(r.after)}${
    r.relation ? ', if the victim had one of the ties that count' : ''
  }`;

/* ---- protection orders ---- */
const KIND = { emergency: 'Emergency order', temporary: 'Temporary order', final: 'Final order' };
/* “Final order of Berks County”. */
export const orderWords = o => (KIND[o.kind] || 'Protection order') + (o.county ? ' of ' + countyWords(o.county) : '');
const PART = {
    hearing: 'a hearing with notice and a chance to take part',
    partner:
      'an intimate partner, who is a spouse or former spouse, a parent of the person’s child, or someone who lives or lived with the person',
    restrains: 'a term against harassing, stalking or threatening that partner or a child',
    threat: 'a finding of a credible threat, or a term that bars physical force',
  },
  LACKS = {
    hearing: 'it did not follow a hearing with notice and a chance to take part',
    partner:
      'the protected person is not an intimate partner (a spouse or former spouse, a parent of the person’s child, or someone who lives or lived with the person)',
    restrains: 'it has no term against harassing, stalking or threatening that partner or a child',
    threat: 'it neither finds a credible threat nor bars physical force',
  };
function forceWords(r, now) {
  const o = r.order;
  if (!o)
    return 'Ask for the order and the proof of service today. When was the person served, what does it say on guns and contact, and has it ended?';
  if (r.status === 'over') return `${orderWords(o)}. It ended on ${day(o.until)}.`;
  if (r.brief)
    return `${orderWords(o)}. ${
      !r.brief.last
        ? 'Such an order ends at the close of the next business day, and the day it was entered is not known here. Ask today whether another order followed it. Until that is clear the person has to obey this one.'
        : r.brief.past
        ? `It was to end at the close of ${weekdayWords(
            r.brief.last,
          )}, the next business day. Ask today whether a temporary order took its place. Until that is clear the person has to obey this one.`
        : `It ends at the close of ${weekdayWords(r.brief.last)}, the next business day, if the court is open then.`
    }`;
  return r.carried
    ? `${orderWords(o)}. Its last day was ${day(o.until)}, and an open contempt case carries it on.`
    : o.until
    ? `${orderWords(o)}. In force until the end of ${day(o.until)}${
        dayOf(now) === dayOf(o.until) ? ', which is today' : ''
      }.`
    : `${orderWords(o)}. Its last day is not entered, so it counts as in force. Read the order.`;
}
function forcePoints(r) {
  const o = r.order;
  if (!o)
    return ['A protection order, a contempt case and the charges here are three separate things. Ask about each.'];
  if (r.status === 'over')
    return [
      'Confirm on the docket that the order was not extended, that no contempt petition was filed before its last day, and that no newer order was entered. 23 Pa.C.S. § 6108(e).',
    ];
  const f = r.federal,
    s = r.state;
  return [
    r.carried &&
      'A contempt case that was filed before the last day and is not yet decided carries the order on. 23 Pa.C.S. § 6108(e)(1)(ii).',
    o.kind === 'emergency' &&
      'An emergency order has no term on guns, and it ends at the close of the next business day on which the court is open. The court then looks at it. 23 Pa.C.S. § 6110. A temporary order that follows can have such a term, and then 24 hours run.',
    !o.served && 'The day and hour of service are not entered. Get the proof of service.',
    f.answer === 'yes'
      ? 'Federal law: the order meets every part of 18 U.S.C. § 922(g)(8), so the person may not have a gun or ammunition while it lasts.'
      : f.answer === 'no'
      ? `Federal law: the order is outside 18 U.S.C. § 922(g)(8), because ${f.no
          .map(k => LACKS[k])
          .join(', and ')}. That takes away this one ban and no other.`
      : `Federal law: 18 U.S.C. § 922(g)(8) bars guns while the order lasts if every part is met. Not known yet: ${f.ask
          .map(k => PART[k])
          .join('; ')}.`,
    s.answer === 'yes'
      ? s.by === 'final' && !s.terms
        ? 'State law: 18 Pa.C.S. § 6105(c)(6) bars guns while a final order is active. Read what the order says on guns. Only an agreed order without such a term leaves a question.'
        : 'State law: 18 Pa.C.S. § 6105(c)(6) bars guns while the order lasts.'
      : s.answer === 'open'
      ? 'State law: this is a final order without a term on guns. Whether 18 Pa.C.S. § 6105(c)(6) bars guns even so is not settled. Treat the ban as in force.'
      : s.answer === 'ask'
      ? s.by === 'federal' && (o.kind === 'emergency' || o.county === ELSEWHERE)
        ? `State law: 18 Pa.C.S. § 6105(c)(6) reaches ${
            o.county === ELSEWHERE ? 'an order of another state' : 'an emergency order'
          } only if it meets 18 U.S.C. § 922(g)(8).`
        : 'State law: 18 Pa.C.S. § 6105(c)(6) can bar guns while the order lasts. Read what the order says on guns.'
      : 'State law: on the facts entered, 18 Pa.C.S. § 6105(c)(6) does not reach this order. Its own terms still hold.',
    f.answer !== 'no' &&
      'A constitutional challenge to a ban is relief to argue for. It does not lift the ban by itself.',
  ];
}
const surrenderWords = r => {
    const from = {
      entry: `the entry of the ${r.order.kind === 'final' ? 'final ' : ''}order`,
      service: 'service of the order',
    }[r.from];
    return {
      due: r.due && `Due by ${endOf(r)}, 24 hours after ${from}.`,
      open:
        r.order.surrender !== 'yes'
          ? `Nobody has entered whether the order says to turn in guns and licenses. Read the order today. ${
              r.due ? `If it does, the time ends at ${endOf(r)}.` : 'If it does, the 24 hours may be running now.'
            }`
          : 'The day and hour of service are not entered, so the 24 hours may be over. Ask for the order and the proof of service today.',
    }[r.status];
  },
  surrenderPoints = r => [
    r.order.county === ELSEWHERE &&
      'The order comes from another state, so its own terms say when and where the guns go. They can be stricter than the 24 hours shown here. Read them today.',
    r.order.kind === 'emergency' &&
      'Under 23 Pa.C.S. § 6110 an emergency order has no term on guns. Find out today what kind of order this is. Until then the 24 hours lead.',
    r.order.kind === 'temporary' &&
      'Under a temporary order, a gun that cannot reasonably be reached goes on a sworn list that says where it is. The list is due in the same time, and the person may not have the gun meanwhile. 23 Pa.C.S. § 6108(a)(7)(i)(B).',
    r.order.kind === 'final' &&
      r.order.entered &&
      r.order.served &&
      'The statute counts a final order from its entry, and the court’s form counts from service. The earlier one leads here.',
    r.hourUnknown && !r.given && 'The hour is not entered, so the 24 hours run from the start of that day.',
    r.order.kind !== 'final' &&
      'The route through a licensed dealer is written for a final order. Do not use it under another order unless the order allows it. 23 Pa.C.S. § 6108.2.',
  ];

/* ---- contempt of an order ---- */
const HOW = { private: 'a private complaint', police: 'a charge by the police', civil: 'a civil petition' };
/* Until the route is known, the day that only a criminal case has is kept and said with that condition. */
const NO_DAY = 'A civil petition has no such day. Ask today how the case was started.';
const issuedBy = c =>
  c === ELSEWHERE
    ? 'the court that issued the order, in another state and with rules of its own'
    : `the court that issued the order${c ? ', in ' + countyWords(c) : ''}`;
function caseWords(r, now) {
  const k = r.contempt;
  if (!k)
    return `A contempt charge is on the list (${namesOf(
      r.counts,
    )}). Ask today for the order, the paper that started the case and the hearing date.`;
  const filed = `Filed${k.filed ? ' on ' + day(k.filed) : ''}${k.how ? ' as ' + HOW[k.how] : ''}.`.replace(
      /^Filed\.$/,
      '',
    ),
    { sure, latest } = r.by;
  if (k.result)
    return k.result === 'guilty'
      ? 'The person was found in contempt. Ask whether the court extended the order.'
      : 'This contempt case has ended without a finding.';
  if (r.refused)
    return `${filed} The District Attorney disapproved it, so a hearing follows only if a court says so. The person who filed it may petition the Court of Common Pleas.`.trim();
  if (k.heard)
    return dayOf(k.heard) >= dayOf(now)
      ? `${filed} The hearing is on ${weekdayWords(dayOf(k.heard))}.`.trim()
      : `${filed} The hearing was on ${day(k.heard)}, and its result is not entered. Ask today.`.trim();
  if (isCivil(k))
    return `${filed} It belongs to ${issuedBy(
      k.order,
    )}. No statute sets a day for the hearing. Ask that court today for its procedure and the hearing date.`;
  return (
    {
      due:
        r.due &&
        (sure
          ? `${filed} The hearing is to be scheduled by ${weekdayWords(r.due)}, the tenth day after filing.`
          : `${filed} If this is criminal contempt, the hearing is to be scheduled by ${weekdayWords(
              r.due,
            )}, the tenth day after filing. ${NO_DAY}`),
      counsel: `${filed} The ten days ${sure ? '' : 'of a criminal contempt case '}ended ${
        r.due ? 'on ' + day(r.due) : 'no later than ' + day(latest)
      }, and no hearing is entered. ${sure ? '' : NO_DAY + ' '}Counsel decides today what to ask for.`,
      open: `${filed} The day of filing is not entered. ${
        sure ? 'A' : 'In criminal contempt a'
      } hearing is to be scheduled within ten days of it${
        latest ? `, so no later than ${weekdayWords(latest)}, ten days after the approval` : ''
      }. ${sure ? '' : NO_DAY + ' '}Ask for the docket today.`,
    }[r.status] || ''
  ).trim();
}
const OUTSIDE = {
  police: 'The Northampton order on contempt cases does not cover a charge by the police.',
  economic:
    'The Northampton order on contempt cases covers a private complaint only for a noneconomic violation. A civil petition can be about any violation.',
  kind: 'The Northampton order on contempt cases covers temporary and final orders, not an emergency order.',
  filed: 'The Northampton order on contempt cases covers filings from December 14, 2026.',
};
function casePoints(r) {
  const k = r.contempt,
    civil = k && isCivil(k);
  if (!k) return ['Enter the contempt case under About the defendant. It stays there whatever happens to the charge.'];
  if (k.result)
    return [
      k.result === 'guilty' &&
        (civil
          ? 'Read what the court ordered, what will end the jail and on what day it ends at the latest. Under 23 Pa.C.S. § 6114.1(c) it ends when the person complies or shows the intent to comply, and never lasts more than six months.'
          : 'The court must extend the order if the plaintiff asks. 23 Pa.C.S. § 6114(b)(4). Enter the new last day of the order.'),
    ];
  const places = [...new Set(countiesOf(k).filter(c => c && c !== ELSEWHERE))],
    here = places.includes(LOCAL.county),
    gaps = [
      !k.order && 'the county that entered the order',
      !civil && !k.violation && 'the county of the violation',
    ].filter(Boolean);
  return [
    (!k.how || gaps.length > 0) &&
      'Confirm the issuing court and type of proceeding before filing or relying on a hearing date.',
    civil &&
      'This is a civil petition under 23 Pa.C.S. § 6114.1. The court can order jail until the person complies or shows the intent to comply, never for more than six months. The fine of $300 to $1,000 belongs to indirect criminal contempt.',
    civil &&
      'A separate criminal complaint about the same event is a case of its own, with its own dates from its filing. Ask whether there is one, and enter it as another contempt case.',
    !k.how &&
      'Find out who filed it. A private complaint, a charge by the police and a civil petition follow different steps.',
    k.approval === 'approved' &&
      k.how === 'private' &&
      'The District Attorney’s approval starts no new ten days. 23 Pa.C.S. § 6113(f) counts from the filing.',
    gaps.length &&
      `Not entered: ${gaps.join(
        ' and ',
      )}. The app does not assume a county. Ask, because a local rule can decide where the case starts.${
        r.home === LOCAL.county
          ? ' The criminal case is in Northampton County, which has such a rule. That alone does not answer it.'
          : ''
      }`,
    !here && places.length
      ? `No local rule is in the app for ${or(places.map(countyWords))}. Check ${
          places.length > 1 ? 'each county’s' : 'the county’s'
        } own rules on where to file.`
      : '',
    ['', 'private'].includes(k.how) &&
      places.includes('Philadelphia') &&
      'In Philadelphia a private complaint can be filed only with the family division of the Court of Common Pleas or with the District Attorney. 23 Pa.C.S. § 6113.1(a).',
    here && r.local.answer === 'no' && OUTSIDE[r.local.why],
    here &&
      r.local.answer === 'ask' &&
      `Whether the Northampton order on contempt cases applies depends on ${or(
        r.local.ask.map(
          x =>
            ({
              county: 'the county',
              how: 'who filed the case',
              kind: 'the kind of order',
              filed: 'the day of filing',
              economic: 'whether only support or other money terms were broken',
            }[x]),
        ),
      )}. Ask.`,
    /* The row of the order says the same. Where a fact is missing that decides whether there is one, it stands here. */
    here && r.local.answer === 'ask' && r.local.early && !r.local.waits && `The order is ${inUse(r)} ${CONFIRM_DAY}`,
    r.status === 'due' &&
      isClosed(r.due) &&
      'The tenth day falls on a weekend or a holiday. 1 Pa.C.S. § 1908 leaves such a day out, so the court may count to the next business day. Plan for the calendar day.',
    !r.refused &&
      !civil &&
      'Whether the ten days are the time to schedule the hearing or to hold it is not settled. Ask the court early.',
  ];
}
/* The order of Northampton County says that it is in use since its own date. A statewide rule counts to a later day (engine/risks.mjs, LOCAL), so both stand together. Without a day of filing the first of the two matters as well. */
const inUse = r =>
    `in use now by its own words${dayOf(r.contempt.filed) ? '' : ', for filings from December 14, 2026'}.`,
  CONFIRM_DAY = 'A statewide rule points to January 25, 2027, so confirm the date with the court.';
const approvalWords = r =>
    r.contempt.approval === 'disapproved'
      ? `The District Attorney disapproved it${
          r.contempt.decided ? ' on ' + day(r.contempt.decided) : ''
        }. The person who filed it may petition the Court of Common Pleas, so the case is not over.`
      : r.tenth
      ? 'Ten days have passed since filing, and no approval is entered. Counsel decides today what to do about it.'
      : 'Nobody has entered whether the District Attorney approved the complaint. Look at the docket today.',
  /* While its first day is open, the row says so itself: the lists and the short report print no more of it than this. */
  localWords = r =>
    r.local.early
      ? [cap(inUse(r)), r.local.waits && 'The day of filing is not entered.', stepsThere(r), CONFIRM_DAY]
          .filter(Boolean)
          .join(' ')
      : stepsThere(r),
  stepsThere = r => {
    const k = r.contempt;
    return r.local.branch === 'civil'
      ? 'A civil petition about an order from there starts at the PFA Office and goes to the Motions Judge, who issues a rule to show cause and schedules a hearing within ten days. There is no review by the District Attorney. The sheriff serves it.'
      : k.approval === 'approved'
      ? `Approved${
          k.decided ? ' on ' + day(k.decided) : ''
        }. The Motions Judge schedules the hearing and may approve a warrant. The sheriff serves the papers.`
      : k.approval === 'disapproved'
      ? 'Disapproved. The person who filed it may petition the Court of Common Pleas under Rule 506(B)(2), or file a civil petition about an ongoing or a future violation.'
      : 'A private complaint starts at the PFA Office, which sends it to the District Attorney. No answer is entered.';
  },
  localPoints = r => [
    'Confirm the current filing instructions and effective authority with the court before relying on this local order. No paper may be refused because of a local rule, Pa.R.J.A. 103(d)(8).',
    r.local.early &&
      'The local order is in use now. It is dated December 14, 2026 and says that it takes effect at once. Pa.R.J.A. 103(d)(5)(iii) counts 30 days from publication, to January 25, 2027. Whether it already governs a filing before that day is open. Confirm the date with the court.',
    r.local.branch !== 'civil' &&
      'The local order does not say that a complaint filed somewhere else is void. 23 Pa.C.S. § 6113.1(a) also names the court, the District Attorney and a magisterial district judge where the violation happened.',
  ];

/* ---- the custody form ---- */
const STEP = {
  'custody-first-serve': ['Serve', 'served'],
  'custody-first-file': ['File', 'filed'],
  'custody-serve': ['Serve', 'served'],
  'custody-file': ['File', 'filed'],
};
const reasonOf = r =>
  r.from === 'service'
    ? '30 days after service of the custody papers'
    : r.from === 'contact'
    ? r.rule === 'custody-first-serve'
      ? 'the day before the first in-person contact'
      : 'the day of the first in-person contact'
    : r.from === 'proceeding'
    ? r.rule === 'custody-serve'
      ? 'one day before the proceeding'
      : 'five days before the proceeding'
    : r.rule === 'custody-serve'
    ? 'the fifth day after the change'
    : 'the 14th day after the change';
function custodyWords(r) {
  const [verb, done] = STEP[r.rule];
  return {
    due: r.due && `${verb} it by ${byWords(r.due)}, ${reasonOf(r)}.`,
    overdue:
      r.due &&
      (r.early
        ? `The proceeding is so near that the last day, ${weekdayWords(
            r.due,
          )}, came before the change. Act today: the form still has to be ${done}, now.`
        : `This was due by ${byWords(r.due)}, ${reasonOf(r)}. Act today: the form still has to be ${done}, now.`),
    open: 'No date can be worked out yet. Ask today when the charge was filed, whether the first in-person contact with the court has happened, and whether a conference or hearing is set.',
    counsel: r.sent
      ? 'The first form is in, and the first in-person contact is still to come. Send a corrected form at once.'
      : 'This charge is not on the custody form’s list of crimes. Counsel decides today whether the form asks about it in another way.',
  }[r.status];
}
function custodyPoints(r) {
  const { dates: d, custody: c } = r,
    serve = /serve$/.test(r.rule);
  return [
    ...open(r.why || []),
    r.unlisted &&
      'The form also asks about abuse, agency involvement and other matters, and about everyone in the household. Never tell the person that this charge does not matter for custody.',
    d.stage === 'either' &&
      `Nobody has entered whether the first in-person contact with the custody court has happened. Ask today. Before it, the first form is due instead${
        d.either ? `, by ${byWords(d.either.due)} at the latest` : ''
      }.`,
    d.stage === 'first' &&
      !c.contact &&
      'The day of the first in-person contact is not entered. Ask today, because it can bring the date forward.',
    d.stage === 'first' &&
      !c.served &&
      !r.sent &&
      'The day on which the person was served with the custody papers is not entered. The 30 days count from it. The party who starts the case serves and files the form with the first paper.',
    d.assumed &&
      'The day of the change is not entered. The count starts with the arrest. Enter the day the charge was filed, or the day of another change, if that is right.',
    r.early &&
      'The rule does not say what follows when the last day came before the change itself. File and serve the form today, and write down why it could not be sooner.',
    r.back &&
      r.moved &&
      `Counting back gives ${weekdayWords(
        r.exact,
      )}. Pa.R.J.A. 107 does not say what follows when a date is counted back to a weekend or holiday, so the business day before is used. Check the court’s calendar.`,
    r.closed &&
      'This day falls on a weekend or a holiday. Pa.R.J.A. 107(b) moves a last day on, and the calendar day is the safe one.',
    d.stage !== 'first' &&
      !r.unlisted &&
      (c.set === 'yes' && !c.proceeding
        ? 'A conference or hearing is set, and its day is not entered. The dates can be sooner.'
        : !c.set &&
          !c.proceeding &&
          'Ask today whether a conference or hearing is set. It can bring both dates forward.'),
    serve && !r.sent && !r.unlisted && 'Filing the form with the court is a separate step, with a date of its own.',
  ];
}

/* ---- a person in care, and the door of a child-care center ---- */
const CARE = {
  'care-abuse': r =>
    r.status === 'ask'
      ? 'Ask today whether the case is about a person in the care of a facility where this person works. If so, a report can be due at once, and the facility must act.'
      : 'Counsel decides today whether a report is due at once, who makes it, and what the person may say. Expect supervision or suspension, and after charges no access to the people in care.',
  'childcare-entry': r =>
    r.answered === 'no'
      ? 'The person does not go into a child-care center or home.'
      : r.answered === 'yes'
      ? 'The person goes into a child-care center or home. The operator may have to keep the person out. Plan who brings and picks up a child.'
      : 'Ask today whether the person goes into a child-care center or home, for work or even to pick up a child. While the case is open the operator may have to keep the person out.',
};
/* Whether the person goes into a child-care center is asked in the sheet of its row and kept with the private answers. The engine asks until somebody has been advised. A yes is a step for today. After a no nothing is left to do, and nobody was advised. */
const withAnswer = (r, person) => {
  const says = (person || {}).entry;
  return r.rule === 'childcare-entry' && r.status === 'ask' && typeof says === 'boolean'
    ? { ...r, status: says ? 'open' : 'given', answered: says ? 'yes' : 'no' }
    : r;
};
const carePoints = r => [
  'The tie to a patient does not show that the facility is covered, that the event has to be reported, or whose duty it is. Confirm each.',
  'A report can be a statement of the person. Weigh the privilege against self-incrimination before anything is reported or said.',
  r.status === 'ask' &&
    'Answer “Did it involve neglect or abuse of a patient in the delivery of health care?” on the charge. A no takes this row away.',
];

/* ---- one row ---- */
const DONE = {
  'childcare-entry': 'Advised',
  'gun-domestic': 'Turned in',
  'gun-transfer': 'Transferred',
  'gun-license': 'Turned in',
  'order-surrender': 'Turned in',
  'custody-first-serve': 'Served',
  'custody-first-file': 'Filed',
  'custody-serve': 'Served',
  'custody-file': 'Filed',
};
/* A step that has a day on which it is done, and the words for it. */
export const doneWords = rule => DONE[rule] || '';
/* The steps that are the person's own. The day of a hearing is the court's. */
const OWN = new Set(Object.keys(DONE));
/* Whether the offense counts as domestic violence turns on an element that is open. */
const unsettled = r => (r.why || []).some(w => w.what === 'domestic');
const HOURS = r => `between ${byWords(r.due)} and ${byWords(r.until)}`,
  /* Why the day that was entered for a step does not count. */
  oddly = r =>
    r.odd && !r.given
      ? `Not confirmed: ${
          r.odd === 'gap'
            ? `there was no ${exactly(r.said)}, because the clocks went forward`
            : `the day entered for this step, ${exactly(r.said)}, is still to come`
        }. `
      : '';
/* The guns are turned in, but the day that starts the 24 hours is not entered, so nobody can say whether that was in time. */
const undated = r => r.rule === 'gun-domestic' && r.status === 'given' && !r.due;
function whenOf(r, now) {
  const own = CARE[r.rule]
    ? CARE[r.rule](r)
    : GUNS[r.rule]
    ? GUNS[r.rule](r)
    : r.rule === 'order-force'
    ? forceWords(r, now)
    : r.rule === 'order-surrender'
    ? surrenderWords(r)
    : r.rule === 'contempt-case'
    ? caseWords(r, now)
    : r.rule === 'contempt-approval'
    ? approvalWords(r)
    : r.rule === 'contempt-local'
    ? localWords(r)
    : custodyWords(r);
  if (r.status === 'check')
    return r.until
      ? `${DONE[r.rule]} ${isTime(r.given) ? 'at' : 'on'} ${exactly(
          r.given,
        )}. Whether that was in time turns on an hour that is not entered. The time ends ${HOURS(r)}.`
      : `${DONE[r.rule]} on the last day. The time ended at ${byWords(r.due)}. Enter the hour.`;
  if (r.given && OWN.has(r.rule))
    return `${DONE[r.rule]} ${isTime(r.given) ? 'at' : 'on'} ${exactly(r.given)}${
      r.status === 'late' ? `, after the time had ended at ${lastOf(r)}` : r.due ? ', in time' : ''
    }.${
      undated(r)
        ? ' The day of the plea or verdict is not entered, so the app cannot say whether this was within 24 hours.'
        : ''
    }`;
  if (r.status === 'maybe')
    return `The 24 hours may have ended. The hour they run from is not entered, so they end ${HOURS(r)}. ${
      r.rule === 'gun-license' ? 'Turn it in today.' : 'Call counsel and turn the guns in today, by a lawful route.'
    }`;
  if (r.rule === 'gun-license' && r.due)
    return r.status === 'overdue'
      ? `This was due by ${lastOf(r)}, ${licenseFrom(r)}. Turn it in today.`
      : `Due by ${endOf(r)}, ${licenseFrom(r)}.`;
  if (r.status === 'overdue' && (r.rule === 'order-surrender' || r.rule === 'gun-domestic'))
    return `The 24 hours ended at ${lastOf(r)}. Call counsel and turn the guns in today, by a lawful route.`;
  if (r.status === 'due' && r.rule === 'gun-domestic')
    return `Due by ${endOf(r)}, 24 hours after the plea or verdict. ${
      unsettled(r)
        ? 'Treat the ban on having a gun as in force.'
        : r.dating
        ? 'The federal ban on having a gun has already begun.'
        : 'The ban on having a gun has already begun.'
    }`;
  return own || '';
}
function pointsOf(r, check) {
  const l =
    r.rule === 'order-force'
      ? forcePoints(r)
      : r.rule === 'order-surrender'
      ? surrenderPoints(r)
      : r.rule === 'contempt-case'
      ? casePoints(r)
      : r.rule === 'contempt-approval'
      ? [
          r.contempt.how === 'private' &&
            'Find out who is prosecuting the case. Only the Commonwealth may. If a private person or a private lawyer is doing it, raise that at once.',
        ]
      : r.rule === 'contempt-local'
      ? localPoints(r)
      : r.area === 'custody'
      ? custodyPoints(r)
      : r.rule === 'care-abuse'
      ? carePoints(r)
      : [
          ...open(r.why),
          r.rule === 'gun-domestic' && r.wider && WIDER[r.wider],
          r.rule === 'gun-domestic' &&
            r.dating &&
            'The victim is entered as a serious dating partner. The federal ban reaches a serious dating relationship, current or recent, for a conviction since June 25, 2022. A casual date is not one. Whether the state’s 24 hours reach one is not settled, so treat them as running.',
          r.rule === 'gun-domestic' &&
            (r.ties || []).length > 0 &&
            `The victim is entered as ${r.ties.map(t => TIE[t]).join(' and as ')}. Confirm it in the record.`,
          r.rule === 'gun-pending' && OPEN.bail,
          r.rule === 'gun-plea' && r.status === 'force' && !r.sentenced && OPEN.start,
          r.hourUnknown &&
            !r.given &&
            r.due &&
            'The hour of the plea or verdict is not entered, so the 24 hours run from the start of that day.',
          r.rule === 'gun-plea' && OTHER_BANS,
          r.rule === 'gun-license' &&
            r.stage === 'notice' &&
            'Nothing entered so far is sure to bar a license by itself. The five days run all the same. Read the notice for its reason.',
          (r.later || []).length > 0 &&
            `A conviction on ${namesOf(
              r.later,
            )} would end the license in any case, 18 Pa.C.S. § 6109(e)(1)(ii), (iii).`,
          r.rule === 'gun-license' &&
            r.notice &&
            r.from !== 'notice' &&
            `The sheriff’s notice gives until ${byWords(r.notice)}. The other time is earlier, so it controls.`,
          r.unnamed && `This applies if the plea or verdict was for ${namesOf(r.counts)}. Say which charge it was.`,
        ];
  return [check.lawyer, ...l].filter(Boolean);
}
/* What the client reads: the sentence of the duty in plain words, then the day. check: what stands beside a time that runs from a day which does not fit another one (duties.js). */
function clientOf(r, title, check) {
  const p = plain.duties[r.rule],
    taken = r.status === 'late' || undated(r),
    civil = r.contempt && isCivil(r.contempt),
    end = r.due && endOf(r, true),
    asked = r.rule === 'order-surrender' && r.order.surrender !== 'yes',
    body =
      (r.status === 'over' && p.over) ||
      (civil && p.civil) ||
      (r.contempt && !r.contempt.how && p.route) ||
      (factual(r) && (r.event ? p.afterFact : p.fact)) ||
      (r.stage === 'notice' && p.notice) ||
      (r.event &&
        ['counsel', 'due', 'overdue', 'open'].includes(r.status) &&
        ((unsettled(r) && p.unsettled) || p.after)) ||
      p[r.status] ||
      ((asked || (['counsel', 'plea'].includes(r.status) && r.rule !== 'care-abuse')) && p.ask) ||
      p.yes,
    when = OWN.has(r.rule)
      ? {
          due: end && `Do this by ${end}.${check.client}`,
          /* “It” is the step itself, so what the lawyer has to check comes last. */
          maybe: `The time may already have ended. Call your lawyer now. It still has to be done today.${check.client}`,
          overdue:
            end &&
            `${
              isTime(r.due) ? 'The time ended at ' + lastOf(r, true) : 'The last day was ' + weekdayWords(r.due)
            }. Call your lawyer now. It still has to be done today.${check.client}`,
          open: end
            ? `If so, the time ends at ${end}.${check.client} Call your lawyer today.`
            : 'The time may be running now. Call your lawyer today.',
          ask: r.event && end && `The time would end at ${end}.${check.client}`,
          late: 'This was done after the time had ended. Talk to your lawyer about it.',
          check: 'Ask your lawyer whether this was done in time.',
          given: undated(r)
            ? 'This has been done. The day of your plea or the verdict is not on this page. Ask your lawyer whether this was done in time. Keep the proof.'
            : 'This has been done. Keep the proof.',
        }[r.status]
      : r.contempt && r.rule === 'contempt-case' && !r.contempt.result
      ? r.contempt.heard
        ? r.status === 'ahead'
          ? `Your hearing is on ${weekdayWords(dayOf(r.contempt.heard))}.`
          : `Your hearing was set for ${weekdayWords(
              dayOf(r.contempt.heard),
            )}. Tell your lawyer today what happened there.`
        : 'Ask your lawyer today when the hearing is.'
      : r.order && r.order.until && r.status === 'force' && !r.carried
      ? `Its last day is ${day(r.order.until)}, unless a court changes it.`
      : r.event && r.event.at && r.rule === 'gun-plea' && r.status === 'force'
      ? `This has been so since ${day(r.event.at)}.${check.client}`
      : '';
  const step = STEP[r.rule];
  return {
    /* One of the two steps of the custody form, where both stand in one block. */
    line:
      step &&
      `${step[0] === 'File' ? 'File it with the court' : 'Get it to the other side'}: ${
        r.status === 'due'
          ? `by ${end}.${check.client}`
          : r.status === 'overdue'
          ? `the last day was ${weekdayWords(r.due)}. Call your lawyer now. It still has to be done today.${
              check.client
            }`
          : 'the day is not on this page. The time may be running now. Call your lawyer today.'
      }`,
    title: (civil && p.civilTitle) || (r.event && p.afterTitle) || p.title || title,
    /* A step that was taken, late or on an open day, is not asked for again. */
    first: [...(taken ? [] : body), when].filter(Boolean).join(' '),
    more:
      taken || r.status === 'over'
        ? []
        : (civil && p.civilMore) ||
          (r.event && p.afterMore) ||
          (r.order && r.order.kind === 'temporary' && p.temporary) ||
          p.more,
  };
}
const LEFT = {
  gun: 'You answered that the person has no guns and no license to carry. The bans still apply to getting one.',
  order: 'You answered that there is no protection order against the person and no contempt case.',
  family: 'You answered that there is no custody case or custody order.',
  victim: 'You answered that the victim was not family, not a partner, and did not live with the person.',
  relative:
    'You answered that the victim was another relative or a housemate. That alone is not a tie that 18 U.S.C. § 921(a)(33) or 18 Pa.C.S. § 6105(c)(9) names. It can be one if the person stood in the place of a parent, guardian or spouse.',
};
/* list: the duties of rules/duties.json that are not about work with children. hits: every charge with the rules it matches (model.js). */
export function riskView(state, hits, now, list, check) {
  const risks = risksOf(state),
    { rows, left } = risksDue({
      list,
      person: state.profile,
      risks,
      hits,
      events: state.events || [],
      now,
      hearing: (state.dates || {}).hearing || '',
    });
  return {
    rows: rows.map(row => {
      const r = withAnswer(row, state.profile),
        civil = r.contempt && isCivil(r.contempt) && r.duty.civil,
        duty = civil ? { ...r.duty, ...civil } : r.duty,
        when = oddly(r) + whenOf(r, now),
        soon = r.status === 'due' && OWN.has(r.rule) && r.due;
      return {
        ...r,
        duty,
        now: !['ahead', 'late', 'given', 'over'].includes(r.status),
        /* Done, but late or nobody can say: the client still has to ask about it. */
        doubt: r.status === 'late' || undated(r),
        own: OWN.has(r.rule),
        title: (r.stage === 'plea' && duty.before) || duty.title,
        when: when + (soon ? ' ' + leftWords(r.due, now) : ''),
        /* On paper nothing counts down. */
        paper: when,
        because: r.area === 'orders' || !r.counts.length ? '' : namesOf(r.counts),
        points: pointsOf(r, check(r.runs, r.counts)),
        /* The client reads the same whether the answer was yes or no. */
        client: clientOf(row, duty.title, check(r.runs, r.counts)),
      };
    }),
    out: left.map(x => ({
      title: x.duties.map(d => d.title).join('; '),
      why: LEFT[x.why],
      cite: x.duties[0].cite,
      apart: x.why === 'order',
    })),
  };
}
/* What the client reads first, in as few blocks as the subjects allow. The notices of one rule stand in one block, with a line for each event. So do the two steps of the custody form, each with its own day, and the one that is due first is read first. What the District Attorney and the county do stands under the contempt case it belongs to. In a long list the blocks that are not due keep their first line of advice. What was done late, and a notice whose time nobody knows, stand in a block of their own that asks for nothing to be done again. */
const PAIR = {
  'custody-serve': 'custody-file',
  'custody-file': 'custody-serve',
  'custody-first-serve': 'custody-first-file',
  'custody-first-file': 'custody-first-serve',
};
/* The short words for a task, by its area, its rule and how it stands (plain.json, “brief”). A step with a day of its own, an order and a case that is open have none: they always stand in full. */
const briefOf = d => {
  const area = plain.first.brief[d.area],
    say = area && !d.event && !d.due && (area.each[d.rule] || {})[d.status];
  return say === undefined || say === false || say === null ? null : { area: d.area, text: say };
};
/* again: what a plea or a verdict would still start (duties.js, againOf). It is said in the block of its notice, and where no block speaks of that notice it has one of its own. */
export function clientBlocks(rows, again = []) {
  /* The door of a child-care center is asked about with the other questions of the first page. */
  /* The client hears of the local order only where it is known to reach the case. */
  const open = rows.filter(
      d =>
        (d.now || d.doubt || d.status === 'ahead') &&
        d.rule !== 'childcare-entry' &&
        !(d.rule === 'contempt-local' && d.local.waits),
    ),
    under = new Set(),
    next = again.flatMap(x => x.client),
    blocks = [];
  for (const d of open) {
    if (under.has(d)) continue;
    const p = plain.duties[d.rule],
      mate = !d.doubt && PAIR[d.rule] && open.find(x => x.rule === PAIR[d.rule] && !x.doubt),
      /* The words for the pair stand with the step that goes to the other side. */
      pair = mate && [p, plain.duties[mate.rule]].find(x => x.each),
      /* The other events of the same notice. */
      also =
        d.event && d.client.line
          ? open.filter(x => x !== d && x.rule === d.rule && x.client.line && !!x.doubt === !!d.doubt)
          : [],
      about =
        d.rule === 'contempt-case'
          ? open.filter(x => x.id === d.id && ['contempt-approval', 'contempt-local'].includes(x.rule))
          : [],
      events = rows.filter(x => x.rule === d.rule && x.event).map(x => x.event.kind),
      /* What can still start another time, while it has not happened. It is said once for each notice. */
      later =
        d.area === 'children' && d.event && !blocks.some(b => b.rules.includes(d.rule))
          ? [
              ...next.filter(x => x.rule === d.rule).map(x => x.says),
              ...((!events.includes('listing') && p.listing) || []),
            ]
          : [],
      said = [later.join(' ')].filter(Boolean);
    [mate, ...also, ...about].filter(Boolean).forEach(x => under.add(x));
    blocks.push({
      row: d,
      keep: said,
      brief: mate || also.length || about.length ? null : briefOf(d),
      /* How a notice is given and what a failure costs is read with it, on the first page. */
      whole: d.area === 'children' && !!d.event,
      rules: [d, mate, ...about].filter(Boolean).map(x => x.rule),
      title: pair ? pair.both : d.client.title,
      first: pair ? pair.each.join(' ') : !also.length ? d.client.first : d.doubt ? '' : p.each.join(' '),
      lines: pair || also.length ? [d, mate, ...also].filter(Boolean).map(x => x.client.line) : [],
      more: [
        ...(d.rule === 'educator-notice' && open.some(x => x.rule === 'school-notice') ? [] : d.client.more),
        ...(mate ? [...mate.client.more, ...(pair.sooner || [])] : []),
        ...said,
        ...about.flatMap(x => [x.client.first, ...x.client.more]),
      ],
    });
  }
  /* A row of the District Attorney or the county can come before the case it belongs to. */
  const spoken = new Set(blocks.flatMap(b => b.rules));
  next
    .filter(x => !spoken.has(x.rule))
    .forEach(x => {
      const first = `${x.says} ${x.call}`;
      blocks.push({
        row: { ...x, area: 'children', status: 'ahead' },
        keep: [],
        brief: { area: 'children', text: first },
        whole: true,
        rules: [x.rule],
        title: x.title,
        first,
        lines: [],
        more: [],
      });
    });
  const list = blocks.filter(b => !under.has(b.row)),
    /* The precautions about guns stand together, once, beside the first alert that speaks of them. */
    guns = list.find(b => b.row.area === 'guns' || b.row.rule === 'order-surrender');
  return list.map(({ row, keep, ...b }) => ({
    ...b,
    ...(b.rules === (guns && guns.rules) && { now: plain.first.guns }),
    /* What starts another time is never cut. */
    more: list.length > 5 && isLater(row) ? [...new Set([...b.more.slice(0, 1), ...keep])] : b.more,
  }));
}
/* ---- what stands beside a comparison ---- */
/* The words for a contempt case. route: nobody has entered how it was started. {counts} stands for the charge that the offer leaves out. */
export const APART = {
  contempt: {
    title: 'Contempt of a protection order',
    text: 'It is a case of its own: a fine of $300 to $1,000 with up to six months in jail or on supervised probation. The offer does not end it.',
    cite: '23 Pa.C.S. § 6114(b), (d)',
  },
  civil: {
    title: 'Civil contempt petition',
    text: 'It is a case of its own. The offer does not end it.',
    cite: '23 Pa.C.S. § 6114.1',
  },
  route: {
    title: 'Contempt case about a protection order',
    text: 'It is a case of its own, and how it was started is not entered. The offer does not end it. Ask whether it is criminal or civil contempt.',
    cite: '23 Pa.C.S. §§ 6114(b), (d), 6114.1',
  },
  line: {
    title: 'Contempt of a protection order',
    text: 'The offer leaves out {counts}. Dropping it from the agreement does not by itself end the contempt case or the order. Ask what happens to each.',
    cite: '23 Pa.C.S. § 6114(d)',
  },
};
/* The orders and the contempt cases that no plea changes, each with its title, one sentence and its section. A contempt count that the offer leaves out is one too. */
export function apartOf(state, hits, now) {
  const { orders, contempts } = risksOf(state),
    on = (state.profile || {}).order === true,
    l = [];
  if (on)
    for (const o of orders) {
      const s = orderNow(o, now, contempts);
      if (s.active)
        l.push({
          title: ['Protection order', o.kind, o.county && countyWords(o.county)].filter(Boolean).join(', '),
          text: `The offer does not end or change it. ${
            o.until && !s.carried
              ? `It lasts until ${day(o.until)}, unless a court changes it.`
              : 'It lasts until its last day or until a court ends it.'
          }`,
          cite: '23 Pa.C.S. §§ 6108(e), 6114(d)',
          client: plain.stays.order,
          key: o.id,
          order: true,
        });
    }
  if (on)
    for (const k of contempts)
      if (!k.result) {
        const kind = isCivil(k) ? 'civil' : k.how ? 'contempt' : 'route';
        l.push({ ...APART[kind], client: plain.apart[kind], key: k.id });
      }
  if (!(on && contempts.length)) {
    const gone = hits.filter(h => h.contempt && !h.offer),
      kept = hits.some(h => h.contempt && h.offer);
    if (gone.length && !kept)
      l.push({
        ...APART.line,
        text: APART.line.text.replace('{counts}', namesOf(gone)),
        client: plain.apart.line,
        key: 'line',
      });
  }
  return l;
}

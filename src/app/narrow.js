/* What still has to be known before one line of a result list is the right one, and which lines each answer leaves. The screen asks. Nothing here opens, adds or chooses a line, and a blank is not a no: every line it could bring stays, under a heading that says when it fits. */
import { getIndex, repeats } from './model.js';
import { duiKind, filterOf } from './find.js';
import { UNKNOWN } from './questions.js';

const words = e => (e.parent ? e.parent.desc + ' ' : '') + e.desc;
/* ---- DUI: the tier, a passenger under 18, and how the earlier case ended ---- */
const TIERS = ['General', 'High', 'Highest', 'Drugs', 'Refusal'],
  NAMES = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth or later'],
  NUMBER = /\((\d)(?:st|nd|rd|th)(?:\/subsq)? off\)/,
  LAW = /^75 Pa\.C\.S\. § 3802(\([a-g]\)(?:\(\d\))?)/,
  AFTER = '75 Pa.C.S. § 3802(h)(1)',
  minor = e => /minor occupant/.test(words(e)),
  /* The grade rises after an earlier conviction under § 3735, whatever else is answered. */
  homicide = e => /prior conviction 75-3735/.test(words(e));
/* The one offense number that every DUI line of the list carries, or 0. */
const numberOf = list => {
  const dui = list.filter(e => LAW.test(e.cite)),
    n = new Set(dui.map(e => NUMBER.exec(words(e))?.[1] || 0));
  return dui.length > list.length * 0.6 && n.size === 1 ? +[...n][0] : 0;
};
/* The lines for a DUI after diversion name the subsection that was violated. */
const goesWith = (h, e) => {
  const [, sub] = LAW.exec(e.cite),
    under = h.desc.split('75-3802 ')[1] || '',
    how = words(e);
  if (!under.includes(sub.startsWith('(a)') ? sub : sub.slice(0, 3))) return false;
  if (sub !== '(a)(1)') return true;
  return (
    /refused testing/.test(how) ? /refused testing/ : /accident|damage to/.test(how) ? /accident/ : /general/
  ).test(under);
};
const TH = ['', '1st', '2nd', '3rd', '4th'];
/* The same offense with one earlier case fewer. */
const oneLess = (e, n) => {
  const want = words(e).replace(NUMBER, `(${TH[n - 1]} off)`);
  return getIndex().list.find(x => !x.removed && x.cite === e.cite && words(x) === want);
};
const PAST = {
    1: {
      label: 'Has the person completed ARD or a similar diversion for an earlier DUI?',
      options: [['conviction', 'No'], ['diversion', 'Yes'], UNKNOWN],
      why: 'A completed one can make this a DUI after diversion.',
    },
    2: {
      label: 'How did the earlier DUI end?',
      options: [['conviction', 'Conviction'], ['diversion', 'Diversion', 'ARD or similar', 'ARD or similar'], UNKNOWN],
      why: 'ARD alone is not a prior offense at sentencing.',
    },
    3: {
      label: 'Was each earlier DUI a conviction?',
      options: [
        ['conviction', 'Yes'],
        ['diversion', 'No', 'One was ARD or similar', 'one was ARD or similar'],
        UNKNOWN,
      ],
      why: 'ARD alone is not a prior offense at sentencing.',
    },
  },
  PAST_CITE = '75 Pa.C.S. §§ 3802(h)(1), 3806(a)';
function askDui(list, n, { child, past }) {
  const p = PAST[Math.min(3, n)],
    rest = list.filter(e => !homicide(e));
  return [
    rest.some(minor) &&
      rest.some(e => !minor(e)) && {
        key: 'child',
        label: 'Was a passenger under 18 in the vehicle?',
        options: [['no', 'No'], ['yes', 'Yes'], UNKNOWN],
        why: 'That raises the grade.',
        cite: '75 Pa.C.S. § 3803(b)(5)',
        value: child,
      },
    { key: 'past', ...p, cite: PAST_CITE, value: past },
  ].filter(Boolean);
}
const HOMICIDE = {
  when: 'Only after an earlier conviction for homicide by vehicle while DUI, § 3735',
};
function duiParts(list, n, { child, past }) {
  const fits = e => homicide(e) || !child || minor(e) === (child === 'yes'),
    here = list.filter(fits),
    all = getIndex().list,
    after = all.filter(
      h => h.cite === AFTER && !h.removed && !repeats().has(h.id) && list.some(e => !homicide(e) && goesWith(h, e)),
    ),
    fewer = n === 1 ? here : list.map(e => oneLess(e, n)).filter(e => e && fits(e)),
    plain = l => l.filter(e => !homicide(e)),
    less = n === 1 ? 'first' : NAMES[n - 1].toLowerCase();
  const diverted = [
    {
      when: 'DUI after diversion',
      note: {
        text:
          'If the program was completed no more than 10 years before this offense, and this offense was on or after December 22, 2025.' +
          (child === 'yes' ? ' The Commission lists no line of this kind that names a passenger under 18.' : ''),
        cite: AFTER,
      },
      lines: after,
    },
    {
      when: `${NAMES[n === 1 ? 1 : n - 1]} offense`,
      note: {
        text:
          'If § 3802(h)(1) is not charged or does not fit. ARD alone is not a prior offense at sentencing' +
          (n > 2 ? `, so this is a ${less} offense.` : '.'),
        cite: '75 Pa.C.S. § 3806(a); Commonwealth v. Shifflett, 335 A.3d 1158 (Pa. 2025)',
      },
      lines: plain(fewer),
    },
  ];
  if (past === 'diversion') return [...diverted, { ...HOMICIDE, lines: fewer.filter(homicide) }];
  const sure = [
    { when: '', lines: plain(here) },
    { ...HOMICIDE, lines: here.filter(homicide) },
  ];
  /* Not known: what a conviction brings first, then what a diversion would bring. */
  return past
    ? sure
    : [
        {
          ...sure[0],
          when: n === 1 ? 'If there was no diversion' : `If ${n > 2 ? 'each' : 'the'} earlier DUI was a conviction`,
        },
        ...diverted.slice(0, n === 1 ? 1 : 2),
        sure[1],
      ];
}
/* ---- theft: an amount and no word of what was taken ---- */
const AMOUNT = /\$\d/,
  TAKING = '18 Pa.C.S. § 3921(a)';
/* Movable property is the usual theft, and it is only a suggestion: most other thefts of the same amount carry the same grade under another subsection, and a firearm or a vehicle has a line of its own. */
function movable(res) {
  const first = res.amount && res.results[0] && res.results[0].e,
    cites = new Set(res.results.map(r => r.e.cite));
  if (!first || first.cite !== TAKING || !AMOUNT.test(words(first)) || cites.size < 2) return null;
  const g = res.groups.find(x => x.cite === TAKING);
  return g ? g.items.filter(e => AMOUNT.test(words(e))) : null;
}
/* ---- the parts of the list ---- */
const grouped = lines => {
  const by = new Map();
  for (const e of new Set(lines)) by.set(e.cite, [...(by.get(e.cite) || []), e]);
  return [...by].map(([cite, items]) => ({ key: cite, cite, items }));
};
/* The app's own line for a subsection stands with the listed lines of that subsection, after them. */
const joined = groups => {
  const out = groups.map(g => ({ ...g, items: [...g.items] }));
  for (const g of out.filter(x => String(x.key).startsWith('own|'))) {
    const home = out.find(x => x !== g && x.cite === g.cite && !String(x.key).startsWith('own|'));
    if (!home || out.indexOf(home) > out.indexOf(g)) continue;
    home.items.push(...g.items);
    g.items = [];
  }
  return out.filter(g => g.items.length);
};
/* res: what find() returned. said: the chip (kind) and the answers (child, past) of this search, each '' or null until it is given.
   head, kinds, kind: the choice above the list. asks: the questions, with the answers so far. parts: the lines, each part with the case it fits. own: the summary offense to point to. facts: what an answer already says about the charge. */
export function narrow(res, { kind = null, child = '', past = '' } = {}) {
  const all = res.results.map(r => r.e),
    by = filterOf(all),
    n = numberOf(all),
    own = (res.topics.includes('retail') && !all[0].own && all.find(e => e.own)) || null,
    none = { head: '', by, kinds: by.all, kind, asks: [], facts: {}, own };
  if (n) {
    const of = e => duiKind(e) || 'Other',
      kinds = [...TIERS, 'Other'].filter(k => all.some(e => of(e) === k)),
      at = kinds.length === 1 ? kinds[0] : kinds.includes(kind) ? kind : null,
      lines = at ? all.filter(e => of(e) === at) : all,
      said = { child: child || '', past: past || '' },
      tier = at && at !== 'Other',
      asks = tier ? askDui(lines, n, said) : [];
    if (!asks.some(a => a.key === 'child')) said.child = '';
    return {
      ...none,
      head: `${NAMES[n]} DUI: choose the tier`,
      kinds: kinds.length > 1 ? kinds : [],
      kind: at,
      asks,
      facts: said.child === 'no' ? { passenger: 'none' } : {},
      parts: (tier ? duiParts(lines, n, said) : [{ when: '', lines }])
        .filter(p => p.lines.length)
        .map(({ lines: l, ...p }) => ({ ...p, groups: grouped(l) })),
    };
  }
  const shown = e => !kind || by.of(e) === kind,
    groups = joined(res.groups)
      .map(g => ({ ...g, items: g.items.filter(shown) }))
      .filter(g => g.items.length),
    maybe = (movable(res) || []).filter(shown);
  if (!maybe.length) return { ...none, parts: groups.length ? [{ when: '', groups }] : [] };
  return {
    ...none,
    parts: [
      {
        when: 'Movable property?',
        ask: true,
        note: {
          text: `If movable property was taken, ${
            maybe.length > 1 ? 'one of these lines fits' : 'this line fits'
          }. Confirm that first. A firearm, a vehicle and every other kind of theft are below.`,
        },
        groups: [{ key: 'maybe', cite: TAKING, items: maybe }],
      },
      {
        when: 'Other theft offenses',
        groups: groups.map(g => ({ ...g, items: g.items.filter(e => !maybe.includes(e)) })).filter(g => g.items.length),
      },
    ].filter(p => p.groups.length),
  };
}

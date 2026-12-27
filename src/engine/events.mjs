/* Counts that came from one event: a drive, a trip on the water or a crash.
 *
 * The calculator takes two DUI lines for the same offense number as one drive and gives them one sentence. Both are guesses, and neither is made here. Which counts came from one event is a fact that the lawyer
 * enters (facts.event: the same letter is the same event). Whether two counts from one event bring one sentence is a question of law for each pair, and notes.mjs says what was found on it (DUI_PAIRS).
 * 42 Pa.C.S. § 9765 keeps a sentence on each count unless both came from a single criminal act and every element of one is in the other, so one sentence has to be supported before it comes first.
 *
 *  - One event, and a decision or the elements settle the pair: one sentence, on the graver count.
 *  - One event, and a decision for that pair gives one sentence without settling it (one): that sentence, with the result for a sentence on each beside it.
 *  - One event, and no such decision: a sentence on each, with the result for one sentence beside it.
 *  - Nobody entered which event it was: a sentence on each, and beside it what one event would bring. The question is asked before any figure is relied on.
 *  - Separate events: a sentence on each.
 *  - DUIs from separate drives sentenced on one day: whether the one sentenced first is an earlier offense for the next is open, so that result stands beside the ordinary one.
 *  - Lines for different offense numbers cannot have come from one drive, because two counts from one drive have the same earlier offenses. They are taken as separate drives, and the case says so.
 *
 * Read December 25, 2026: 42 Pa.C.S. § 9765; 75 Pa.C.S. §§ 3803, 3804, 3806; Commonwealth v. Hill, 238 A.3d 399 (Pa. 2020); Commonwealth v. Edwards, 256 A.3d 1130 (Pa. 2021); Vellon v. PennDOT, 292 A.3d 882
 * (Pa. 2023), with its concurrence. No citator was run. Which reading is right is for the attorney (review/repairs-2026-12-25/item-06.json). Which result comes first was decided on December 26, 2026 (B04, finding D14).
 */
import { Limits, Totals } from './index.mjs';
import { duiPair } from './notes.mjs';
import { KEYS, established, sameFigures } from './scenarios.mjs';
import { KIND, NTH, clash, eventOf, kindOf, relation, words } from './same-event.mjs';
export { eventWord, relation } from './same-event.mjs';

const MERGER = { cite: '42 Pa.C.S. § 9765', url: Limits.link('42', '9765') },
  TANNER = {
    cite: 'Commonwealth v. Tanner, 61 A.3d 1043, 1046–48 (Pa. Super. 2013)',
    url: 'https://www.courtlistener.com/opinion/5146222/commonwealth-v-tanner/',
  },
  SATTERFIELD = {
    cite: 'Commonwealth v. Satterfield, 255 A.3d 438 (Pa. 2021)',
    url: 'https://www.pacourts.us/assets/opinions/Supreme/out/J-27-2021mo%20-%20104842272141127674.pdf?cb=1',
  },
  VELLON = {
    cite: '75 Pa.C.S. § 3806(b)(3); Vellon v. PennDOT, 292 A.3d 882 (Pa. 2023)',
    url: 'https://www.pacourts.us/assets/opinions/Supreme/out/J-76-2022mo%20-%20105503053221649211.pdf',
  };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1),
  sorted = l => [...l].sort((a, b) => a - b),
  names = l => Totals.names(sorted(l));

/* One count with what it is. The letter z stands for these below. */
const known = x => ({ x, k: kindOf(x.row) });
/* The counts of one kind, event by event. A count with no letter joins the first event it could belong to: loose holds those. */
function groupsOf(l) {
  const out = [];
  for (const z of l.filter(z => eventOf(z.x.row))) {
    const letter = eventOf(z.x.row),
      g = out.find(g => g.letter === letter);
    if (g) g.all.push(z);
    else out.push({ letter, all: [z], loose: [] });
  }
  for (const z of l.filter(z => !eventOf(z.x.row))) {
    let g = out.find(g => !g.all.some(q => clash(z.k, q.k)));
    if (!g) out.push((g = { letter: '', all: [], loose: [] }));
    g.all.push(z);
    g.loose.push(z);
  }
  return out;
}
const planOf = on => {
  const l = on.map(known).filter(z => z.k);
  return Object.keys(KIND)
    .map(kind => ({ kind, groups: groupsOf(l.filter(z => z.k.kind === kind)) }))
    .filter(p => p.groups.length);
};
/* The event each count is taken to have come from. A merged count is one of them, because it is still a conviction. */
export function eventsOf(items) {
  const at = new Map();
  for (const p of planOf(items))
    p.groups.forEach((g, i) => g.all.forEach(z => at.set(z.x.id, `${p.kind} ${g.letter || i + 1}`)));
  return at;
}

/* Which of two counts for one act carries more, as totals.js weighs them: the longer maximum, the longer mandatory jail term, the higher lowest fine, the higher score. A crash crime comes before the driving in it. */
const weight = ({ x }) => {
  const i = x.info,
    f = i.minimum.fixed,
    jail = f && (f.kind === 'probation' ? f.jailToo : f.term),
    pay = Totals.fine(i.short.fine);
  return [
    i.limit.life ? 1e6 : i.limit.months || 0,
    jail ? Limits.inMonths(jail) : 0,
    pay ? pay.low : 0,
    parseFloat(x.row.ogs) || 0,
  ];
};
const heaviest = (a, b) => {
  const p = weight(a),
    q = weight(b),
    i = p.findIndex((n, k) => n !== q[k]);
  return !!b.k.whole - !!a.k.whole || (i < 0 ? 0 : q[i] - p[i]);
};

/* What the law says about one sentence or two for this pair, once both came from one event. open: nothing found settles it. */
const subsection = row => Limits.identify(row).key.replace(/^[\d.]+/, '');
export function pairOf(a, b) {
  if (a.k.whole && b.k.whole) return { open: true, ...MERGER }; // two people hurt in one crash are two crimes
  if (a.k.whole || b.k.whole) return { open: false, ...(a.k.kind === 'dui' ? TANNER : MERGER) };
  if (a.k.kind === 'scene') return { open: false, ...SATTERFIELD };
  if (a.k.kind === 'dui') {
    const p = duiPair(a.x.row.entry, b.x.row.entry);
    return { ...p, open: !!p.open };
  }
  return subsection(a.x.row) === subsection(b.x.row)
    ? {
        open: false,
        cite: 'see Commonwealth v. Hill, 238 A.3d 399 (Pa. 2020) (driving)',
        url: 'https://www.courtlistener.com/opinion/4791144/commonwealth-v-hill-b-aplt/',
        more: 'Hill was about two counts of driving under the influence under one subsection. No decision was found on boating.',
      }
    : {
        open: true,
        ...MERGER,
        brief: 'Both could be sentenced: no decision was found on two counts of boating under the influence.',
        more: 'No decision was found on two counts of boating under the influence. Sentences merge only when every element of one offense is in the other, so both could be sentenced.',
      };
}
/* What the event is called: a crash where one of the counts is a crime of the crash itself and another is the driving. */
const eventWord = (kind, l) =>
  l.some(z => z.k.whole) && l.some(z => !z.k.whole)
    ? { word: KIND[kind].crash, many: kind === 'boat' ? 'accidents' : 'crashes' }
    : { word: KIND[kind].one, many: KIND[kind].many };
const own = z => z.x.outcome === 'own',
  /* The counts that carry a sentence, the gravest first, where merges(q, z) says which pairs bring one. A count entered with a sentence of its own is always among them. */
  left = merges => l =>
    [...l].sort(heaviest).reduce((kept, z) => (own(z) || !kept.some(q => merges(q, z)) ? [...kept, z] : kept), []),
  settled = (q, z) => !pairOf(q, z).open,
  /* What one event brings on the decisions found, what it brings if only the settled pairs merge, and what it brings if every pair does. Two crimes against two people never merge. */
  usual = left((q, z) => settled(q, z) || !!pairOf(q, z).one),
  most = left(settled),
  least = left((q, z) => !(q.k.whole && z.k.whole)),
  /* Every count without a letter came from an event of its own, until somebody says otherwise. as: the count to use in its place. */
  named = g => g.all.filter(z => !g.loose.includes(z)),
  first = (g, as = z => z) => [...usual(named(g).map(as)), ...g.loose.map(as)],
  together = how => g => how(g.all),
  idsIn = l => l.map(z => z.x.id);

/* The line for the same offense after more earlier ones, such as the third-offense line for a second. The last line of a series stands for every later one, and then nothing changes. */
export function laterLine(list, e, steps) {
  const at = NTH.exec(words(e)),
    form = l => words(l).replace(NTH, '#');
  if (!at) return null;
  if (at[2]) return e;
  const want = +at[1] + steps,
    same = list
      .filter(l => l.cite === e.cite && !l.removed && form(l) === form(e))
      .map(line => ({ line, at: NTH.exec(words(line)) }))
      .filter(l => l.at),
    hit = same.find(l => +l.at[1] === want) || same.find(l => l.at[2] && +l.at[1] <= want);
  return hit ? hit.line : null;
}

/* What is said beside a count that shares its event with another one, or could. counted: it carries a sentence in the first result all the same. */
export const SAME_INCIDENT =
  'A shared incident alone does not decide merger. Confirm the surviving counts and how the sentences must run.';
function twinsOf(plan) {
  const out = new Map();
  for (const p of plan)
    for (const g of p.groups) {
      const K = KIND[p.kind],
        kept = first(g),
        lead = [...g.all].sort(heaviest)[0];
      for (const z of g.all) {
        if (z === lead) continue;
        const counted = kept.includes(z),
          /* The count it merges with, or else the gravest one. */
          w = (!counted && kept.find(q => settled(q, z) || pairOf(q, z).one)) || lead,
          pair = pairOf(w, z);
        /* Two people hurt in one crash are two crimes, and nobody asks whether they merge. */
        if (w.k.whole && z.k.whole) continue;
        const part = !!w.k.whole && !z.k.whole,
          sure = relation(z.x.row, w.x.row) === 'same',
          { word: event, many } = eventWord(p.kind, [w, z]),
          both = names([z.x.id, w.x.id]),
          law = part
            ? `${cap(K.act)} is part of charge ${w.x.id}, so from the same ${event} it brings no separate sentence.`
            : p.kind === 'scene'
            ? `One crash brings one sentence for leaving the scene, however many people were hurt, so only charge ${w.x.id} is counted.`
            : `One ${event} normally brings one sentence for ${K.act}, so only charge ${w.x.id} is counted.`,
          /* What one event would bring, for two counts that nobody has tied to one. */
          then = pair.open
            ? 'Even then, whether two such counts merge is not settled.'
            : part
            ? `${cap(K.act)} is part of charge ${w.x.id} if both did, and it then brings no separate sentence.`
            : p.kind === 'scene'
            ? 'One crash brings one sentence for leaving the scene, however many people were hurt.'
            : `One ${event} normally brings one sentence for ${K.act}.`;
        out.set(z.x.id, {
          with: w.x.id,
          event,
          many,
          act: K.act,
          part,
          counted,
          own: own(z),
          open: pair.open,
          known: sure,
          cite: pair.cite,
          url: pair.url,
          more: pair.more || '',
          brief: (pair.open && pair.brief) || '',
          /* The same in a few words, under the name of the charge on the screen. */
          line: own(z)
            ? 'A sentence of its own, as entered.'
            : !sure
            ? `Counted with a sentence of its own until you say whether both came from one ${event}.`
            : counted
            ? `Same ${event} as charge ${w.x.id}. That alone does not decide merger, so both are counted.`
            : `Same ${event} as charge ${w.x.id}${
                pair.open
                  ? '. Whether the two merge is not settled.'
                  : part
                  ? ', and part of it.'
                  : ', so one sentence.'
              }`,
          text: own(z)
            ? `${cap(both)} each carry a sentence of their own, as entered. From one ${event}, ${
                pair.open
                  ? 'whether they merge is not settled.'
                  : `they would normally bring one sentence for ${K.act}.`
              }`
            : !sure
            ? `Whether ${both} came from one ${event} was not entered, so the totals count a sentence on each and also show one sentence for both. ${then}`
            : counted
            ? `${cap(
                both,
              )} came from one ${event}. ${SAME_INCIDENT} The totals count a sentence on each and also show one sentence for both.`
            : !pair.open
            ? law
            : `${cap(
                both,
              )} came from one ${event}. Whether they merge is not settled. The totals count one sentence and also show one on each.`,
        });
      }
    }
  return out;
}
/* One letter on lines for different offense numbers cannot be right. With no letter, or with two, such lines are taken as separate events, and the later line may already count the other one. */
function numberNotes(plan) {
  const out = [];
  for (const p of plan) {
    const l = p.groups.flatMap(g => g.all);
    l.forEach((a, i) =>
      l.slice(i + 1).forEach(b => {
        if (!clash(a.k, b.k)) return;
        const K = KIND[p.kind],
          both = names([a.x.id, b.x.id]),
          [first, later] = +a.k.nth < +b.k.nth ? [a, b] : [b, a];
        if (relation(a.x.row, b.x.row) === 'same')
          out.push({
            text: `${cap(both)} are marked as the same ${
              K.one
            }, but their lines are for different numbers of earlier offenses. Two counts from one ${
              K.one
            } have the same earlier offenses, so check the lines or the letters.`,
            cite: p.kind === 'dui' ? '75 Pa.C.S. § 3806' : '30 Pa.C.S. § 5503',
            url: p.kind === 'dui' ? Limits.link('75', '3806') : Limits.link('30', '5503'),
          });
        else if (p.kind === 'dui' && a.x.can && b.x.can)
          out.push({
            text: `The lines for ${both} have different offense numbers, so they are taken as separate drives. If the line for charge ${later.x.id} counts charge ${first.x.id} as an earlier offense, that is not settled when both are sentenced on one day. Vellon holds that two DUIs sentenced together are not each an earlier offense of the other, and leaves open whether the one sentenced first counts for the other.`,
            ...VELLON,
          });
      }),
    );
  }
  return out;
}

/* items: [{ id, row, info, outcome, can, held }], can: this count may carry a sentence. held: it has no figures until its line and the entered history agree, and it is still one of the counts of its drive. base: the counts that carry one in the first result. results(raise): the others.
   raise(x, steps): the count as it would stand with that many more earlier offenses, or null. */
export function arrange(items) {
  const on = items.filter(x => x.can),
    plan = planOf(on),
    free = on.filter(x => !kindOf(x.row)).map(x => x.id),
    /* how: the way the groups of one kind are counted. Every other kind stays as in the first result. */
    count = (how, only) =>
      new Set([...free, ...plan.flatMap(p => p.groups.flatMap(g => idsIn((only === p ? how : first)(g))))]);
  return {
    base: count(first),
    twins: twinsOf(plan),
    notes: numberNotes(items.some(x => x.held) ? planOf(items.filter(x => x.can || x.held)) : plan),
    /* The groups whose event nobody has entered yet, for the question on the screen. */
    asks: plan.flatMap(p =>
      p.groups
        .filter(g => g.all.length > 1 && g.loose.length)
        .map(g => ({ ...eventWord(p.kind, g.all), ids: sorted(idsIn(g.all)) })),
    ),
    results: raise => resultsOf({ items, on, plan, count, raise }),
  };
}
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

function resultsOf({ items, on, plan, count, raise }) {
  const out = [],
    /* What the answers or a ruling establish on a count stays with it, however the counts are arranged. */
    run = (set, swap = new Map()) => established(items.map(x => ({ ...(swap.get(x.id) || x), choice: set.has(x.id) }))),
    ordinary = run(count(first)),
    add = ({ set, figures, ...o }) =>
      out.push({
        status: 'open',
        charges: '',
        section: '',
        label: o.named.replace(/^With /, ''),
        moves: KEYS,
        life: false,
        chosen: false,
        also: null,
        needs: [],
        proof: '',
        still: '',
        ...o,
        ...(figures || run(set)),
        /* It changes how the counts are arranged, so it is read against the first arrangement. */
        over: ordinary.with.length ? ordinary : null,
        settled: false,
      });
  for (const p of plan) {
    const K = KIND[p.kind],
      base = count(first, p),
      /* The groups that a way of counting changes. */
      moved = how => p.groups.filter(g => !sameSet(new Set(idsIn(how(g))), new Set(idsIn(first(g))))),
      word = l => eventWord(p.kind, l).word,
      all = g => names(idsIn(g.all)),
      /* What the first figure takes for granted. */
      says = p.groups
        .filter(
          g => g.all.length > 1 && (g.loose.length || [most, least].some(how => moved(together(how)).includes(g))),
        )
        .map(g =>
          g.loose.length
            ? `Counts a separate sentence on each of ${all(
                g,
              )}, because nobody has entered whether they came from one ${word(g.all)}.`
            : `${
                first(g).length > 1
                  ? 'Counts a separate sentence on each of ' + names(idsIn(first(g)))
                  : 'Counts one sentence for ' + all(g)
              }, from one ${word(g.all)}. Whether they merge is not settled.`,
        )
        .join(' '),
      tried = [base],
      /* One more way to count, unless another one already comes to the same. */
      way = (id, how, tell) => {
        const set = count(together(how), p),
          l = moved(together(how));
        if (!l.length || tried.some(x => sameSet(x, set))) return;
        tried.push(set);
        add({
          id: `${p.kind}-${id}`,
          family: 'event',
          ids: sorted(l.flatMap(g => idsIn(g.all))),
          set,
          base: says,
          ...MERGER,
          ...tell(l),
        });
      },
      /* For the counts that would share one sentence: which they are, and what has to be so. */
      shared = how => l => {
        const parts = l.map(g => {
            const kept = how(g.all),
              gone = g.all.filter(z => !kept.includes(z)),
              into = z =>
                kept.find(q => !(q.k.whole && z.k.whole) && (settled(q, z) || !!pairOf(q, z).one || how === least)),
              on = [...new Set(gone.flatMap(z => [z, into(z)]))].filter(Boolean);
            return { g, on, open: gone.some(z => pairOf(into(z), z).open) };
          }),
          who = parts.map(x => names(idsIn(x.on)));
        return {
          named: `With one sentence for ${who.join(' and one for ')}`,
          if: parts
            .map(
              (x, i) =>
                who[i] + (x.g.loose.length ? ` came from one ${word(x.on)}${x.open ? ' and merge' : ''}` : ' merge'),
            )
            .join(', and '),
        };
      };
    way('one', usual, shared(usual));
    way('least', least, shared(least));
    way('each', most, l => {
      const on = l.map(g => names(idsIn(most(g.all)))).join(' and ');
      return {
        named: `With separate sentences on ${on}`,
        if: `${on} ${l.some(g => g.loose.length) ? `came from one ${K.one} and ` : ''}do not merge`,
      };
    });
    if (p.kind === 'dui' && raise) sameDay({ p, count, raise, run, add, says });
  }
  /* A count whose outcome nobody entered may end without a conviction. */
  const maybe = on.filter(x => x.outcome === 'unknown'),
    ids = maybe.map(x => x.id);
  if (maybe.length && maybe.length < on.length)
    add({
      id: 'outcome',
      family: 'outcome',
      ids,
      named: `Without ${names(ids)}`,
      if: `${names(ids)} ${ids.length > 1 ? 'do not end in convictions' : 'does not end in a conviction'}`,
      set: arrange(items.map(x => (maybe.includes(x) ? { ...x, can: false } : x))).base,
      base: `Counts ${names(ids)}, whose outcome is not known.`,
      cite: '75 Pa.C.S. § 6501(a)',
      url: Limits.link('75', '6501'),
    });
  return out;
}
/* DUIs from separate drives, sentenced together. Section 3806(a) asks for a judgment of sentence before the present one, and § 3806(b)(3) speaks of offenses sentenced on one day. Vellon reads (b)(3) as a rule for
   penalties at a later sentencing, so it makes neither an earlier offense of the other. Whether the first sentence of the day already makes the first DUI an earlier offense for the second is open. Two drives are
   tried in both orders, more than two in the order listed. */
function sameDay({ p, count, raise, run, add, says }) {
  const drives = p.groups
      .flatMap(g => [named(g), ...g.loose.map(z => [z])])
      .filter(l => l.length && !l.some(z => z.k.whole))
      .map(l => ({ l, nth: (l.find(z => z.k.nth) || l[0]).k.nth })),
    by = new Map();
  drives.filter(d => d.nth).forEach(d => by.set(d.nth, [...(by.get(d.nth) || []), d]));
  for (const [nth, same] of by) {
    if (same.length < 2) continue;
    const ids = same.flatMap(d => idsIn(d.l)),
      whole = names(ids),
      /* Nobody has said yet that these are separate drives. */
      open = same.some(d => d.l.some(z => p.groups.some(g => g.all.length > 1 && g.loose.includes(z)))),
      tries = (same.length === 2 ? [same, [same[1], same[0]]] : [same])
        .map(order => {
          const swap = new Map();
          let changed = false;
          order.forEach((d, k) =>
            (k ? d.l : []).forEach(z => {
              const x = raise(z.x, k);
              if (!x) return;
              swap.set(z.x.id, x);
              changed = changed || x.row.entry !== z.x.row.entry;
            }),
          );
          const as = z => (swap.has(z.x.id) ? { ...z, x: swap.get(z.x.id) } : z);
          return (
            changed && {
              order: order.map(d => idsIn(d.l)),
              raised: [...swap.values()].map(x => ({ id: x.id, row: x.row })),
              figures: run(
                count(g => first(g, as), p),
                swap,
              ),
            }
          );
        })
        .filter(Boolean),
      alike = tries.length === 2 && sameFigures(tries[0].figures, tries[1].figures);
    (alike ? tries.slice(0, 1) : tries).forEach(({ order, raised, figures }, i) => {
      const [first, ...rest] = order,
        next = rest.flat(),
        start = open ? `${whole} came from separate drives, ` : '';
      add({
        id: `dui-day-${nth}${i ? '-' + (i + 1) : ''}`,
        family: 'sameday',
        ids: sorted(ids),
        raised,
        alike,
        figures,
        named: alike
          ? `With one of ${whole} as an earlier offense for the other`
          : rest.length > 1
          ? `With each of ${whole} as an earlier offense for the next`
          : `With ${names(first)} as an earlier offense for ${names(next)}`,
        if: alike
          ? `${start || whole + ' '}are sentenced on one day${
              open ? ',' : ''
            } and the first one sentenced counts as an earlier offense for the other`
          : rest.length > 1
          ? `${
              start || whole + ' '
            }are sentenced on one day in the order listed, and each counts as an earlier offense for the next`
          : `${start}${names(
              first,
            )} is sentenced first on the same day, and it counts as an earlier offense for ${names(next)}`,
        base: open ? says : `Counts none of ${whole} as an earlier offense for another.`,
        needs: [
          'which of the DUIs is sentenced first',
          'whether the first one then counts as an earlier offense, which is not settled',
        ],
        ...VELLON,
      });
    });
  }
}

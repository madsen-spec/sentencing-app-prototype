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
 *  - Nobody entered the event of one count, and it fits more than one of the others: a sentence of its own, and beside it what one sentence with each of those events would bring.
 *  - DUIs from separate drives sentenced on one day: whether the one sentenced first is an earlier offense for the next is open, so that result stands beside the ordinary one.
 *  - Lines for different offense numbers cannot have come from one drive, because two counts from one drive have the same earlier offenses. They are taken as separate drives, and the case says so.
 *
 * Read December 25, 2026: 42 Pa.C.S. § 9765; 75 Pa.C.S. §§ 3803, 3804, 3806; Commonwealth v. Hill, 238 A.3d 399 (Pa. 2020); Commonwealth v. Edwards, 256 A.3d 1130 (Pa. 2021); Vellon v. PennDOT, 292 A.3d 882
 * (Pa. 2023), with its concurrence. No citator was run. Which reading is right is for the attorney.
 */
import { Limits, Totals } from './index.mjs';
import { duiPair } from './notes.mjs';
import { KEYS, established, sameFigures, sizeOf as sizeIn } from './scenarios.mjs';
import { KIND, NTH, clash, eventOf, kindOf, relation, words } from './same-event.mjs';
import { asGeneral, isOpen } from './refusal.mjs';
import { hasTwoScores } from './sources.mjs';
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
/* The counts of one kind, event by event. A count with no letter joins the one event it could belong to: loose holds those.
   One that fits more than one event is tied to none of them, because the count that was entered first would then decide it. It stands apart, and hosts holds the events it could have come from. */
function groupsOf(l) {
  const out = [],
    apart = [],
    join = (g, z) => {
      g.all.push(z);
      if (!eventOf(z.x.row)) g.loose.push(z);
    },
    open = (letter, z) => {
      const g = { letter, all: [], loose: [] };
      out.push(g);
      join(g, z);
    },
    fits = (g, z) => !g.all.some(q => clash(z.k, q.k)),
    aside = (z, hosts) => {
      const g = apart.find(g => fits(g, z) && g.hosts.length === hosts.length && g.hosts.every(h => hosts.includes(h)));
      if (g) join(g, z);
      else apart.push({ letter: '', all: [z], loose: [z], hosts });
    };
  for (const z of l.filter(z => eventOf(z.x.row))) {
    const letter = eventOf(z.x.row),
      g = out.find(g => g.letter === letter);
    if (g) join(g, z);
    else open(letter, z);
  }
  const loose = l.filter(z => !eventOf(z.x.row)),
    entered = [...out],
    hostsOf = new Map(loose.map(z => [z, entered.filter(g => fits(g, z))])),
    /* Two counts that cannot share an event cannot both have come from the only one there is. */
    alone = z =>
      !loose.some(q => clash(z.k, q.k) && hostsOf.get(q).length === 1 && hostsOf.get(q)[0] === hostsOf.get(z)[0]);
  for (const z of loose.filter(z => hostsOf.get(z).length)) {
    const hosts = hostsOf.get(z);
    if (hosts.length > 1 || !alone(z)) aside(z, hosts);
    else join(hosts[0], z);
  }
  /* The rest came from an event that nobody has named. The lines with an offense number say how many of those there are at least. */
  const rest = loose.filter(z => !hostsOf.get(z).length),
    unnamed = () => out.filter(g => !entered.includes(g));
  for (const z of [...rest.filter(z => z.k.nth), ...rest.filter(z => !z.k.nth)]) {
    const hosts = unnamed().filter(g => fits(g, z));
    if (hosts.length > 1) aside(z, hosts);
    else if (hosts.length) join(hosts[0], z);
    else open('', z);
  }
  return [...out, ...apart];
}
const planOf = on => {
  const l = on.map(known).filter(z => z.k);
  return Object.keys(KIND)
    .map(kind => ({ kind, groups: groupsOf(l.filter(z => z.k.kind === kind)) }))
    .filter(p => p.groups.length);
};
/* The event each count is taken to have come from. A merged count is one of them, because it is still a conviction. A count that fits several is taken to have come from the gravest. */
export function eventsOf(items) {
  const at = new Map();
  for (const p of planOf(items)) {
    const name = g => `${p.kind} ${g.letter || p.groups.indexOf(g) + 1}`;
    p.groups.forEach(g => g.all.forEach(z => at.set(z.x.id, name(g.hosts ? graver(g.hosts)[0] : g))));
  }
  return at;
}

/* Which of two counts for one act carries more, as totals.js weighs them: the longer maximum, the longer mandatory jail term, the higher lowest fine, the higher score. A crash crime comes before the driving in it.
   Where two official sources print a different score for a line (sources.mjs), both count alike, so that neither is adopted for the order either.
   Of two that weigh the same, the one whose figures wait for what a refused test proves (refusal.mjs) comes last: the figures of the other one stand whatever is proved. */
const weight = ({ x }) => {
  const i = x.info,
    f = i.minimum.fixed,
    jail = f && (f.kind === 'probation' ? f.jailToo : f.term),
    pay = Totals.fine(i.short.fine);
  return [
    i.limit.life ? 1e6 : i.limit.months || 0,
    jail ? Limits.inMonths(jail) : 0,
    pay ? pay.low : 0,
    [x.row.ogs, x.row.codeOgs || x.row.ogs].reduce((n, t) => n + (parseFloat(t) || 0), 0),
  ];
};
const heaviest = (a, b) => {
  const p = weight(a),
    q = weight(b),
    i = p.findIndex((n, k) => n !== q[k]);
  return !!b.k.whole - !!a.k.whole || (i < 0 ? isOpen(a.x.row) - isOpen(b.x.row) : q[i] - p[i]);
};
/* The gravest count of an event, and events by it, the gravest first. Between two that weigh the same, the line and then the letter decide, and never which of them was entered first. */
const leadOf = l => [...l].sort(heaviest)[0],
  lineId = l => leadOf(l).x.row.entry.id,
  letterOf = l => eventOf(leadOf(l).x.row),
  graver = groups =>
    [...groups].sort(
      (a, b) =>
        heaviest(leadOf(a.all), leadOf(b.all)) ||
        lineId(a.all) - lineId(b.all) ||
        letterOf(a.all).localeCompare(letterOf(b.all)),
    );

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
  together = how => g => g.hosts ? first(g) : how(g.all),
  /* One sentence leads for the whole group, and the open pairs in it are all ones that the lawyer has to confirm (DUI_PAIRS). */
  toConfirm = g => {
    const [lead, ...rest] = first(g),
      open = g.all
        .filter(z => z !== lead)
        .map(z => pairOf(lead, z))
        .filter(p => p.open);
    return !rest.length && open.length > 0 && open.every(p => p.confirm);
  },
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

/* What is said beside a count that shares its event with another one, or could. counted: it carries a sentence in the first result all the same. asked: the question that nobody has answered, without what the totals show for it. */
export const SAME_INCIDENT =
  'A shared incident alone does not decide merger. Confirm the surviving counts and how the sentences must run.';
/* The same for a count that could have come from more than one event. */
function whichOf(kind, g, z) {
  const K = KIND[kind],
    hosts = g.hosts.filter(h => !(z.k.whole && leadOf(h.all).k.whole));
  if (!hosts.length) return null;
  const leads = hosts.map(h => leadOf(h.all)),
    pairs = leads.map(w => pairOf(w, z)),
    open = pairs.filter(q => q.open),
    pair = open[0] || pairs[0],
    { word: event, many } = eventWord(kind, [...leads, z]),
    id = `charge ${z.x.id}`;
  return {
    with: leads[0].x.id,
    which: true,
    event,
    many,
    act: K.act,
    part: false,
    counted: true,
    own: own(z),
    open: pair.open,
    known: false,
    cite: pair.cite,
    url: pair.url,
    more: pair.more || '',
    brief: (pair.open && pair.brief) || '',
    line: own(z)
      ? 'A sentence of its own, as entered.'
      : `Counted with a sentence of its own until you say which ${event} it came from.`,
    text: own(z)
      ? `${cap(id)} carries a sentence of its own, as entered. Which ${event} it came from was not entered.`
      : `Which ${event} ${id} came from was not entered, so the totals count a sentence of its own for it. They also show it in one sentence with ${hosts
          .map(h => names(idsIn(h.all)))
          .join(' or with ')}. ${
          !open.length
            ? kind === 'scene'
              ? 'One crash brings one sentence for leaving the scene, however many people were hurt.'
              : `Counts from one ${event} normally bring one sentence for ${K.act}.`
            : open.length < pairs.length
            ? 'Even then, whether the two merge is not settled for each of these pairs.'
            : 'Even then, whether two such counts merge is not settled.'
        }`,
    asked: `Which ${event} ${id} came from was not entered, so it is open whether it brings a sentence of its own.`,
  };
}
function twinsOf(plan) {
  const out = new Map();
  for (const p of plan)
    for (const g of p.groups) {
      if (g.hosts) {
        g.all.forEach(z => {
          const t = whichOf(p.kind, g, z);
          if (t) out.set(z.x.id, t);
        });
        continue;
      }
      const K = KIND[p.kind],
        kept = first(g),
        lead = leadOf(g.all);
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
          confirm: !!pair.confirm,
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
            : pair.confirm
            ? `Same ${event} as charge ${w.x.id}. Counted as one sentence. Confirm that the two merge.`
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
            : `${cap(both)} came from one ${event}. ${
                pair.confirm ? 'Confirm that they merge.' : 'Whether they merge is not settled.'
              } The totals count one sentence and also show one on each.`,
          asked: `Whether ${both} came from one ${event} was not entered. ${then}`,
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
        else if (p.kind === 'dui' && (a.x.can || b.x.can))
          out.push({
            text: `The lines for ${both} have different offense numbers, so they are taken as separate drives. If the line for charge ${later.x.id} counts charge ${first.x.id} as an earlier offense, that is not settled when both are sentenced on one day. Vellon holds that two DUIs sentenced together are not each an earlier offense of the other, and leaves open whether the one sentenced first counts for the other.`,
            ...VELLON,
          });
      }),
    );
  }
  return out;
}
/* Separate drives for which sameDay() works nothing out: a line for DUI after diversion prints no offense number, a drive with a crash crime is left out there, for some lines the list has no line for a later offense, and a count that is held back has no figure at all. The question is open for them too, so it is said without a figure.
   told: a note on two offense numbers says already what Vellon holds. It is said once. */
function driveNotes(plan, later, told) {
  return plan
    .filter(p => p.kind === 'dui')
    .flatMap(p => {
      const drives = p.groups.filter(g => g.letter).map(named),
        plain = l => !l.some(z => z.k.whole),
        number = l => l.reduce((n, z) => (z.k.nth > n ? z.k.nth : n), ''),
        /* Another drive for the same offense number, as sameDay() takes them. */
        paired = (l, of) => plain(l) && of.some(q => q !== l && plain(q) && number(q) === number(l)),
        can = z => z.x.can,
        lacks = z => !can(z) || !z.k.nth || !later(z.x),
        /* A count without a letter can have a result with one of these drives, and then there is a figure. */
        every = [...drives, ...p.groups.flatMap(g => g.loose.map(z => [z]))].filter(l => l.some(can)),
        open =
          drives.length > 1 &&
          drives.some(l => l.some(can)) &&
          drives.some(l => l.some(z => !z.k.nth || (paired(l, drives) && lacks(z))));
      return [
        ...(open
          ? [
              {
                sameday: true,
                text: `The DUIs here are marked as separate drives${
                  told
                    ? ', and whether the one sentenced first counts for another is open for all of them.'
                    : '. Vellon holds that two DUIs sentenced together are not each an earlier offense of the other, and leaves open whether the one sentenced first counts for the other.'
                } No figure is shown for that on ${names(
                  drives.flatMap(l => idsIn(l.filter(z => lacks(z) || !paired(l, every)))),
                )}. Attorney review.`,
                ...VELLON,
              },
            ]
          : []),
        /* Nobody has entered whether these came from one drive, or which of several drives a count came from. The totals show both ways only for counts that have figures. */
        ...p.groups.flatMap(g => {
          const of = names(idsIn(g.all)),
            near = [...g.all, ...(g.hosts || []).flatMap(h => h.all)],
            /* Where the count without a letter has figures, the totals show it with every drive that has some. */
            shown = g.hosts && g.all.every(can) && g.hosts.some(h => h.all.some(can)),
            shut = (g.hosts && !g.all.every(can) ? g.all : near).filter(z => !can(z));
          return !g.loose.length || !plain(near) || !near.some(can) || !shut.length || shown
            ? []
            : {
                sameday: true,
                unsaid: true,
                text: `${
                  g.hosts
                    ? `Which drive ${of} came from was not entered`
                    : `Whether ${of} came from one drive was not entered`
                }${
                  open || told
                    ? ', and no'
                    : `. If ${
                        g.hosts ? 'the DUIs' : 'they'
                      } came from separate drives, whether the one sentenced first counts as an earlier offense for ${
                        near.length > 2 ? 'another' : 'the other'
                      } is open. No`
                } figure is shown for that with ${names(idsIn(shut))} while ${
                  shut.length > 1 ? 'they are' : 'it is'
                } held back. Attorney review.`,
                ...VELLON,
              };
        }),
      ];
    });
}

/* items: [{ id, row, info, outcome, can, held }], can: this count may carry a sentence. held: it has no figures until its line and the entered history agree, and it is still one of the counts of its drive. base: the counts that carry one in the first result. results(raise): the others.
   raise(x, steps): the count as it would stand with that many more earlier offenses, or null. later(x): the line for one more earlier offense, or null where the list has none. */
export function arrange(items, later = () => true) {
  const on = items.filter(x => x.can),
    plan = planOf(on),
    byOrder = new Map(),
    /* With the counts that are held back. They have no figures, and what is open about them and the others is said all the same. */
    withHeld = items.some(x => x.held) ? planOf(items.filter(x => x.can || x.held)) : plan,
    numbers = numberNotes(withHeld),
    shut = withHeld === plan ? [] : [...twinsOf(withHeld)].filter(([id]) => items.some(x => x.held && x.id === id)),
    free = on.filter(x => !kindOf(x.row)).map(x => x.id),
    /* how: the way the groups of one kind are counted. Every other kind stays as in the first result. groups: another way to put the counts of that kind together. */
    count = (how, only, groups) =>
      new Set([
        ...free,
        ...plan.flatMap(p =>
          (p === only && groups ? groups : p.groups).flatMap(g => idsIn((only === p ? how : first)(g))),
        ),
      ]);
  return {
    base: count(first),
    twins: twinsOf(plan),
    /* A held count that is part of a graver one from the same crash: whatever its line comes to, it brings no sentence of its own. */
    held: new Map(shut.filter(([, t]) => t.part && t.known && !t.open && !t.own)),
    notes: [
      ...numbers,
      /* Whether a held DUI came from the crash of another count decides if it brings a sentence at all. */
      ...shut
        .filter(([, t]) => t.event === KIND.dui.crash && !t.known && !t.own)
        .map(([, t]) => ({ unsaid: true, text: `${t.asked} Attorney review.`, cite: t.cite, url: t.url })),
      ...driveNotes(
        withHeld,
        later,
        numbers.some(n => n.cite === VELLON.cite),
      ),
    ],
    /* The groups whose event nobody has entered yet, for the question on the screen. */
    asks: plan.flatMap(p =>
      p.groups.flatMap(g =>
        g.hosts
          ? g.all.map(z => ({ ...eventWord(p.kind, [z, ...g.hosts.flatMap(h => h.all)]), ids: [z.x.id], which: true }))
          : g.all.length > 1 && g.loose.length
          ? [{ ...eventWord(p.kind, g.all), ids: sorted(idsIn(g.all)) }]
          : [],
      ),
    ),
    /* The counts that carry a sentence in one of the results for a refused test (refusal.mjs, refusalResults; id: which of them), or null where they are the same ones. With the general impairment line in its place such a count weighs less, and another count of the same drive can then be the graver one. */
    refused: id => {
      const has = x => (x.info.branches || []).some(b => b.id === id),
        set = arrange(
          items.map(x => (has(x) ? asGeneral(x) : x)),
          later,
        ).base;
      return sameSet(set, count(first)) ? null : set;
    },
    results: raise => resultsOf({ items, on, plan, count, raise, byOrder }),
    /* The figures of every order of DUIs sentenced on one day that results() worked out, under the name of the order, also of one that no result shows by itself. null for an order that changes no line. A total for the other reading of a refusal finds the same order here (refusal.mjs, conditional). */
    byOrder,
  };
}
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

function resultsOf({ items, on, plan, count, raise, byOrder }) {
  const out = [],
    /* What the answers or a ruling establish on a count stays with it, however the counts are arranged. */
    run = (set, swap = new Map()) => established(items.map(x => ({ ...(swap.get(x.id) || x), choice: set.has(x.id) }))),
    ordinary = run(count(first)),
    /* The lowest and the highest maximum, mandatory jail term and guideline range of one arrangement, one after another and at the same time, to tell the lowest from the highest. */
    sizeOf = (set, swap) => sizeIn(items.map(x => ({ ...(swap.get(x.id) || x), choice: set.has(x.id) }))),
    add = ({ set, figures, swap = new Map(), ...o }) =>
      out.push({
        /* It counts a line with two printed scores, also where the first arrangement does not (sources.mjs). */
        two: items.some(x => set.has(x.id) && hasTwoScores((swap.get(x.id) || x).row)),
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
      moved = (how, groups = p.groups) =>
        groups.filter(g => !sameSet(new Set(idsIn(how(g))), new Set(idsIn(first(g))))),
      word = l => eventWord(p.kind, l).word,
      all = g => names(idsIn(g.all)),
      /* What the first figure takes for granted. */
      says = p.groups
        .filter(
          g =>
            g.hosts ||
            (g.all.length > 1 && (g.loose.length || [most, least].some(how => moved(together(how)).includes(g)))),
        )
        .map(g =>
          g.hosts
            ? `Counts a separate sentence on ${all(g)}, because nobody has entered which ${word([
                ...g.all,
                ...g.hosts.flatMap(h => h.all),
              ])} ${g.all.length > 1 ? 'they' : 'it'} came from.`
            : g.loose.length
            ? `Counts a separate sentence on each of ${all(
                g,
              )}, because nobody has entered whether they came from one ${word(g.all)}.`
            : `${
                first(g).length > 1
                  ? 'Counts a separate sentence on each of ' + names(idsIn(first(g)))
                  : 'Counts one sentence for ' + all(g)
              }, from one ${word(g.all)}. ${
                toConfirm(g) ? 'Confirm that they merge.' : 'Whether they merge is not settled.'
              }`,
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
    /* A count that fits several events: the same ways, with it in each of those events in turn. Two events that come to the same counts share one line. */
    const placed = p.groups
      .filter(g => g.hosts)
      .flatMap(g =>
        g.hosts.map(h => {
          /* Another count that nobody named an event for, and that cannot share one with these. */
          const stays = h.loose.filter(z => g.all.some(q => clash(z.k, q.k))),
            here = l => [...l.filter(z => !stays.includes(z)), ...g.all];
          return {
            h,
            groups: p.groups
              .filter(q => q !== g)
              .flatMap(q =>
                q === h
                  ? [
                      { ...q, all: here(q.all), loose: here(q.loose) },
                      ...stays.map(z => ({ letter: '', all: [z], loose: [z] })),
                    ]
                  : [q],
              ),
          };
        }),
      );
    /* Both ways share one list. Where two of them leave the same counts, the result names each event that brings it. */
    const pairs = [];
    for (const how of [usual, least])
      placed.forEach(({ h, groups }) => {
        const way = g => (g.all.includes(h.all[0]) ? how(g.all) : first(g)),
          set = count(way, p, groups),
          on = moved(way, groups),
          twin = pairs.find(x => sameSet(x.set, set));
        if (!on.length || (!twin && tried.some(x => sameSet(x, set)))) return;
        const told = shared(how)(on),
          ids = on.flatMap(g => idsIn(g.all));
        if (!twin) {
          const at = how === usual ? 'with' : 'all';
          pairs.push({ at, n: pairs.filter(x => x.at === at).length + 1, set, ids, told: [told] });
          tried.push(set);
        } else if (!twin.told.some(t => t.named === told.named)) {
          twin.ids.push(...ids);
          twin.told.push(told);
        }
      });
    pairs.forEach(x =>
      add({
        id: `${p.kind}-${x.at}-${x.n}`,
        family: 'event',
        ids: sorted([...new Set(x.ids)]),
        set: x.set,
        base: says,
        ...MERGER,
        named: x.told.map((t, k) => (k ? t.named.replace(/^With one sentence /, '') : t.named)).join(', or '),
        if: x.told.map(t => t.if).join(', or '),
      }),
    );
    if (p.kind === 'dui' && raise) sameDay({ p, count, raise, run, sizeOf, add, says, byOrder });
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
   shown in both orders. With three or four, every order is worked out, and those with the lowest and the highest figures are shown. With more, only the two orders that go by weight are. Each names its own order, and none is the order in which the counts were entered. */
const ordersOf = l =>
    l.length < 2 ? [l] : l.flatMap((d, i) => ordersOf([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [d, ...r])),
  EVERY_ORDER = 4;
/* The fewest results that hold the lowest and the highest of every size. */
function ends(l) {
  const at = [Math.min, Math.max].flatMap(f => l[0].size.map((_, k) => [k, f(...l.map(t => t.size[k]))])),
    out = [];
  for (let left = at; left.length; ) {
    const hit = t => left.filter(([k, n]) => t.size[k] === n).length,
      best = l.reduce((p, q) => (hit(q) > hit(p) ? q : p));
    out.push(best);
    left = left.filter(([k, n]) => best.size[k] !== n);
  }
  return l.filter(t => out.includes(t));
}
function sameDay({ p, count, raise, run, sizeOf, add, says, byOrder }) {
  const drives = p.groups
      .flatMap(g => [named(g), ...g.loose.map(z => [z])])
      .filter(l => l.length && !l.some(z => z.k.whole))
      /* Lines for two numbers under one letter are an error that has its own note. The higher number then stands for the drive, whichever was entered first. */
      .map(l => ({ all: l, nth: l.map(z => z.k.nth).reduce((p, q) => (q > p ? q : p)) })),
    by = new Map();
  drives.filter(d => d.nth).forEach(d => by.set(d.nth, [...(by.get(d.nth) || []), d]));
  for (const [nth, same] of by) {
    if (same.length < 2) continue;
    const many = same.length > 2,
      whole = names(same.flatMap(d => idsIn(d.all))),
      /* Nobody has said yet that these are separate drives. */
      open = same.some(d => d.all.some(z => p.groups.some(g => (g.hosts || g.all.length > 1) && g.loose.includes(z)))),
      weighed = graver(same),
      orders = !many
        ? [same, [same[1], same[0]]]
        : same.length > EVERY_ORDER
        ? [weighed, [...weighed].reverse()]
        : ordersOf(weighed),
      worked = orders
        .map(order => {
          const swap = new Map();
          let changed = false;
          order.forEach((d, k) =>
            (k ? d.all : []).forEach(z => {
              const x = raise(z.x, k);
              if (!x) return;
              swap.set(z.x.id, x);
              changed = changed || x.row.entry !== z.x.row.entry;
            }),
          );
          /* The order is part of the name. Which orders are shown can change with the score, and the sheet on another score sets the figures of one order beside each other. */
          const id = `dui-day-${nth}-${order.map(d => idsIn(d.all).join('+')).join('-')}`;
          byOrder.set(id, null);
          if (!changed) return null;
          const as = z => (swap.has(z.x.id) ? { ...z, x: swap.get(z.x.id) } : z),
            set = count(g => first(g, as), p);
          return {
            id,
            order: order.map(d => idsIn(d.all)),
            raised: [...swap.values()].map(x => ({ id: x.id, row: x.row })),
            figures: run(set, swap),
            set,
            swap,
            size: many ? sizeOf(set, swap) : [],
          };
        })
        .filter(Boolean),
      /* Two orders that come to the same figures are told once. */
      tries = worked.filter((t, i) => !worked.slice(0, i).some(q => sameFigures(q.figures, t.figures))),
      /* With more drives than that, only lines of one weight are sure to come to the same in every order. */
      alike =
        worked.length > 1 &&
        tries.length === 1 &&
        (same.length <= EVERY_ORDER || !heaviest(leadOf(weighed[0].all), leadOf(weighed[weighed.length - 1].all))),
      every = same.length <= EVERY_ORDER,
      kept = many && every && tries.length ? ends(tries) : tries,
      /* What the first figure takes for granted, and that there are orders with other figures than those shown. */
      base = [
        open ? says : `Counts none of ${whole} as an earlier offense for another.`,
        many && !alike && !every && 'Not every order is shown. Another order can give other figures.',
        /* Without a prior record score there is no range, and the orders are then picked without it. */
        kept.length < tries.length &&
          `Of all orders, the ones with the lowest and the highest maximum${
            kept.some(t => /\d/.test((t.figures.range || {}).apart))
              ? ', mandatory jail term and guideline range'
              : ' and mandatory jail term'
          } are shown. Another order can give other figures.`,
      ].filter(Boolean);
    worked.forEach(t => byOrder.set(t.id, t.figures));
    kept.forEach(({ id, order, raised, figures, set, swap }) => {
      const [first, ...rest] = order,
        next = rest.flat(),
        start = open ? `${whole} came from separate drives, ` : '',
        /* “charge 3 first, then charge 2, then charge 1” */
        turns = order.map((ids, k) => names(ids) + (k ? '' : ' first')).join(', then ');
      add({
        id,
        family: 'sameday',
        ids: sorted(order.flat()),
        raised,
        alike,
        /* Every order that this result stands for. */
        orders: alike ? worked.map(w => w.id) : [id],
        /* What each order raises, where they all come to the same figures and are told once. */
        ...(alike && { drives: order.length, each: worked.map(w => w.raised) }),
        some: many && !alike,
        figures,
        set,
        swap,
        named: many
          ? alike
            ? `With each of ${whole} as an earlier offense for the next`
            : `With ${turns}, each as an earlier offense for the next`
          : alike
          ? `With one of ${whole} as an earlier offense for the other`
          : `With ${names(first)} as an earlier offense for ${names(next)}`,
        if: many
          ? `${start || whole + ' '}are sentenced on one day${
              alike ? (open ? ',' : '') : `, ${turns},`
            } and each counts as an earlier offense for the next`
          : alike
          ? `${start || whole + ' '}are sentenced on one day${
              open ? ',' : ''
            } and the first one sentenced counts as an earlier offense for the other`
          : `${start}${names(
              first,
            )} is sentenced first on the same day, and it counts as an earlier offense for ${names(next)}`,
        base,
        needs: [
          'which of the DUIs is sentenced first',
          'whether the first one then counts as an earlier offense, which is not settled',
        ],
        ...VELLON,
      });
    });
  }
}

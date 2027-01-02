/* The worked examples. Each made-up case runs through the app's own code, and this writes down what the app says. */
import { link, safe } from '../markdown.mjs';
import { COUNT, DUI_ASKED, DUI_WHAT } from '../../src/app/questions.js';
import { spell } from '../../src/engine/dui-priors.mjs';
import { blankHistory } from '../../src/engine/history.mjs';
import { ACT36 } from '../../web/site/cases.mjs';

const dot = s => String(s).replace(/(?<![.”])$/, '.'),
  TO_CHECK = 'What to check, and where:';
/* A mandatory minimum can carry a caution. It is printed wherever the figure is. */
const cautioned = k => safe(k.caution ? dot(k.text) + ' ' + k.caution : k.text);
/* The matrix writes (RC) after a range in confinement. After a slash, RC has no brackets. */
const asPrinted = t => String(t).replace(/^([^/(]*\d) RC$/, '$1 (RC)');
/* What the short forms mean. Only the ones that the text uses are explained. */
const codes = t => {
  const under = /(\d+)–<(\d+)/.exec(t);
  return [
    'Figures are months.',
    /\d P\b/.test(t) && 'P is probation.',
    /\bRS\b/.test(t) && 'RS is restorative sanctions.',
    /\(RC\)/.test(t) &&
      '(RC) after a range means that many months in confinement, or an equal time on probation with restrictive conditions if the person is eligible.',
    /\/ [^/;]*\d RC\b/.test(t) && 'RC after a slash means months of restrictive conditions during probation.',
    under && `${under[0]} means ${under[1]} to under ${under[2]}.`,
    /72 h\+/.test(t) && '72 h+ means at least 72 hours.',
    /\bSL\b/.test(t) && 'SL is the statutory limit.',
  ]
    .filter(Boolean)
    .join(' ');
};
/* The same for the table of every example. It is set when the examples are made. */
const inTable = t =>
  [
    'A range is in months.',
    /\bRC\b/.test(t) && 'RC is probation with restrictive conditions.',
    /\bRS\b/.test(t) && 'RS is restorative sanctions.',
    /\| G\d \|/.test(t) && 'G1 is one of the separate scores for murder.',
  ]
    .filter(Boolean)
    .join(' ');
export let SHORT = inTable('RC RS');

/* An example with a score above zero and no list of earlier convictions states the score as a fact of the example. */
const GIVEN = 'given for this example, not worked out from a record',
  scoreGiven = c => +c.prs > 0 && !((c.history || {}).list || []).length;
export function makeCases({ M, N, A, E, find, cases, ruleUrl }) {
  const { AREAS, FLAGS, JOBS, STATUS } = A;
  const rule = r => link(r.title, ruleUrl(r.id));
  const lineOf = c => {
    const e = find(c.find, {}).results[0]?.e;
    if (!e || !e.cite.includes(c.cite) || !c.desc.test(e.desc))
      throw new Error(`Worked example: “${c.find}” now leads with ${e ? e.cite + ' ' + e.desc : 'nothing'}`);
    return e;
  };
  const charge = (c, i) => ({
    uid: 'c' + i,
    spec: { offense: lineOf(c).id },
    facts: M.blankFactsOf(c.facts),
    own: null,
  });
  const filed = c => c.charges.map(charge).map(q => (c.oneEvent ? { ...q, facts: { ...q.facts, event: 'A' } } : q));
  const stateOf = c => ({
    label: c.title,
    prs: c.prs,
    profile: { ...(c.profile || {}) },
    history: { ...blankHistory(), ...(c.history || {}) },
    dates: { ...(c.dates || {}) },
    charges: filed(c),
    offer: c.offer ? c.offer.map((q, i) => charge(q, 'o' + i)) : null,
  });
  const about = p => {
    const chosen = (p.boards || []).map(k => M.boardName(k));
    return (
      FLAGS.filter(f => p[f.id])
        .map(f => f.label + (f.id === 'licensed' && chosen.length ? `: ${chosen.join(', ')}` : ''))
        .join('; ') || 'nothing entered'
    );
  };
  /* One answer in the app's own words: the name of the question and of the choice. */
  const told = (c, k, q) => {
    if (k === 'inchoate') return 'Attempt, solicitation or conspiracy: Yes';
    const { row } = M.charge(charge(c, 0), '0'),
      asked = [...M.factsFor(row), ...M.questionsOf(row)],
      f =
        k === 'dwBasis'
          ? { ...asked.find(x => x.id === 'dw')?.basis, label: 'How the weapon is known' }
          : asked.find(x => x.id === k) || COUNT[k],
      words = ((f && f.options && f.options.find(o => o[0] === q)) || [])[1],
      name = f && (f.question || f.label);
    if (!words) throw new Error(`Worked example: the app does not offer “${q}” for “${k}” on “${c.find}”.`);
    return name + (/\?$/.test(name) ? ' ' : ': ') + words;
  };
  /* What to enter about earlier cases: a plain No, or each earlier DUI matter with the app's own questions and choices. */
  const earlier = c => {
    if (c.history.dui !== 'some') return 'answer No to every question about earlier convictions';
    const one = x => {
      const said = (label, l, q) => {
          const words = l ? (l.find(o => o[0] === q) || [])[1] : q && spell(q);
          if (!words) throw new Error(`Worked example ${c.id}: the app does not offer “${q}” for “${label}”.`);
          return `“${label}${/\?$/.test(label) ? '' : ':'} ${words}”`;
        },
        asked = DUI_ASKED.filter(a => a.of.includes(x.what) && x[a.id]);
      return [said('What was it?', DUI_WHAT, x.what), ...asked.map(a => said(a.label, a.options, x[a.id]))].join(', ');
    };
    return `answer Yes to the question about earlier DUI matters and enter ${c.history.list.map(one).join('; then ')}`;
  };
  /* The question under the charges, before anyone has answered it. */
  const oneTap = c => {
    const [a] = M.caseView({ ...stateOf({ ...c, oneEvent: false }) }, 'charged').events;
    if (!a) throw new Error(`Worked example: the app does not ask whether the charges of ${c.id} came from one event.`);
    return `under the charges, choose “One ${a.word}”`;
  };
  const steps = (l, first) =>
    l.map(
      (c, i) =>
        `${i ? '' : first}type “${c.find}” and choose the first result` +
        (c.facts
          ? `, then set “${Object.entries(c.facts)
              .map(([k, q]) => told(c, k, q))
              .join('” and “')}”`
          : ''),
    );

  /* The facts the app asks about that bear on the score and are not entered here, in the app's own words. The new score comes from asking the app again with that fact set. */
  function leftOpen(x) {
    const set = x.charge.facts,
      asked = M.factsFor(x.row),
      again = more => M.charge({ ...x.charge, facts: { ...set, ...more } }, x.prs, x.id).row,
      cited = f => (f.cite ? ` (${safe(f.cite)})` : ''),
      line = (f, text) => `- **${safe(f.label)}:** ${text}${cited(f)}`,
      list = asked.flatMap(f => {
        if (f.kind === 'none' || f.kind === 'number') return [line(f, safe(f.why))];
        if (f.disabled || (f.kind === 'choice' ? (set[f.id] || 'none') !== f.options[0][0] : set[f.id])) return [];
        const to = (f.kind === 'choice' ? f.options.slice(1) : [[true, '']])
          .map(([q, name]) => ({ name: name.toLowerCase(), row: again({ [f.id]: q }) }))
          .filter(t => String(t.row.ogs) !== String(x.row.ogs));
        if (!to.length) return [];
        /* An answer can take away the points of another one. */
        const ended = M.factsFor(to[0].row).filter(
          g => g.disabled && set[g.id] && !asked.find(h => h.id === g.id)?.disabled,
        );
        return [
          line(
            f,
            `the score would be ${to.map(t => safe(t.row.ogs) + (t.name ? ` if ${t.name}` : '')).join(' or ')}. ${safe(
              f.why,
            )}`,
          ) + ended.map(g => ` ${safe(g.label)}: ${safe(g.why)}${cited(g)}`).join(''),
        ];
      });
    /* A finding that nobody has answered: both results stand in the table above. */
    M.openFindings(x.row)
      .filter(q => q.kind === 'finding')
      .reverse()
      .forEach(q => list.unshift(line(q, `${safe(q.question)} ${safe(q.words)}`)));
    return list.length ? ['Other facts that bear on the score, not entered here:', '', ...list, ''] : [];
  }
  /* Other lines of the listing for the same section. A reader can take one of them for the line that was meant. */
  const MURDER = [/victim <13/, /domestic violence/, /criminal gang/];
  function neighbors(x) {
    const all = M.siblings(x.row).filter(e => e.id !== x.row.entry.id),
      near = all.filter(e => !e.own),
      section = safe(M.nameOf(x.row)),
      /* Lines of the app itself, for offenses the listing does not have. */
      own = all.filter(e => e.own),
      apart = own.length
        ? [
            `The app also has ${
              own.length > 1 ? 'entries' : 'an entry'
            } of its own here, because the listing has none: ${own
              .map(e => safe(M.cap(M.splitDesc(e.desc)[1] || M.splitDesc(e.desc)[0])))
              .join('; ')}.`,
            '',
          ]
        : [];
    if (/^Murder-3rd degree/.test(x.row.entry.desc)) {
      if (near.length !== 3 || !MURDER.every(t => near.some(e => t.test(e.desc) && e.ogs === 'G2')))
        throw new Error('The lines for third-degree murder have changed.');
      return [
        'The listing has separate lines at score G2 for a victim under 13, domestic violence and criminal gang cases.',
        '',
      ];
    }
    if (!near.length) return apart;
    if (near.length > 12)
      return [
        `The ${link('listing', '@/review/offenses-draft.csv')} has ${near.length} other lines for ${section}.`,
        '',
        ...apart,
      ];
    return [
      `Other lines of the listing for ${section}: ${near
        .map(e => {
          const [t, d] = M.splitDesc((e.parent ? e.parent.desc + ': ' : '') + e.desc);
          return `${safe(d ? M.cap(d) : t)} (${safe(M.gradeText(e.cls))}, score ${safe(e.ogs)})`;
        })
        .join('; ')}.`,
      '',
      ...apart,
    ];
  }

  /* What the figures take for granted while an example names no day of the offense. The app says it beside them. */
  const assumed = views => {
    const t = M.assumes(views);
    return t ? [safe(t), ''] : [];
  };
  /* One charge: every figure and every note that the app's full report prints. */
  /* given: the score came with the example and was not worked out from a record, so no page may read as if it had been. */
  function oneCharge(x, name, extra = [], given = false) {
    const { row, range: r } = x,
      seen = new Set(),
      once = l =>
        l.filter(k => {
          const t = k && k.text + '|' + (k.cite || '');
          return k && !seen.has(t) && seen.add(t);
        }),
      before = (row.scoreSteps || []).length ? row.scoreSteps[0].from : null,
      all = M.notesFor(x),
      notes = once([
        ...all.filter(k => k.key),
        M.rcNote?.(x),
        ...x.min.notes,
        M.scoreNote(x),
        ...all,
        M.hoursNote(x),
        ...extra,
      ]),
      from = N.figureSources(row, x.info),
      strip = x.strip ? x.strip.map(s => `${s.prs}: ${safe(asPrinted(s.text))}`).join('; ') : '';
    return [
      `## ${name}${safe(M.fullName(x))}`,
      '',
      ...x.alerts.map(a => `**Read first:** ${safe(a.text)} (${safe(a.cite)})\n`),
      '| Figure | What the app says |',
      '| --- | --- |',
      ...[
        ['Statute', safe(M.nameOf(row))],
        ['Grade', safe(M.gradeText(row.grade))],
        [
          'Offense gravity score',
          before === null || String(before) === String(row.ogs)
            ? safe(row.ogs)
            : `${safe(row.ogs)} (${before} before the facts below)`,
        ],
        ['Prior offense group', safe(row.entry.pog ? M.pogText(row.entry.pog) : 'None printed')],
        ['Prior record score used', x.prs === null ? 'Not chosen' : x.prs + (given ? ', ' + GIVEN : '')],
        x.applied.length && ['Facts that change the score', safe(x.applied.join('; '))],
        [
          r && r.min ? 'Standard range for the minimum sentence' : 'Standard range',
          r
            ? safe(r.words) +
              (r.rc && !x.noRc ? ', or probation with restrictive conditions (RC), if eligible' : '') +
              ` (sentence level ${r.level})`
            : safe(M.needs(x)),
        ],
        ...x.ranges.map(b => [safe(M.rangeAltName(b, x)), safe(M.rangeAltText(b, x))]),
        ['Mitigated', r ? safe(x.mit || 'None') : 'Not shown'],
        ['Aggravated', r ? safe(x.agg || 'None') : 'Not shown'],
        ['Statutory maximum', safe(x.maxFull)],
        ['Mandatory minimum', cautioned(x.min)],
        ['Fine', safe(x.fine)],
      ]
        .filter(Boolean)
        .map(([a, b]) => `| ${a} | ${b} |`),
      '',
      ...assumed([x]),
      r && r.why ? `Why the range is held: ${safe(r.why.text)} ${r.why.cite ? `(${safe(r.why.cite)})` : ''}\n` : '',
      ...(notes.length
        ? [
            'Notes under the figures:',
            '',
            ...notes.map(k => `- ${dot(safe(k.text))}${k.cite ? ' ' + link(k.cite, k.url) : ''}`),
            '',
          ]
        : []),
      ...leftOpen(x),
      ...neighbors(x),
      from.length ? `Statutes behind the figures: ${from.map(k => link(k.cite, k.url)).join('; ')}.\n` : '',
      `Range at each prior record score, from the matrix in 204 Pa. Code § 303a.14 (${link(
        'the app’s copy as text',
        '@/review/screens/#matrix',
      )}), adjusted to the legal limits for this charge: ${
        strip ? `${strip}. ${codes(strip)}` : 'not available for this line.'
      }`,
      '',
    ];
  }

  /* Several charges together. */
  function totals(v) {
    if (!v.totals || v.live.length < 2) return [];
    const { rows, counted } = v.totals,
      cell = t => (t ? safe(t) : ''),
      twins = v.live.filter(x => x.twin);
    return [
      '## The charges together',
      '',
      [`In the totals: ${M.chargesOf(counted)}.`, E.notInTotals(v)].filter(Boolean).join(' '),
      '',
      ...assumed(M.countedIn(v)),
      '| Figure | Concurrent | Consecutive | Notes |',
      '| --- | --- | --- | --- |',
      ...rows
        .flatMap(M.linesOf)
        .map(r =>
          r.both
            ? `| ${r.name} | ${cell(r.both)} | ${cell(r.both)} | ${r.gaps.map(cell).join(' ')} |`
            : `| ${r.name} | ${cell(r.together) || 'See the note'} | ${cell(r.apart) || 'See the note'} | ${r.gaps
                .map(cell)
                .join(' ')} |`,
        ),
      '',
      ...twins.map(
        x => `${safe(E.twinLine(x))} ${link(x.twin.cite, x.twin.url)}${x.twin.more ? ' ' + safe(x.twin.more) : ''}\n`,
      ),
      ...(v.conditions.length || v.notes.length
        ? [
            'What can change the totals:',
            '',
            ...v.conditions.map(k => `- ${M.cap(M.chargesOf(k.ids))}: ${dot(cautioned(k))} ${link(k.cite, k.url)}`),
            ...v.notes.map(k => `- ${dot(safe(k.text))}${k.cite ? ' ' + link(k.cite, k.url) : ''}`),
            '',
          ]
        : []),
    ];
  }

  const full = (m, several) => {
    const r = m.rule,
      more = [
        M.needsOf(m) && `${M.needsLead(m)}: ${dot(safe(M.needsOf(m).replace(/^applies if\s+/i, '')))}`,
        ...(M.needsOf(m) ? r.bars.map(([k, t]) => `${safe(k)}: ${dot(safe(t))}`) : []),
        m.byMax && safe(M.maxNote(m)),
        m.inchoate &&
          'For an attempt, solicitation or conspiracy: ' + safe(r.inchoateNote || 'confirm that this rule reaches it.'),
        r.duration && 'How long: ' + dot(safe(r.duration)),
        r.relief && 'Relief: ' + dot(safe(r.relief)),
      ].filter(Boolean);
    return [
      `- **${STATUS[m.status]}:** ${rule(r)}${
        several ? ` (${safe(M.whose(m).replace(/\.$/, '').replace(/^C/, 'c'))})` : ''
      }. ${safe(r.text)}`,
      ...more.map(t => '  - ' + t),
    ];
  };
  const brief = (m, several) =>
    `${rule(m.rule)} [${STATUS[m.status]}${
      several && m.ids.length < several ? ', ' + M.chargesOf(m.ids) : ''
    }]`.replace(/ \[([^\]]*)\]$/, ' ($1)');

  /* Every area, in the order the app shows them. A rule about a license or job that was not entered is named, not printed in full. */
  function consequences(v, profile, charged = '') {
    const several = v.live.length > 1 ? v.live.length : 0,
      chosen = (profile.boards || []).map(k => (k.startsWith('job:') ? k.slice(4) : 'lic:' + k)),
      mine = M.forClient(v.consequences, profile);
    return [
      ...(mine.length
        ? [
            '## For this defendant' + (charged && ', ' + charged),
            '',
            ...mine.map(k => `- **${safe(k.label)}:** ${STATUS[k.status]}. ${dot(safe(k.headline))}`),
            '',
          ]
        : []),
      '## If convicted' + (charged && ' ' + charged),
      '',
      ...M.byArea(v.consequences, profile).flatMap(a => {
        const other = m =>
            (m.rule.subject.startsWith('lic:') || JOBS.includes(m.rule.subject)) && !chosen.includes(m.rule.subject),
          own = a.list.filter(m => !other(m)),
          near = own.filter(m => !m.general),
          wide = own.filter(m => m.general),
          boards = new Map();
        a.list
          .filter(m => other(m) && m.rule.subject.startsWith('lic:'))
          .forEach(m => {
            const name = M.boardName(m.rule.subject.slice(4)),
              k = m.rule.title.split(name).join('the board') + '|' + m.status;
            boards.set(k, [...(boards.get(k) || []), [name, m]]);
          });
        const jobs = a.list.filter(m => other(m) && !m.rule.subject.startsWith('lic:'));
        return [
          `### ${a.label}`,
          '',
          `**${STATUS[a.status]}.** ${dot(safe(a.headline))}`,
          '',
          ...near.flatMap(m => full(m, several)),
          near.length ? '' : null,
          wide.length ? `Listed for many convictions: ${wide.map(m => brief(m, several)).join('; ')}.\n` : null,
          boards.size
            ? `Boards with a rule on ${several ? 'these charges' : 'this charge'}: ${[...boards.values()]
                .map(
                  l =>
                    `${link(l[0][1].rule.title, ruleUrl(l[0][1].rule.id))} (${STATUS[l[0][1].status]}): ${safe(
                      l.map(q => q[0]).join(', '),
                    )}`,
                )
                .join('; ')}.\n`
            : null,
          jobs.length
            ? `Other licenses and jobs: ${jobs
                .map(m => `${safe(A.SUBJECTS[m.rule.subject] || m.rule.subject)}: ${brief(m, several)}`)
                .join('; ')}.\n`
            : null,
        ].filter(t => t !== null);
      }),
    ];
  }

  /* The original charges beside the offer. */
  function offer(state) {
    const x = M.compareView(state),
      cell = q => safe(q.one !== undefined ? q.one : `${q.concurrent} concurrent; ${q.consecutive} consecutive`),
      some = (name, l) => (l.length ? [`- ${name}: ${dot(safe(l.join('; ')))}`] : []);
    return [
      '## What the offer changes',
      '',
      '| Figure | As charged | Offer |',
      '| --- | --- | --- |',
      ...x.figures.map(f => `| ${f.label} | ${cell(f.a)} | ${cell(f.b)} |`),
      '',
      ...M.assumedBeside(x.a, x.b).flatMap(([side, words]) => [(side && `${side}: `) + safe(words), '']),
      ...x.limits.map(t => safe(t) + '\n'),
      ...x.moved.flatMap(m => [
        `### Changes: ${m.label}`,
        '',
        `| ${x.heads[0]} | ${x.heads[1]} |`,
        '| --- | --- |',
        `| ${[m.a, m.b]
          .map(q =>
            q.status !== 'none'
              ? `${STATUS[q.status]}. ${safe(q.headline)}`
              : q.headline === M.NO_RULE
              ? q.headline
              : 'None found',
          )
          .join(' | ')} |`,
        '',
        ...some('Not listed with the offer', m.gone),
        ...some('Still applies with the offer', m.still),
        ...some('Can still apply with the offer', m.may),
        ...some('Listed only with the offer', m.added),
        ...some('Label changes', m.turned),
        ...some('Number changes', m.counted),
        '',
      ]),
      ...(x.stays.length
        ? [
            `### ${safe(M.STAYS_HEAD)}`,
            '',
            ...x.stays.map(t => `- **${safe(t.title)}.** ${dot(safe(t.text))}${t.cite ? ` (${safe(t.cite)})` : ''}`),
            '',
          ]
        : []),
      x.close ? safe(x.close) + '\n' : '',
    ];
  }

  /* The statutes a reader is sent to have to be ones the app itself names for that case, so a slip in the list is caught here. */
  const pointers = (c, md, v) => {
    const have = [
        md.split(TO_CHECK)[1].split('\n').slice(1).join('\n'),
        ...v.consequences.flatMap(m => m.rule.authority.map(a => a.cite)),
      ]
        .join('\n')
        .replace(/[–—]/g, '-'),
      bare = c.look.match(/(?:§§? ?|, | and )(\d[\d.]*(?:-\d+)?[a-z]?(?:\(\d+\)(?=\())?)/g) || [];
    return bare
      .map(t => t.replace(/^(?:§§? ?|, | and )/, '').replace(/\.$/, ''))
      .filter(t => /\d{3}/.test(t) && !have.includes(t) && !(c.unnamed || []).includes(t));
  };
  const lostAll = [];
  const out = cases.map(c => {
    const state = stateOf(c),
      v = M.caseView(state, 'charged'),
      w = state.offer && M.caseView(state, 'offer'),
      several = v.live.length > 1,
      offered = w && w.live.length > 1,
      charged = w ? 'as charged' : '',
      answer = [
        ...v.live.flatMap(x => oneCharge(x, several ? `Charge ${x.id}: ` : '', several ? [] : v.notes, scoreGiven(c))),
        ...totals(v),
        ...(w
          ? [
              ...w.live.flatMap(x =>
                oneCharge(
                  x,
                  offered ? `The offer, charge ${x.id}: ` : 'The offer: ',
                  offered ? [] : w.notes,
                  scoreGiven(c),
                ),
              ),
              ...offer(state),
            ]
          : []),
        ...consequences(v, state.profile, charged),
      ],
      body = [
        `# ${safe(c.title)}`,
        '',
        'A worked example with made-up facts. Everything after the first list is the app’s own answer, printed as the app gives it. Check it; do not take it as right.',
        '',
        `- **Facts:** ${safe(c.facts)}`,
        `- **Prior record score:** ${c.prs}${
          scoreGiven(c)
            ? `, ${GIVEN}. The earlier convictions, their dates and groups, what is left out and any lapse are not listed. Check a real score before using it.`
            : ''
        }`,
        `- **About the defendant:** ${safe(about(state.profile))}`,
        `- **To see it in the app:** ${[
          ...steps(c.charges, 'on Charges, '),
          `add ${several ? 'each charge' : 'it'} to the case`,
          `in Case, set the prior record score to ${c.prs}`,
          Object.keys(state.profile).length && 'enter the details under About the defendant',
          c.history &&
            `under Dates and earlier convictions, ${
              c.dates ? `enter ${spell(c.dates.offense)} as the day of the offense and ` : ''
            }${earlier(c)}`,
          c.oneEvent && oneTap(c),
          c.offer && `choose Compare with an offer and make the offer one charge: ${steps(c.offer, '')[0]}`,
        ]
          .filter(Boolean)
          .join('; ')}.`,
        `- **${TO_CHECK}** ${safe(c.look)}`,
        ...(ACT36.names.test(answer.join('\n')) ? [`- ${ACT36.text}`] : []),
        ...(c.more ? [`- ${c.more}`] : []),
        '',
        ...answer,
      ];
    const md =
        body
          .join('\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim() + '\n',
      lost = pointers(c, md, v);
    if (lost.length) lostAll.push(`${c.id}: ${lost.join(', ')}`);
    return { ...c, md, v, w, state };
  });

  if (lostAll.length)
    throw new Error('A worked example points to a section the app does not name. ' + lostAll.join(' | '));

  /* Every figure on one page. */
  const cells = (c, x, name) =>
    [
      name,
      safe(M.fullName(x)) + ', ' + safe(M.nameOf(x.row)),
      safe(M.gradeText(x.row.grade)),
      safe(x.row.ogs),
      x.prs,
      x.range ? safe(x.range.words) + (x.range.rc && !x.noRc ? ' or RC' : '') : safe(M.needs(x)),
      safe(x.mit || 'None') + ' / ' + safe(x.agg || 'None'),
      safe(x.maxFull),
      cautioned(x.min),
      safe(x.fine),
    ].join(' | ');
  const figures = [
    '| Example | Charge | Grade | Gravity score | Prior record score | Standard range | Mitigated / aggravated | Maximum | Mandatory minimum | Fine |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...out.flatMap(c => [
      ...c.v.live.map(
        (x, i) =>
          `| ${cells(
            c,
            x,
            link(c.title, `@/review/cases/${c.id}/`) + (c.v.live.length > 1 ? `, charge ${x.id}` : ''),
          )} |`,
      ),
      ...(c.w ? c.w.live.map(x => `| ${cells(c, x, link(c.title, `@/review/cases/${c.id}/`) + ', the offer')} |`) : []),
    ]),
  ].join('\n');
  SHORT = inTable(figures);
  const areas = [
    `| Example | ${AREAS.map(a => a.label).join(' | ')} |`,
    `| --- | ${AREAS.map(() => '---').join(' | ')} |`,
    ...out.map(
      c =>
        `| ${link(c.title, `@/review/cases/${c.id}/`)} | ${M.byArea(c.v.consequences, c.state.profile)
          .map(a => STATUS[a.status])
          .join(' | ')} |`,
    ),
  ].join('\n');
  return { pages: out, figures, areas };
}

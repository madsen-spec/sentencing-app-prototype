/* Every rule in the app, written out for a reader: what it says, when it applies, how far it reaches and what it rests on. Two more pages list the same rules: the ones to check first, and all of them with one line each. */
import { ACT36 } from '../../web/site/cases.mjs';
import { link, safe } from '../markdown.mjs';

const MOST = 50000,
  dot = s => String(s).replace(/(?<![.”])$/, '.');
/* Section numbers in the order a code prints them: 780-113 after 780-112, 9718.1 after 9718. */
const byNumber = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const TRY = {
  yes: 'the same rule applies.',
  no: 'the rule does not apply.',
  depends: 'confirm that the rule reaches it.',
};
/* An answer the app asks for that turns Depends into Applies. */
const MET = {
  family:
    'where the charge says that the victim is a family or household member, the app shows this rule as Applies. For an attempt, a solicitation or a conspiracy it stays Depends.',
  cdl: 'where the user says that the person is a commercial driver, the app shows this rule as Applies.',
  bank: 'for a person who works at a bank, the app asks about written consent from the FDIC, the day of release and the age at the offense. It prints the day the bar ends from the days entered. With consent it leaves the rule out.',
  'bank-program':
    'for a person who works at a bank, the app asks about written consent from the FDIC. With consent it leaves the rule out.',
  auction:
    'for an auctioneer, the app asks if the conviction comes during the license term, if a certified record is filed and, for an attempt, a solicitation or a conspiracy, which one it is. An answer that takes the case out of § 26(a) leaves the rule out, and the app says why. For an offense that § 26(a) does not name, the card stays a review card and says what the filing answer leaves open.',
  care: 'for a person who works in health or elder care, the app asks if the offense involved neglect or abuse of a patient in the delivery of health care, and on how many earlier occasions there was a conviction on any mandatory ground. Without that link it leaves the rule out. With it, the charge keeps its own line, whatever another charge brings.',
  exclusion:
    'for a person who works in health or elder care, the app asks on how many earlier occasions there was a conviction on any mandatory ground. The answer sets the least time of the exclusion.',
  'without-verdict':
    'the app asks if probation without verdict is being considered. Then it asks about the plea, the proof of drug dependency, earlier convictions, earlier ARD, separate episodes, juvenile adjudications, a pending charge under clause (14), (30) or (37), and earlier use. An answer that closes the route makes the rule say so, with the reason. With every answer in favor it says that the court may consider it, and never that the person will get it.',
  'drug-act':
    'where an offense covers several kinds of conduct, the app asks what the conviction rests on and, for an attempt, a solicitation or a conspiracy, which one it is. The answer decides which of the rules on federal benefits is shown.',
  'drug-sentence':
    'where the law allows 5 years or more on the count, the app asks for the minimum and the maximum sentence that is agreed or ordered on it, in months. With both under the limits the condition names them, and every other condition stays. With one at or over a limit another entry takes this one’s place. A blank settles nothing.',
  'drug-sentence-over':
    'shown only after the user enters a minimum of 30 months or more, or a maximum of 60 months or more, for the count.',
  'one-year':
    'for a person who is not a citizen, the app asks for the longest term the judge orders on the count, in months. Twelve or more keeps the rule as Depends, because the elements stay a question. Less than 12 leaves the rule out, and the app says why. The most the law allows and the guideline range are never taken for that term.',
  loss: 'for a person who is not a citizen, the app asks for the loss of all victims on the count. More than $10,000 keeps the rule as Depends, because the elements and the proof stay questions. $10,000 or less leaves it out with the reason, unless the fraud counts of the case could pass $10,000 together.',
  device:
    'for a person who is not a citizen, the app asks for the longest term the judge orders on the count and for the loss of all victims. Each answer takes away only the grounds that it closes. The rule is left out when no ground remains.',
  petty:
    'for a person who is not a citizen, the app asks for the longest term the judge orders on the count and compares it with the six-month limit.',
};
/* The words with which a rule or its notes say that a question is open. */
const OPEN =
  /not settled|unsettled|undecided|not been decided|has not decided|open (legal )?question|courts (are|have) (split|divided)|no decision|no (published |precedential |controlling |appellate |Pennsylvania )*(decision|case|authority)[^.]* (was |were )?found/i;
/* How many rules the short list holds, how many each area has at least, and how many lines make a rule's reach a reason. */
const FIRST = { all: 30, area: 3, wide: 500 };

/* Which lines of the listing bring each rule, one charge at a time. */
export function reachOf(M, rules) {
  const lines = M.getIndex().list.filter(e => !e.removed),
    reach = new Map(rules.map(r => [r.id, []]));
  for (const e of lines)
    M.charge({ uid: 'r', spec: { offense: e.id }, facts: M.blankFactsOf(), own: null }, null).consequences.forEach(m =>
      reach.get(m.rule.id).push(e),
    );
  return { lines, reach };
}

export function makeRules({ M, A, rules, ruleFiles, boards, longDate }) {
  const { AREAS, SUBJECTS, STATUS, areaOf } = A,
    { lines, reach } = reachOf(M, rules),
    number = n => n.toLocaleString('en-US'),
    inWords = n =>
      ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || number(n),
    isBoard = r => r.subject.startsWith('lic:'),
    boardOf = r => (isBoard(r) ? r.board || M.boardName(r.subject.slice(4)) : ''),
    checked = ruleFiles.map(f => f.checked).sort()[0];
  const extent = r => {
    const l = reach.get(r.id);
    if (r.beside) return 'Shown only when a certain other charge is in the same case.';
    if (!l.length)
      return r.match.every(c => c.inchoate)
        ? 'Shown only for an attempt, a solicitation or a conspiracy.'
        : r.match.every(c => c.family)
        ? 'Shown only where the charge says that the victim is a family or household member.'
        : 'No line of the listing brings it by itself.';
    const by = new Map();
    l.forEach(e => {
      const [, title, section] = /^(.+?) §+ ?([\d.]+(?:-[\d.]+)?[a-z]?)/i.exec(e.cite) || [0, e.cite, ''];
      if (!by.has(title)) by.set(title, new Map());
      by.get(title).set(section, (by.get(title).get(section) || 0) + 1);
    });
    const sections = [...by.values()].reduce((n, x) => n + x.size, 0),
      head = `${number(l.length)} of the ${number(lines.length)} lines in the listing, under ${number(
        sections,
      )} section${sections === 1 ? '' : 's'}`;
    return sections > 40
      ? head + '.'
      : `${head}: ${[...by]
          .map(
            ([title, x]) =>
              `${safe(title)} ${x.size > 1 ? '§§' : '§'} ${[...x]
                .sort((a, b) => byNumber(a[0], b[0]))
                .map(([s, n]) => safe(s) + (n > 1 ? ` (${n} lines)` : ''))
                .join(', ')}`,
          )
          .join('; ')}.`;
  };
  /* The official site for federal regulations can turn automated readers away, so each of its links gets a second one. */
  const source = a => {
    const [, title, section] =
      /^https:\/\/www\.ecfr\.gov\/current\/title-(\d+)\/section-([\d.]+)$/.exec(a.url || '') || [];
    return (
      link(a.cite, a.url) +
      (title ? ` (${link('unofficial copy', `https://www.law.cornell.edu/cfr/text/${title}/${section}`)})` : '') +
      (a.weight === 'binding' ? '' : ` (${a.weight || 'weight not stated'})`) +
      (a.read ? '' : ' (not opened)')
    );
  };
  /* What differs from board to board. Boards for which it is the same stand on one line. */
  const byBoard = (l, tell) => {
    const same = new Map();
    l.forEach((x, i) => {
      const t = tell(x, i).filter(Boolean).join(' ');
      same.set(t, [...(same.get(t) || []), `${safe(boardOf(x))} (\`${x.id}\`)`]);
    });
    return [...same]
      .sort((a, b) => a[0].startsWith('no other') - b[0].startsWith('no other'))
      .map(([t, who]) => `  - ${who.join('; ')}: ${t}`)
      .join('\n');
  };
  /* One rule, or one that several boards share. */
  const write = l => {
    const r = l[0],
      shared = l.length > 1,
      reaches = l.map(extent),
      rests = l.map(x => x.authority.map(source)),
      common = rests[0].filter(t => rests.every(x => x.includes(t))),
      oneReach = reaches.every(t => t === reaches[0]),
      oneRest = rests.every(x => x.length === common.length),
      apart = !oneReach || !oneRest;
    return [
      `### ${safe(r.title)} {#${r.id}}`,
      '',
      `**${STATUS[r.status]}.** ${safe(r.text)}`,
      '',
      ...[
        shared &&
          (apart
            ? `- **The same rule for ${l.length} boards.** They are listed at the end of this rule, because their ${
                oneReach ? 'sources differ' : oneRest ? 'reach differs' : 'sources and their reach differ'
              }.`
            : `- **The same rule for ${l.length} boards:** ${safe(l.map(boardOf).join('; '))}.`),
        r.needs &&
          `- **${r.status === 'review' ? 'Also needed' : 'Applies if'}:** ${dot(
            safe(r.needs.replace(/^applies if\s+/i, '')),
          )}`,
        MET[r.metBy] && `- **What the app already asks:** ${MET[r.metBy]}`,
        ...r.bars.map(([k, t]) => `- **${safe(k)}:** ${dot(safe(t))}`),
        r.duration && `- **How long:** ${dot(safe(r.duration))}`,
        r.relief && `- **Relief:** ${dot(safe(r.relief))}`,
        `- **Attempt, solicitation or conspiracy:** ${
          r.beside ? 'the app checks the charges in the case together.' : TRY[r.inchoate]
        }${r.inchoateNote ? ' ' + dot(safe(r.inchoateNote)) : ''}`,
        oneReach && `- **Reach${shared ? ', the same for each board' : ''}:** ${reaches[0]}`,
        r.total &&
          `- **Several charges:** the app also shows this rule when the maximum sentences of the charges, added together, come to more than ${r.total} months.`,
        common.length && `- **Authority${oneRest ? '' : ' for every board'}:** ${common.join('; ')}.`,
        `- **Drafting confidence (not a legal opinion):** ${r.confidence || 'not stated'}.${
          r.note ? ' ' + dot(safe(r.note)) : ''
        }`,
        apart
          ? `- **Board by board, with the rule id:**\n${byBoard(l, (x, i) => [
              !oneRest && (rests[i].filter(t => !common.includes(t)).join('; ') || 'no other source') + '.',
              !oneReach && reaches[i],
            ])}`
          : `- **Rule id${shared ? 's' : ''}:** ${l.map(x => '`' + x.id + '`').join(', ')}`,
      ].filter(Boolean),
      '',
    ].join('\n');
  };

  /* Board rules that say the same thing are printed once, with the boards they cover. */
  function groups(list) {
    const g = new Map();
    list.forEach(r => {
      const k = isBoard(r)
        ? JSON.stringify(
            [
              ...['title', 'text', 'needs', 'duration', 'relief', 'status', 'note', 'confidence'],
              ...['inchoate', 'inchoateNote', 'bars', 'metBy', 'total'],
            ].map(x => r[x] || ''),
          )
        : r.id;
      g.set(k, [...(g.get(k) || []), r]);
    });
    return [...g.values()];
  }
  /* A subject stays on one page where it fits. One that is longer than a page goes on to the next. */
  const inParts = blocks => {
    const parts = [[]];
    let size = 0;
    const turn = () => {
      parts.push([]);
      size = 0;
    };
    for (const [name, items] of blocks) {
      const all = items.reduce((n, x) => n + x.text.length, 0);
      if (size && size + all > MOST && all <= MOST) turn();
      let b = null,
        begun = '';
      for (const x of items) {
        if (size && size + x.text.length > MOST) {
          turn();
          b = null;
        }
        if (!b) parts[parts.length - 1].push((b = { name, head: `## ${safe(name)}${begun}`, items: [] }));
        begun = ' (continued)';
        b.items.push(x);
        size += x.text.length;
      }
    }
    return parts;
  };
  /* The pages of one text, each with links to its other parts. */
  const pagesOf = (at, label, blocks, intro) =>
    inParts(blocks).map((p, i, all) => {
      const texts = p.map(b => `${b.head}\n\n${b.items.map(x => x.text).join('\n')}`).join('\n\n'),
        title = label + (all.length > 1 ? `, part ${i + 1} of ${all.length}` : '');
      return {
        id: at + (i ? '-' + (i + 1) : ''),
        title,
        count: p.flatMap(b => b.items.flatMap(x => x.rules)).length,
        subjects: p.map(b => b.name),
        rules: p.flatMap(b => b.items.map(x => x.rules)),
        md: [
          `# ${title}`,
          intro(texts),
          all.length > 1 &&
            all
              .map((_, n) =>
                n === i
                  ? `Part ${n + 1} (this page)`
                  : link(`Part ${n + 1}`, `@/review/rules/${at}${n ? '-' + (n + 1) : ''}/`),
              )
              .join(' · '),
          texts,
          '',
        ]
          .filter(t => t !== false)
          .join('\n\n')
          .replace(/\n{3,}/g, '\n\n'),
      };
    });

  const where = new Map(),
    printed = [],
    areaPages = AREAS.flatMap(area => {
      const by = new Map();
      /* One board's own rules follow the ones that many boards share. */
      groups(rules.filter(r => areaOf(r) === area.id))
        .sort((a, b) => (b.length > 1) - (a.length > 1))
        .forEach(l => {
          const [r] = l,
            name = l.length > 1 ? 'Rules that several boards share' : boardOf(r) || SUBJECTS[r.subject] || r.subject;
          printed.push({ area, l });
          by.set(name, [...(by.get(name) || []), { text: write(l), rules: l }]);
        });
      return pagesOf(area.id, area.label, by, texts =>
        [
          `These are the app’s own rules in this area, with the status, the reach and the sources of each. ${link(
            'How to read them',
            '@/review/rules/',
          )}.`,
          area.id === 'driving' && ACT36.names.test(texts) && ACT36.text,
        ]
          .filter(Boolean)
          .join('\n\n'),
      );
    });
  areaPages.forEach(p => p.rules.forEach(l => l.forEach(r => where.set(r.id, `@/review/rules/${p.id}/#${l[0].id}`))));
  const missing = rules.filter(r => !where.has(r.id));
  if (missing.length) throw new Error('Rules with no page: ' + missing.map(r => r.id));
  /* The title with its link. A rule of one board, or one that several share, says so. */
  const named = l =>
      link(l[0].title, where.get(l[0].id)) +
      (l.length > 1 ? ` (the same rule for ${l.length} boards)` : isBoard(l[0]) ? ` (${safe(boardOf(l[0]))})` : ''),
    /* One line for each rule, by area. */
    listPages = pagesOf(
      'list',
      'Every rule in one list',
      AREAS.map(a => [
        a.label,
        printed
          .filter(x => x.area === a)
          .map(({ l }) => ({
            text: `- **${STATUS[l[0].status]}.** ${named(l)}`,
            rules: l,
          })),
      ]),
      () =>
        `One line for each rule, by area: its status and its title, with a link to the full rule. The last part of each link is the rule id. ${link(
          'How to read the rules',
          '@/review/rules/',
        )}.`,
    );

  /* The rules to check first. Each reason counts once. */
  const year = +checked.slice(0, 4),
    late = new RegExp(`\\([^()]*\\b(${year - 1}|${year})\\)|\\b(${year - 1}|${year}) PA `),
    ranked = printed
      .map(({ area, l }) => {
        const [r] = l,
          n = reach.get(r.id).length,
          fresh = r.authority.filter(a => / v\. |In re |Matter of /.test(a.cite) && late.test(a.cite)),
          shut = r.authority.filter(a => !a.read);
        return {
          area,
          l,
          n,
          why: [
            r.status === 'review' && '',
            r.confidence !== 'high' &&
              (r.confidence ? `${r.confidence} drafting confidence` : 'drafting confidence not stated'),
            OPEN.test([r.text, r.needs, r.note, r.relief, r.inchoateNote].join(' ')) && 'an open question',
            fresh.length &&
              `rests on ${fresh.length > 1 ? 'decisions' : 'a decision'} of ${year - 1} or ${year} (${fresh
                .map(source)
                .join('; ')})`,
            shut.length && `a source that was not opened (${shut.map(a => link(a.cite, a.url)).join('; ')})`,
            n >= FIRST.wide && `reaches ${number(n)} lines`,
          ].filter(t => typeof t === 'string'),
        };
      })
      .sort((a, b) => b.why.length - a.why.length || b.n - a.n)
      .filter((x, i, all) => all.findIndex(y => y.area === x.area && y.l[0].title === x.l[0].title) === i),
    base = AREAS.flatMap(a => ranked.filter(x => x.area === a).slice(0, FIRST.area)),
    first = [...base, ...ranked.filter(x => !base.includes(x)).slice(0, FIRST.all - base.length)],
    firstPage = {
      id: 'check',
      title: 'Rules to check first',
      count: first.length,
      subjects: [],
      md: [
        '# Rules to check first',
        `These ${
          first.length
        } rules are for a reader who can check only some of them. Code chose them. For each rule it counted the reasons below, and it took the rules with the most, at least ${inWords(
          FIRST.area,
        )} from each area. A rule that is not here has not been cleared.`,
        [
          '- The rule is marked Review.',
          '- Its drafting confidence is not high.',
          '- Its text or its notes say that a question is open, or that no decision was found.',
          `- It rests on a decision of ${year - 1} or ${year}.`,
          rules.some(r => r.authority.some(a => !a.read)) && '- One of its sources was not opened.',
          `- It reaches ${FIRST.wide} or more of the ${number(lines.length)} lines in the listing.`,
        ]
          .filter(Boolean)
          .join('\n'),
        ...AREAS.map(
          a =>
            `## ${a.label}\n\n${first
              .filter(x => x.area === a)
              .map(
                x =>
                  `- **${STATUS[x.l[0].status]}.** ${named(x.l)}. Why: ${x.why
                    .map(t => t || 'its status')
                    .join('; ')}.`,
              )
              .join('\n')}`,
        ),
        `${link('How to read the rules', '@/review/rules/')} · ${link(
          'Every rule in one list',
          '@/review/rules/list/',
        )}`,
        '',
      ].join('\n\n'),
    },
    pages = [firstPage, ...areaPages, ...listPages];

  const tally = (l, k, v) => l.filter(r => (r[k] || 'not stated') === v).length,
    authority = rules.flatMap(r => r.authority),
    counts = {
      rules: rules.length,
      headings: printed.length,
      lines: lines.length,
      boards: boards.length,
      authority: authority.length,
      sources: new Set(authority.map(a => a.url)).size,
      binding: authority.filter(a => a.weight === 'binding').length,
      agency: authority.filter(a => a.weight === 'agency').length,
      persuasive: authority.filter(a => a.weight === 'persuasive').length,
      unread: authority.filter(a => !a.read).length,
      high: tally(rules, 'confidence', 'high'),
      medium: tally(rules, 'confidence', 'medium'),
      other: rules.filter(r => !['high', 'medium'].includes(r.confidence)).length,
      notes: rules.filter(r => r.note).length,
      checked: longDate(checked),
    };
  /* What an area leaves out is written in its rule file. An area without a file of its own has to be named in one. */
  const leftOut = AREAS.map(a => {
    const f = ruleFiles.find(x => x.area === a.id);
    return f
      ? `- **${a.label}.** ${safe(f.coverage)}`
      : ruleFiles.some(x => x.coverage.toLowerCase().includes(a.label.toLowerCase()))
      ? ''
      : `- **${a.label}.** What this area leaves out has not been written down yet.`;
  }).filter(Boolean);
  const index = [
    '# The rules',
    '',
    `The app holds ${number(counts.rules)} rules on what follows a conviction, in ${inWords(
      AREAS.length,
    )} areas. Each is on the pages below in the app’s own words, with its status, its reach and its sources. An AI tool drafted them. No attorney has approved them.`,
    '',
    `A rule shared by several boards is printed once, with every id under it. The ${number(
      counts.rules,
    )} rules appear under ${number(counts.headings)} headings.`,
    '',
    `- ${link('Rules to check first', '@/review/rules/check/')}: ${
      first.length
    } rules, chosen by code, with the reasons.`,
    `- ${link('Every rule in one list', '@/review/rules/list/')}: the status and the title of each, with a link.`,
    '',
    '| Area | Pages | Rules | Applies | Depends | Review |',
    '| --- | --- | --- | --- | --- | --- |',
    ...AREAS.map(a => {
      const l = rules.filter(r => areaOf(r) === a.id);
      return `| ${a.label} | ${areaPages
        .filter(p => p.id.replace(/-\d+$/, '') === a.id)
        .map((p, i, all) => link(all.length > 1 ? `Part ${i + 1}` : 'Read', `@/review/rules/${p.id}/`))
        .join(', ')} | ${l.length} | ${['yes', 'depends', 'review'].map(s => tally(l, 'status', s)).join(' | ')} |`;
    }),
    '',
    '## How to read a rule',
    '',
    '- **Applies** means the rule follows from the conviction itself. **Depends** means it turns on a fact, which the rule names. **Review** means the law is unsettled, or the charge alone cannot answer the question.',
    '- Some rules turn on the maximum sentence. Where the maximum for a charge is itself unsettled, the app shows such a rule as Depends on that charge, even if it is marked Applies here.',
    ...(rules.some(r => MET[r.metBy])
      ? [
          '- Some rules turn on something the app already asks, such as whether the victim is a family or household member. The answer can turn Depends into Applies, leave the rule out or fix how long it lasts. The rule then has a line that begins “What the app already asks.”',
        ]
      : []),
    `- **Reach** is how many of the listing’s ${number(
      counts.lines,
    )} charge lines trigger the rule when that charge stands alone. The number after a section is how many of its lines do.`,
    `- **Authority** links to the source. It is binding unless a word after it says otherwise. Of ${number(
      counts.authority,
    )} entries, ${number(counts.binding)} are binding, ${counts.agency} are from an agency and ${
      counts.persuasive
    } are persuasive only.`,
    `- ${
      counts.unread
        ? `All but ${inWords(
            counts.unread,
          )} of those entries were opened and read while the rules were drafted, on or before ${
            counts.checked
          }. The other ${counts.unread === 1 ? 'one is' : inWords(counts.unread) + ' are'} marked “not opened.”`
        : `Those entries were opened and read while the rules were drafted, nearly all of them on or before ${counts.checked}.`
    } No attorney has repeated that check. No citator was run on the decisions.`,
    '- The official site for federal regulations, ecfr.gov, may turn automated readers away. The “unofficial copy” after such a link is the same section at law.cornell.edu. That address is made from the section number and was not opened.',
    `- **Drafting confidence** is the AI tool’s own estimate of how sure a rule is: ${counts.high} high, ${counts.medium} medium, ${counts.other} lower or not stated. It is not a legal opinion, and no attorney has approved it. The words after it are drafting notes: what was read, what was not found and what is still open.`,
    '- **Rule id** is the name to use when you report a problem.',
    '',
    '## What each area leaves out',
    '',
    ...leftOut,
    '',
  ].join('\n');
  return { pages, index, urlOf: id => where.get(id), counts, reach, lines };
}

/* The known changes in the law of rules/changes.json, as tools/review-sheet.mjs, tools/decisions.mjs and tools/versions.mjs print them for the attorney. It only reads. Nothing here approves anything. */
import fs from 'node:fs';
import { esc } from './duties.mjs';
import { dayWords } from '../src/engine/calendar.mjs';
import { startOf } from '../src/engine/currency.mjs';
export const tableOf = (root = process.cwd()) => JSON.parse(fs.readFileSync(`${root}/rules/changes.json`, 'utf8'));

export const DAY_OF = {
  offense: 'the day of the offense',
  hearing: 'the day of the plea hearing',
  plea: 'the day of the plea or verdict',
  sentencing: 'the day of sentencing',
  license: 'the day of the license step',
  release: 'the day of release',
  filing: 'the day of the filing',
  program: 'the day of acceptance into the program',
  suspicion: 'the day of the suspicion',
  now: 'the day on which it is applied',
};
const HELD = {
  both: 'This copy holds the law on both sides of that day.',
  after: 'This copy holds only the later law. For an earlier day it gives no definitive result.',
  before: 'This copy holds only the earlier law. From that day on it gives no definitive result.',
  none: 'This copy holds neither text. It says so.',
};
const day = c => startOf(c) + (c.until && !c.or && c.until !== c.date ? ` to ${dayWords(c.until)}` : '');
/* “November 20, 2027, by the day of the license step: Ignition interlock before the license comes back.” */
export const changeLine = c =>
  `${day(c)}, by ${DAY_OF[c.event]}: ${c.title}. ${HELD[c.held]}${c.until ? ' The start itself is in doubt.' : ''}`;
export const changesFor = (table, id) => table.changes.filter(c => c.rules.includes(id));

/* The law a rule rests on, read from its citations. An interstate compact counts as state law, because an act of the Commonwealth adopts it. */
const FEDERAL =
    /U\.S\.C\.|C\.F\.R\.|\bU\.S\. \d|F\.[234](?:d|th)|I&N Dec\.|Fed\. Reg\.|S\. Ct\.|Pub\. L\.|\b3d Cir\.|U\.S\.S\.G\.|DoD|\bU\.S\. Const|Form I-|BOP|HUD|USCIS|DHS|FMCSA|ATF\b/,
  STATE = /\bPa\.|P\.S\. §|PA Super|A\.[23]d|Pa\. Code|Pa\.C\.S\.|Compact|PennDOT|Pennsylvania/;
export function lawOf(r) {
  const cites = (r.authority || []).map(a => `${a.cite} ${a.url || ''}`).join(' | '),
    f = FEDERAL.test(cites),
    s = STATE.test(cites);
  return f && s ? 'Pennsylvania and federal' : f ? 'Federal' : s ? 'Pennsylvania' : '';
}

/* How far the federal sources of a rule had been published when they were read: the earliest of their days, or nothing. */
export const throughOf = (table, r) =>
  table.sources
    .filter(s => s.federal && (r.authority || []).some(a => new RegExp(s.find).test(a.cite)))
    .map(s => s.day)
    .sort()[0] || '';

/* ---- the sheet for the attorney ---- */
const link = a => (a.url ? `<a href="${esc(a.url)}">${esc(a.cite)}</a>` : esc(a.cite)),
  authority = l => l.map(a => `${link(a)}${a.status === 'in force' ? '' : ` (${esc(a.status)})`}`).join('<br>');
/* The rows of one rule's card: its own status and version, the law it rests on, the day of the check, the changes that reach it and the tests that name it. */
export function statusRows(rs, { status, version, checked, table, tests }) {
  const r = rs[0],
    changes = [...new Map(rs.flatMap(x => changesFor(table, x.id)).map(c => [c.id, c])).values()],
    named = [...new Set(rs.flatMap(x => tests[x.id] || []).map(t => t.name))].filter(n => n !== 'outside the tests'),
    through = throughOf(table, r);
  return `<dt>Status</dt><dd>${
    rs.length === 1
      ? esc(status(r.id))
      : rs.every(x => /^Draft, version \w+\.$/.test(status(x.id)))
      ? `Draft, versions ${esc(rs.map(x => version(x.id)).join(', '))}.`
      : rs.map(x => `${esc(x.id)}: ${esc(status(x.id))}`).join('<br>')
  }</dd>${lawOf(r) ? `<dt>Law</dt><dd>${lawOf(r)}</dd>` : ''}<dt>Checked</dt><dd>${esc(
    dayWords(checked),
  )}, against the sources named here.${
    through ? ` Federal text as published through ${esc(dayWords(through))}.` : ''
  } No attorney has reviewed it.</dd>${
    changes.length
      ? `<dt>Changes</dt><dd>${changes
          .map(c => `<a href="#change-${esc(c.id)}">${esc(day(c))}</a>, by ${DAY_OF[c.event]}: ${esc(c.title)}`)
          .join('<br>')}</dd>`
      : ''
  }<dt>Tests</dt><dd>${
    named.length
      ? esc(named.slice(0, 2).join('; ')) + (named.length > 2 ? `; and ${named.length - 2} more` : '') + '.'
      : 'None names it. The tests that read every rule cover it.'
  }</dd>`;
}
/* The table itself, by its first days, with what is not settled and what could not be opened. at: the card on which a rule stands. Several rules can share one. */
export function changesHtml(table, titleOf, at = id => id) {
  const named = ids => {
    const cards = new Map();
    ids.forEach(id => cards.set(at(id), [...(cards.get(at(id)) || []), id]));
    return [...cards].map(
      ([a, l]) => `<a href="#${esc(a)}">${esc(titleOf(l[0]))}</a>${l.length > 1 ? ` (${l.length} rules)` : ''}`,
    );
  };
  const reach = c =>
      [
        c.lines.length &&
          (c.lines[0] === '*' ? 'every line' : `lines ${c.lines.map(l => l.replace(/L0*(\d)/g, '$1')).join(', ')}`),
        c.rules.length && named(c.rules).join('; '),
      ]
        .filter(Boolean)
        .join('; ') || 'No output of this app.',
    /* The words on a start day that is not in doubt say where it comes from, and leave nothing open. */
    open = c => [c.until && c.why, ...Object.values(c.open || {}), ...Object.values(c.later || {})].filter(Boolean),
    list = [...table.changes].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return `<section id="changes"><h2>Dates and changes in the law <small>${
    list.length
  } entries</small></h2><p>These are the changes since January 1, 2024 that this copy knows and that touch the app. The list does not claim to be complete. Each entry names the day that decides. A page that was posted later is not a change in the law, and the day of a posting decides nothing. Nobody has approved these entries.</p>${list
    .map(
      c =>
        `<article id="change-${esc(
          c.id,
        )}"><label class="ok"><input type="checkbox"><span>Approve</span></label><div><h4>${esc(c.title)} <em class="${
          c.held === 'both' ? 'review' : 'depends'
        }">${esc(day(c))}</em></h4><p>${esc(c.what)}</p>${c.why && !c.until ? `<p>${esc(c.why)}</p>` : ''}${open(c)
          .map(t => `<p class="q"><b>Open:</b> ${esc(t)}</p>`)
          .join('')}<dl><dt>Decided by</dt><dd>${esc(
          DAY_OF[c.event].replace(/^the/, 'The'),
        )}</dd><dt>This copy</dt><dd>${esc(HELD[c.held])}</dd><dt>Reaches</dt><dd>${reach(
          c,
        )}</dd><dt>Authority</dt><dd>${authority(c.authority)}</dd><dt>Read</dt><dd>${esc(
          dayWords(c.verified.on),
        )}. ${esc(c.verified.by)}</dd><dt>Test</dt><dd>${esc(c.test)}</dd></dl><p class="id">${esc(
          c.id,
        )}</p></div></article>`,
    )
    .join('')}<h3>Decisions and drafts that are not settled</h3><div class="item one"><div><ul>${table.authorities
    .map(a => `<li>${link(a)}: <b>${esc(a.status)}</b>, ${esc(dayWords(a.on))}. ${esc(a.note)}</li>`)
    .join(
      '',
    )}</ul></div></div><h3>How far each source had been published when it was read</h3><div class="item one"><div><ul>${table.sources
    .map(s => `<li>${link({ cite: s.name, url: s.url })}: through ${esc(s.through)}. ${esc(s.note)}</li>`)
    .join(
      '',
    )}</ul></div></div><h3>Pages that run ahead of the law or behind it</h3><div class="item one"><div><ul>${table.postings
    .map(p => `<li>${link({ cite: p.page, url: p.url })} shows ${esc(p.shows)}.</li>`)
    .join('')}</ul></div></div></section>`;
}

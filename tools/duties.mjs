/* The duties of rules/duties.json: the check that tools/rules.mjs runs on them, and the pages that tools/review-sheet.mjs prints for the attorney. */
export const esc = s =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/(§§?) /g, '$1\u00a0');
export const AREAS = [
  ['children', 'Work with children'],
  ['entry', 'Entry to child care'],
  ['care', 'Health and elder care'],
  ['guns', 'Guns'],
  ['orders', 'Protection orders and contempt'],
  ['custody', 'The custody form'],
];
const EACH = ['id', 'area', 'title', 'text', 'to', 'how', 'when', 'short', 'cite', 'authority'],
  /* A duty with roles takes its event and its hours from the engine (engine/duties.mjs). The others say both in words. */
  WITH_ROLES = ['roles', 'hours', 'events'],
  IN_WORDS = ['starts', 'last', 'who'],
  /* The client's words: what each list of sentences is for. */
  SAID = {
    yes: 'When it is due or in force',
    each: 'With more than one event, before their dates',
    conviction: 'While no conviction is entered',
    listing: 'While no listing is entered',
    sooner: 'What can bring the dates forward',
    ask: 'While something has to be asked',
    open: 'While the day is unknown or past',
    ahead: 'Before it begins',
    plea: 'Before the plea',
    counsel: 'While the lawyer decides',
    after: 'After the plea or verdict',
    unsettled: 'After the plea or verdict, while the law is open',
    fact: 'While a fact about the record or the offense is open',
    afterFact: 'After the plea or verdict, while such a fact is open',
    notice: 'After a notice, where no charge brings it',
    over: 'When it has ended',
    civil: 'In a civil petition',
    route: 'While nobody knows how the contempt case was started',
    more: 'What to do',
    temporary: 'What to do under a temporary order',
    afterMore: 'What to do after the plea or verdict',
    civilMore: 'What to do in a civil petition',
  },
  TITLES = ['title', 'both', 'afterTitle', 'civilTitle'],
  LONG = 280;
const blank = x => !x || (typeof x === 'string' && !x.trim()) || (Array.isArray(x) && !x.length);
/* Every rule id that a duty rests on, with the lists of both kinds. */
export const rulesOf = d =>
  Object.values(d.when || {})
    .flat()
    .map(x => (Array.isArray(x) ? x[0] : x));
/* What is wrong with the file, one line each. ruleIds: the ids of all rules, where they are at hand. */
export function problemsOf(duties, client, ruleIds) {
  const seen = new Set(),
    out = [];
  for (const d of duties) {
    const err = m => out.push(`${d.id || 'a duty without an id'}: ${m}`);
    if (seen.has(d.id)) err('is there twice');
    seen.add(d.id);
    if (ruleIds && ruleIds.has(d.id)) err('a rule has the same id');
    for (const k of [...EACH, ...(d.area === 'children' ? WITH_ROLES : IN_WORDS)])
      if (blank(d[k]) && k !== 'authority') err('missing ' + k);
    if (!AREAS.some(([id]) => id === d.area)) err('unknown area');
    /* A contempt case that was started by a civil petition is read with words of its own. */
    for (const [x, where] of [[d, ''], ...(d.civil ? [[d.civil, ' (civil)']] : [])]) {
      if (where)
        for (const k of [...EACH, ...IN_WORDS])
          if (!['id', 'area', 'when'].includes(k) && blank(x[k])) err('missing ' + k + where);
      if ([x.title, x.before].some(t => (t || '').length > 70)) err('title over 70 characters' + where);
      if ((x.text || '').length > 420) err('text over 420 characters' + where);
      if (!Array.isArray(x.authority) || !x.authority.length || x.authority.some(a => !a || !a.cite || !a.url))
        err('authority: each needs a cite and a link' + where);
    }
    if (ruleIds) for (const id of rulesOf(d)) if (!ruleIds.has(id)) err('names ' + id + ', which is not a rule here');
    const p = (client || {})[d.id];
    if (!p) {
      err('no client words');
      continue;
    }
    if (blank(p.title) || blank(p.yes) || !Array.isArray(p.more)) err('client words need a title, yes and more');
    for (const k of Object.keys(p)) if (!TITLES.includes(k) && !SAID[k]) err('client words: unknown key ' + k);
    for (const t of Object.keys(p).flatMap(k => p[k])) {
      if (/§|Pa\.C\.S|U\.S\.C|Pa\.R\.|C\.F\.R/.test(t)) err('client words name a section: ' + t);
      if (/["'\u2014]/.test(t)) err('client words have a straight quote or a long dash: ' + t);
      if (/\bthe (?:person|defendant)\b/i.test(t.replace(/the person who|for the person/gi, '')))
        err('client words speak of the client as someone else: ' + t);
      if (t.length > LONG) err(`client words over ${LONG} characters: ${t}`);
    }
    for (const t of Object.keys(p)
      .filter(k => SAID[k])
      .flatMap(k => p[k]))
      if (!/[.?”]$/.test(t)) err('client words without an end mark: ' + t);
  }
  return out;
}
const links = l =>
  l
    .map(a => (a.url ? `<a href="${esc(a.url)}">${esc(a.cite)}</a>` : esc(a.cite)) + (a.read ? '' : ' (not read)'))
    .join('<br>');
const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
function clientWords(p) {
  if (!p) return 'None yet.';
  return (
    TITLES.filter(k => p[k])
      .map(k => `<b>${esc(p[k])}</b>`)
      .join(' / ') +
    Object.keys(SAID)
      .filter(k => p[k] && p[k].length)
      .map(k => `<br><i>${SAID[k]}:</i> ${esc(p[k].join(' '))}`)
      .join('')
  );
}
const body = (d, p, more) =>
  `<p>${esc(d.text)}</p><dl>${[
    row('Title before a plea', esc(d.before)),
    row('Starts', esc(d.starts || (d.events || []).join(', '))),
    row('Last moment', esc(d.last || (d.hours ? `${d.hours} hours after the event` : ''))),
    row('Who acts', esc(d.who || (d.roles || []).join(', '))),
    row('To whom', esc(d.to)),
    row('What to do, and proof', esc(d.how)),
    row('If it is missed', esc(d.penalty)),
    row('Also', esc(d.after)),
    row('Short report', esc(d.short)),
    row('Client sheet', p === null ? '' : clientWords(p)),
    row('In force', esc(d.version)),
    row('Authority', links(d.authority || [])),
    more,
    row('Note', esc(d.note)),
  ].join('')}</dl>`;
/* One approval covers the whole entry, so what a civil petition changes stands in the same place. */
const card = (d, p, more) =>
  `<article id="duty-${esc(d.id)}"><label class="ok"><input type="checkbox"><span>Approve</span></label><div><h4>${esc(
    d.title,
  )}</h4>${body(d, p, more(d))}${
    d.civil ? `<h4>In a civil petition: ${esc(d.civil.title)}</h4>${body(d.civil, null, '')}` : ''
  }<p class="id">${esc(d.id)}</p></div></article>`;
/* The pages for the attorney: every duty, with its trigger, its last moment, its authority and what the client reads. more: further rows for one duty, such as its status. */
export const dutiesHtml = (duties, client, more = () => '') =>
  `<section id="duties"><h2>What can be due at once <small>${
    duties.length
  } entries</small></h2><p>Nothing here is approved yet. The app shows these under “Do first” on Case, on a charge, and at the head of all three reports, when an answer or an event brings them.</p>${AREAS.map(
    ([id, label]) => [label, duties.filter(d => d.area === id)],
  )
    .filter(([, l]) => l.length)
    .map(([label, l]) => `<h3>${esc(label)}</h3>${l.map(d => card(d, (client || {})[d.id], more)).join('')}`)
    .join('')}</section>`;

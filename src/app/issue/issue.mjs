/* What a report of an issue is, and how it reads when it is shared. No screen and no storage here.
   A report holds what the person wrote and a few facts about this copy of the app. Nothing about a case goes in by itself: the line of the open charge only when the person ticks it. */
export const KINDS = [
  ['figure', 'A figure or a rule looks wrong'],
  ['broken', 'Something does not work'],
  ['scan', 'A complaint was read wrong'],
  ['hard', 'Hard to read, find or use'],
  ['idea', 'An idea or a wish'],
];
/* So that a store that is full of reports never takes the room of the cases. */
export const MOST = 50,
  LONG = 4000;
const nameOf = kind => KINDS.find(k => k[0] === kind)?.[1] || 'What it is about was not chosen';
const tidy = t =>
  String(t ?? '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, LONG);

/* The system and the browser by name and number, without the model of the device or anything else that a browser tells. */
export function systemOf(ua, platform) {
  const n = re => (re.exec(ua) || [])[1]?.replace(/_/g, '.'),
    ios = n(/OS (\d+(?:_\d+)*) like Mac/),
    droid = n(/Android (\d+(?:\.\d+)*)/),
    chrome = n(/Chrom(?:e|ium)\/(\d+)/),
    safari = n(/Version\/(\d+(?:\.\d+)*).*Safari/),
    firefox = n(/Firefox\/(\d+)/),
    on = ios
      ? `iOS ${ios}`
      : droid
      ? `Android ${droid}`
      : /Windows/.test(ua)
      ? 'Windows'
      : /Mac/.test(ua)
      ? 'macOS or iPadOS'
      : '',
    by = chrome ? `Chrome ${chrome}` : firefox ? `Firefox ${firefox}` : safari ? `Safari ${safari}` : '';
  return [
    { ios: 'App for iPhone and iPad', android: 'App for Android' }[platform] || 'Web page',
    on,
    platform === 'ios' ? '' : by,
  ]
    .filter(Boolean)
    .join(', ');
}
/* → a report, or null when nothing was written. */
export function reportOf({ kind, text, expected, charge, facts }, { id, at }) {
  const said = tidy(text);
  if (!said) return null;
  const more = tidy(expected);
  return {
    id,
    at,
    kind: KINDS.some(k => k[0] === kind) ? kind : '',
    text: said,
    ...(more && { expected: more }),
    ...(charge && { charge: String(charge).slice(0, 300) }),
    facts: facts.map(f => String(f).slice(0, 300)).slice(0, 12),
  };
}
export const isReport = r =>
  !!r && typeof r.id === 'string' && typeof r.at === 'string' && typeof r.text === 'string' && Array.isArray(r.facts);
export const dayOf = at => {
  const d = new Date(at);
  return Number.isFinite(d.valueOf())
    ? d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
    : 'day not known';
};
export const titleOf = r => nameOf(r.kind);
/* The whole report as plain text: what the person sees before it leaves is all that leaves. */
export const textOf = r =>
  [
    'Colloquy: report of an issue',
    `${nameOf(r.kind)}. Written ${dayOf(r.at)}.`,
    '',
    'What happened:',
    r.text,
    ...(r.expected ? ['', 'What was expected:', r.expected] : []),
    ...(r.charge ? ['', 'Charge that was open:', r.charge] : []),
    '',
    'This copy of the app:',
    ...r.facts,
  ].join('\n');
/* A letter in two halves, of which the cut at LONG left one, would stop encodeURIComponent. */
const whole = t => Array.from(t, c => (/^[\ud800-\udfff]$/.test(c) ? '' : c)).join('');
/* The same text as an email that waits in the person's own mail app (RFC 6068). The subject says no more than what the report is about. most: the longest link that surely opens. → '' for a report that is longer. */
export function mailOf(r, to, most = Infinity) {
  const part = t => encodeURIComponent(whole(t).replace(/\n/g, '\r\n')),
    link = `mailto:${to}?subject=${part(r.kind ? `Colloquy issue: ${titleOf(r)}` : 'Colloquy issue')}&body=${part(
      textOf(r),
    )}`;
  return link.length > most ? '' : link;
}
export const fileName = r => `colloquy-issue-${r.at.slice(0, 10)}-${r.id.slice(0, 6)}.txt`;
/* Newest first. */
export const withReport = (list, r) => [r, ...list.filter(x => x.id !== r.id)];
export const without = (list, id) => list.filter(x => x.id !== id);

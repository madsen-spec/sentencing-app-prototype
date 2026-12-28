/* The answers of one intake form PA-01 while a person checks them. Every function gives back a new record and changes nothing. A record holds:
     values    what counts now, by the key of the box
     read      what was read or stood in the PDF, untouched
     how       how each box was read (reader/form/read.mjs)
     seen      the boxes that a person has looked at one by one
     done      the sections that a person has confirmed
     rows      the rows of charges (c1 …) and of earlier matters (p1 …), with those that were added here
   Blank, no and unknown are three different answers and stay so. */
import form from '../../reader/form/layout.json';
import { validDate } from '../intake/decisions.mjs';

export const SECTIONS = Object.keys(form.groups);
export const nameOfSection = k => form.groups[k];
export const MOST = 40;
const BY = new Map(form.fields.map(f => [f.key, f])),
  MODEL = { c: 'c1_', p: 'p1_' },
  PARTS = Object.fromEntries(
    Object.entries(MODEL).map(([k, start]) => [
      k,
      form.fields.filter(f => f.key.startsWith(start)).map(f => f.key.slice(start.length)),
    ]),
  );
/* The words beside a box, in short. */
const LABEL = {
    n: 'Count',
    date: 'Offense date',
    cite: 'Title, section and subsection',
    grade: 'Grade',
    event: 'Event',
    desc: 'Offense and facts',
    charge: 'State, county, charge and grade',
    outcome: 'Outcome or diversion and date',
    release: 'Sentence and release date',
    total: 'Count total',
    filing: 'Filing type and date',
    prs: 'Prior record score',
    basis: 'Source of the score',
  },
  /* One wrong sign in these leads to another case, another day or another amount, so each is looked at by itself wherever it was read from the page. */
  EXACT = ['ref', 'docket', 'otn', 'arrest', 'grounds', 'bac'];
export function field(key) {
  const own = BY.get(key);
  if (own) return { ...own, label: LABEL[key] || LABEL[key.split('_')[1]] || own.label };
  /* A row that was added here has no box on the page. */
  const part = key.split('_')[1],
    model = BY.get(MODEL[key[0]] + part);
  return { ...model, key, box: null, label: LABEL[part] };
}
const keysOfRow = (row, kind = row[0]) => PARTS[kind].map(p => `${row}_${p}`);
export const keysOf = (r, section) =>
  form.fields.filter(f => f.section === section && !/^[cp]\d+_/.test(f.key)).map(f => f.key);
export const rowsOf = (r, section) => (section === '02' ? r.rows.c : section === '03' ? r.rows.p : []);
export const keysIn = (r, section) => [...keysOf(r, section), ...rowsOf(r, section).flatMap(row => keysOfRow(row))];
export { keysOfRow };

/* fields: what the reader found, or nothing where a person types the answers. */
export function begin(fields = null) {
  const values = {},
    how = {};
  for (const f of form.fields) {
    const { value = '', ...rest } = fields?.[f.key] || {};
    values[f.key] = value;
    if (fields) how[f.key] = rest;
  }
  return {
    values,
    read: { ...values },
    how,
    seen: {},
    done: {},
    rows: { c: [1, 2, 3, 4, 5].map(n => 'c' + n), p: ['p1', 'p2'] },
    byHand: !fields,
  };
}
export const filled = (r, row) => keysOfRow(row).some(k => (r.values[k] || '').trim());
export const charges = r => r.rows.c.filter(row => filled(r, row));
export const earlier = r => r.rows.p.filter(row => filled(r, row));

const sectionOf = key => field(key).section;
export function change(r, key, value) {
  const { [sectionOf(key)]: gone, ...done } = r.done;
  return { ...r, values: { ...r.values, [key]: value }, seen: { ...r.seen, [key]: true }, done };
}
export const look = (r, key) => ({ ...r, seen: { ...r.seen, [key]: true } });
export function addRow(r, kind) {
  const l = r.rows[kind];
  if (l.length >= MOST) return r;
  const row = kind + (Math.max(...l.map(x => +x.slice(1))) + 1),
    section = kind === 'c' ? '02' : '03',
    { [section]: gone, ...done } = r.done;
  return {
    ...r,
    rows: { ...r.rows, [kind]: [...l, row] },
    values: { ...r.values, ...Object.fromEntries(keysOfRow(row).map(k => [k, ''])) },
    done,
  };
}
/* Why a person must look at one box by itself, or nothing. mark: more than one box is marked, or one only faintly. read: the reading is not sure. exact: see EXACT. */
export function whyLook(r, key) {
  const h = r.how[key];
  if (!h || r.seen[key]) return '';
  if (h.unclear) return 'mark';
  if (h.check || h.others?.length) return 'read';
  return h.from === 'print' && r.values[key] && EXACT.includes(key) ? 'exact' : '';
}
export const toLook = (r, section) => keysIn(r, section).filter(k => whyLook(r, k));
export const confirm = (r, section) => (toLook(r, section).length ? r : { ...r, done: { ...r.done, [section]: true } });
export const nextOpen = r => SECTIONS.find(s => !r.done[s]) || '';
export const allDone = r => !nextOpen(r);

/* ---- days and times as the form asks for them ---- */
/* MM/DD/YYYY → YYYY-MM-DD. The month stands first, as on the forms of the courts. A day that does not exist is no day. */
export function dayOf(text) {
  const m = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4}|\d{2})$/.exec((text || '').trim());
  if (!m) return '';
  const iso = [m[4].length === 2 ? '20' + m[4] : m[4], m[1].padStart(2, '0'), m[3].padStart(2, '0')].join('-'),
    d = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === iso ? iso : '';
}
export const offenseDay = text => (validDate(dayOf(text)) ? dayOf(text) : '');
/* The arrest, → YYYY-MM-DDTHH:MM in Eastern time. The hour runs to 23, or stands with a.m. or p.m. Anything else is no time, and nothing is counted from it. */
export function momentOf(text) {
  const m = /^(\S+)\s+(\d{1,2}):(\d\d)\s*(?:([ap])\.?m\.?)?\s*(?:E[SD]?T)?$/i.exec((text || '').trim()),
    day = m && dayOf(m[1]);
  if (!day || +m[3] > 59) return '';
  let h = +m[2];
  if (m[4]) {
    if (h < 1 || h > 12) return '';
    h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0);
  } else if (h > 23) return '';
  return `${day}T${String(h).padStart(2, '0')}:${m[3]}`;
}

/* ---- what the rest of the app gets to see ---- */
const SAY = { yes: 'Yes', no: 'No', unknown: 'Not known' };
export const wordsOf = (f, v) => (f.kind === 'radio' ? (f.key === 'prs' && v !== 'unknown' ? v : SAY[v] || '') : v);
/* The checked answers, section by section, with what was read where a person corrected it. */
export const summary = r =>
  SECTIONS.map(section => ({
    section,
    name: nameOfSection(section),
    answers: keysIn(r, section)
      .filter(k => !/^[cp]\d+_/.test(k) || filled(r, k.split('_')[0]))
      .map(k => {
        const f = field(k),
          was = r.read[k] ?? '';
        return {
          key: k,
          label: /^[cp]\d+_/.test(k)
            ? `${k[0] === 'c' ? 'Charge' : 'Earlier matter'} ${k.split('_')[0].slice(1)}, ${f.label.toLowerCase()}`
            : f.label,
          value: wordsOf(f, r.values[k]),
          ...(!r.byHand && was !== r.values[k] && { read: wordsOf(f, was) }),
        };
      }),
  }));

/* The permanent IDs of the Commission's lines, src/data/registry.json. src/engine/registry.mjs reads it.
   node tools/registry.mjs check            compares the registry with src/data/offenses.json. It fails while anything differs
   node tools/registry.mjs add              gives each new line the next ID. An ID is never used twice and never moved
   node tools/registry.mjs record           after review: writes the changed lines and marks the ones that are gone. The old words stay under "was"
   node tools/registry.mjs same L0595 1204  says that line 1204 of the list is the old L0595 in new words
   node tools/registry.mjs new 1204         says that line 1204 is a new line, though an old one looks like it
   --data <file> and --registry <file> work on copies.
   The file carries a seal, a SHA-256 of its rows. An edit by hand breaks the seal, and the tool then refuses the file. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { FIELDS, LABELS, compare, linesOf } from '../src/engine/registry.mjs';

const args = process.argv.slice(2),
  option = (name, usual) => {
    const i = args.indexOf(name);
    return i < 0 ? usual : args.splice(i, 2)[1];
  },
  dataFile = option('--data', 'src/data/offenses.json'),
  file = option('--registry', 'src/data/registry.json'),
  [cmd = 'check', ...rest] = args,
  data = JSON.parse(fs.readFileSync(dataFile, 'utf8')),
  lines = linesOf(data),
  today = new Date().toISOString().slice(0, 10),
  EMPTY = {
    about:
      'One permanent ID for each line of the Commission’s lists, with the words, grade, score, group and dates it had when it was last reviewed. IDs are never changed or used again. Kept by tools/registry.mjs, read by src/engine/registry.mjs. An entry here says what the list prints. It approves nothing.',
    next: 0,
    first: 0,
    fields: ['id', ...FIELDS],
    rows: [],
    was: {},
    gone: {},
  },
  registry = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : EMPTY;
const say = t => console.log(t),
  stop = t => {
    console.error(t);
    process.exit(1);
  },
  number = n => n.toLocaleString('en-US'),
  idFor = n => 'L' + String(n).padStart(4, '0'),
  pack = (id, l) => [id, ...FIELDS.map(f => l[f])],
  short = l =>
    `${l.cite}: ${l.of ? l.of + ': ' : ''}${l.desc} | ${l.cls || 'no grade'} | OGS ${l.ogs} | ${l.pog || 'no group'}`;
const seal = () =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify([registry.rows, registry.was, registry.gone]))
    .digest('hex');
/* One row to a line, so a change shows as one line in Git. */
function save() {
  registry.seal = seal();
  const { rows, was, gone, ...head } = registry,
    map = o =>
      Object.keys(o).length
        ? '{\n' +
          Object.keys(o)
            .sort()
            .map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`)
            .join(',\n') +
          '\n }'
        : '{}';
  fs.writeFileSync(
    file,
    JSON.stringify(head, null, 1).replace(/\n\}$/, '') +
      `,\n "rows": [\n${rows.map(r => '  ' + JSON.stringify(r)).join(',\n')}\n ],\n "was": ${map(was)},\n "gone": ${map(
        gone,
      )}\n}\n`,
  );
}
/* What must hold of the file itself, whatever the list says. */
function sound() {
  const at = registry.rows.map(r => r[0]),
    bad = at.findIndex((id, i) => id !== idFor(i));
  if (bad >= 0)
    stop(
      `The registry is damaged: ${at[bad]} stands where ${idFor(
        bad,
      )} belongs. An ID is never removed, moved or used twice. Restore the file from Git.`,
    );
  if (registry.next !== at.length)
    stop(
      `The registry is damaged: the next ID should be ${idFor(at.length)}, and the file says ${idFor(registry.next)}.`,
    );
  if (at.length && registry.seal !== seal())
    stop(
      'The registry is damaged: its rows were changed by hand. This tool is the only way to change them. Restore the file from Git.',
    );
  const short = registry.rows.find(r => r.length !== registry.fields.length);
  if (short) stop(`The registry is damaged: ${short[0]} does not have ${registry.fields.length} fields.`);
}
sound();
const now = compare(registry, data),
  told = [];
for (const x of now.list) {
  if (x.known) continue;
  const was = short(x.row);
  if (x.status === 'gone') told.push(`gone       ${x.id}  ${was}`);
  else if (x.status === 'ambiguous')
    told.push(
      `ambiguous  ${x.id}  ${was}\n           It could be ${x.choices
        .map(c => `line ${c.entry} (${short(c)})`)
        .join(' or ')}.\n           Settle it with: same ${x.id} <line>, or: new <line>`,
    );
  else if (x.changes.length)
    told.push(
      `${(x.status === 'same' ? 'moved' : x.status).padEnd(10)} ${x.id}  ${x.row.cite}\n${x.changes
        .map(c => `           ${LABELS[c.field]}: “${c.before}” before, “${c.now}” now`)
        .join('\n')}`,
    );
}
const sure = now.fresh.filter(f => !f.could.length),
  unsure = now.fresh.filter(f => f.could.length);
sure.forEach(f => told.push(`new        line ${f.line.entry}  ${short(f.line)}`));
unsure.forEach(f =>
  told.push(`unsettled  line ${f.line.entry}  ${short(f.line)}\n           It could be ${f.could.join(' or ')}.`),
);

const at = v => {
  const n = Number(v),
    f = now.fresh.find(x => x.line.entry === n);
  if (!f) stop(`Line ${v} of the list already has an ID, or there is no such line.`);
  return f.line;
};
const enter = l => {
  registry.rows.push(pack(idFor(registry.next), l));
  registry.next++;
};
if (cmd === 'check') {
  told.forEach(say);
  const active = lines.filter(l => !l.removed).length,
    head = `${number(lines.length)} lines, ${number(active)} of them active. ${number(
      registry.rows.length,
    )} permanent IDs.`;
  if (told.length) stop(`${head} ${told.length} ${told.length === 1 ? 'difference' : 'differences'}.`);
  say(`${head} Nothing has changed.`);
} else if (cmd === 'add') {
  if (unsure.length) {
    told.filter(t => /^(?:unsettled|ambiguous)/.test(t)).forEach(say);
    stop('Nothing was added. First say for each of these lines whether it is the old one or a new one.');
  }
  const first = !registry.rows.length;
  /* The first run takes the whole list, with the lines that are marked as taken out. */
  (first ? lines : sure.map(f => f.line)).forEach(l => {
    if (first && l.removed)
      registry.gone[idFor(registry.next)] = {
        noted: today,
        why: 'The Commission’s errata call this line inactive. The Pennsylvania Code still prints it.',
      };
    enter(l);
  });
  if (first) {
    registry.first = registry.next;
    registry.reviewed = today;
  }
  save();
  say(`${number(first ? lines.length : sure.length)} lines entered. The next ID is ${idFor(registry.next)}.`);
} else if (cmd === 'record') {
  let changed = 0,
    gone = 0;
  for (const x of now.list) {
    if (x.known) continue;
    if (x.line && x.changes.length) {
      const i = registry.rows.findIndex(r => r[0] === x.id);
      (registry.was[x.id] ||= []).push(registry.rows[i].slice(1));
      registry.rows[i] = pack(x.id, x.line);
      changed++;
    } else if (x.status === 'gone') {
      registry.gone[x.id] = { noted: today, why: 'No longer in the list' };
      gone++;
    }
  }
  save();
  say(`${changed} changed lines recorded, ${gone} marked as gone. No ID changed.`);
} else if (cmd === 'same') {
  const [id, n] = rest,
    i = registry.rows.findIndex(r => r[0] === id);
  if (i < 0) stop(`There is no ${id}.`);
  const x = now.list[i];
  if (x.line) stop(`${id} is already line ${x.line.entry}.`);
  (registry.was[id] ||= []).push(registry.rows[i].slice(1));
  registry.rows[i] = pack(id, at(n));
  delete registry.gone[id];
  save();
  say(`${id} is now: ${short(at(n))}`);
} else if (cmd === 'new') {
  const l = at(rest[0]);
  enter(l);
  save();
  say(`${idFor(registry.next - 1)} is: ${short(l)}`);
} else stop('Use check, add, record, same or new. The first lines of tools/registry.mjs explain them.');

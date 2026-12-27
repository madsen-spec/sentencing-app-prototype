/* Fingerprints, so that an approval can be tied to exactly what was reviewed.
 *
 * A rule has five parts: its legal text, its predicate, its client sentence, the tests that name it, and the engine that reads it. Each has a print of its own, so a stale approval can say what changed.
 * A print is the SHA-256 of the part, written with its keys in a fixed order. A page opened from a folder has no crypto.subtle, and that one cannot answer at once, so the few lines are here.
 * An approval holds only while all five parts match. A date for the whole file certifies nothing. Nothing in this file approves anything, and content/approval.json holds no approval. */
import { isDay } from './calendar.mjs';

const words = hex => Uint32Array.from(hex.match(/.{8}/g), x => parseInt(x, 16)),
  START = words('6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19'),
  K = words(
    [
      '428a2f9871374491b5c0fbcfe9b5dba53956c25b59f111f1923f82a4ab1c5ed5',
      'd807aa9812835b01243185be550c7dc372be5d7480deb1fe9bdc06a7c19bf174',
      'e49b69c1efbe47860fc19dc6240ca1cc2de92c6f4a7484aa5cb0a9dc76f988da',
      '983e5152a831c66db00327c8bf597fc7c6e00bf3d5a7914706ca635114292967',
      '27b70a852e1b21384d2c6dfc53380d13650a7354766a0abb81c2c92e92722c85',
      'a2bfe8a1a81a664bc24b8b70c76c51a3d192e819d6990624f40e3585106aa070',
      '19a4c1161e376c082748774c34b0bcb5391c0cb34ed8aa4a5b9cca4f682e6ff3',
      '748f82ee78a5636f84c878148cc7020890befffaa4506cebbef9a3f7c67178f2',
    ].join(''),
  ),
  turn = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(text) {
  const bytes = new TextEncoder().encode(text),
    size = ((bytes.length + 8) >> 6) + 1,
    block = new DataView(new ArrayBuffer(size * 64)),
    state = START.slice(),
    w = new Uint32Array(64);
  new Uint8Array(block.buffer).set(bytes);
  block.setUint8(bytes.length, 0x80);
  block.setUint32(size * 64 - 8, Math.floor(bytes.length / 2 ** 29));
  block.setUint32(size * 64 - 4, bytes.length << 3);
  for (let at = 0; at < size * 64; at += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = block.getUint32(at + i * 4);
      else {
        const a = w[i - 15],
          b = w[i - 2];
        w[i] = w[i - 16] + w[i - 7] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10));
      }
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i++) {
      const one = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0,
        two = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + one) | 0, c, b, a, (one + two) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => (state[i] += x));
  }
  return [...state].map(x => x.toString(16).padStart(8, '0')).join('');
}
/* The order of a list counts. The order of the keys does not, and a key without a value is no key. */
const inOrder = (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(
        Object.keys(v)
          .sort()
          .map(k => [k, v[k]]),
      )
    : v;
export const print = value => sha256(JSON.stringify(value === undefined ? null : value, inOrder));
/* A quick print of a whole data file, as the app holds it. It finds a file that belongs to another version, in a few milliseconds for all of them. It is no lock, and no approval rests on it. */
export function dataPrint(value) {
  const s = JSON.stringify(value);
  let a = 0x811c9dc5,
    b = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return [a, b].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/* Every field of a rule belongs to its legal text or to its predicate. A new field must be entered here, and until then it counts as legal text, so it can never change unseen. */
export const fieldsOf = {
  law: [
    ...['title', 'text', 'needs', 'duration', 'relief', 'bars', 'inchoateNote', 'note'],
    ...['authority', 'pins', 'confidence'],
  ],
  when: [
    ...['area', 'subject', 'board', 'status', 'match', 'except', 'inchoate', 'metBy', 'turnsOn', 'outlasts'],
    ...['partly', 'explains', 'stacks', 'yieldsTo', 'beside', 'insteadOf', 'total', 'afterwards', 'unconvicted'],
  ],
};
/* What one file of rules/ holds that can be approved by itself: its rules, and the notices of rules/duties.json. */
export const entriesOf = file => [...(file.rules || []), ...(file.duties || [])];
export const PARTS = ['law', 'when', 'client', 'tests', 'engine'],
  /* What a person calls them. */
  PART_NAMES = {
    law: 'legal text',
    when: 'predicate',
    client: 'client sentence',
    tests: 'linked tests',
    engine: 'engine',
  };
/* rule: as it stands in rules/*.json. client: what content/plain.json says for it. tests: the prints of the tests that name it. engine: the print of the engine. */
export function rulePrint({ rule, client, tests, engine }) {
  const known = new Set(['id', ...fieldsOf.law, ...fieldsOf.when]),
    pick = keys => print(Object.fromEntries(keys.map(k => [k, rule[k]]))),
    parts = {
      law: pick([...fieldsOf.law, ...Object.keys(rule).filter(k => !known.has(k))]),
      when: pick(fieldsOf.when),
      client: print(client),
      tests: print(tests || []),
      engine: print(engine),
    };
  return { ...parts, all: print({ id: rule.id, ...parts }) };
}
/* approval: { by, date, print }. now: today's print of the same rule or release. An approval that names no reviewer, no real day or no print certifies nothing, and neither does one for a rule that this copy does not have. */
export function stateOf(approval, now) {
  if (!approval) return { state: 'none', changed: [] };
  const was = approval.print || {},
    changed = Object.keys(now).filter(k => k !== 'all' && was[k] !== now[k]);
  return {
    state:
      changed.length || !now.all || was.all !== now.all || !approval.by || !isDay(approval.date) ? 'stale' : 'current',
    changed,
  };
}

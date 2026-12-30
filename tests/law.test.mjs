/* The full text of the statutes and the elements of each offense. Every charge line has to lead to the words of its own section and to a breakdown, and every line of a breakdown has to rest on words that stand in the statute.
   tests/fixtures/statute-prints.json was made from the General Assembly's page of each section, and statutes/ from its page of each whole title. The two have to say the same. */
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { notYet } from '../tools/build-statutes.mjs';
import { faults, readAll, spelled, statutes, wanted } from '../tools/elements-check.mjs';
import { endsOf } from '../src/engine/index.mjs';
import { ownLines } from '../src/engine/unlisted.mjs';
import {
  breakdownOf,
  defines,
  gradeOf,
  inside,
  isGone,
  nearest,
  outside,
  passage,
  placeFor,
  placeOf,
  readCite,
  shortName,
  spell,
  struck,
} from '../src/app/law/law.mjs';
const st = statutes(),
  data = JSON.parse(fs.readFileSync('src/data/offenses.json', 'utf8')),
  lines = [...data.rows.map(r => Object.fromEntries(data.fields.map((f, i) => [f, r[i]]))), ...ownLines()],
  { all, twice } = readAll('content/elements');

test('every charge line leads to a statute that is here, and to its own breakdown', () => {
  for (const l of lines) {
    const p = placeFor(l);
    assert.ok(p, 'no place: ' + l.cite + ' ' + l.cls);
    assert.ok(st[p.key], 'no text: ' + l.cite);
    assert.ok(all[p.key + spell(p.path)], 'no breakdown: ' + l.cite);
    assert.equal(breakdownOf(p, all), all[p.key + spell(p.path)]);
  }
});
test('each section reads as the General Assembly prints it on the page of that section', () => {
  const prints = JSON.parse(fs.readFileSync('tests/fixtures/statute-prints.json', 'utf8')),
    here = Object.keys(st).filter(k => k !== 'read' && !st[k].act);
  assert.deepEqual(Object.keys(prints).sort(), here.sort());
  /* These came from the page of the whole title, like all the others. Their own pages could not be opened yet. */
  const waiting = here.filter(k => prints[k] === null);
  assert.deepEqual(
    waiting.sort(),
    '18:2806 18:2810 18:3018 18:3019 18:3218 18:5560 18:5561 18:6308.1 42:9712'.split(' '),
  );
  for (const k of here.filter(k => prints[k] !== null)) {
    const printed = st[k].later || st[k];
    assert.equal(
      createHash('sha256')
        .update([printed.heading, ...printed.paras.map(p => p.text)].join('\n'))
        .digest('hex')
        .slice(0, 16),
      prints[k],
      k,
    );
  }
});
/* An act outside the consolidated statutes has one page for all of its sections, which is the page that they were copied from, so there is no second one to compare with. The print holds them as they were read on December 30, 2026. */
test('the sections of the acts stand as they were read', () => {
  const acts = Object.keys(st)
    .filter(k => st[k].act)
    .sort();
  assert.equal(acts.length, 22);
  assert.equal(
    createHash('sha256')
      .update(acts.map(k => [k, st[k].heading, ...st[k].paras.map(p => p.text)].join('\n')).join('\n'))
      .digest('hex')
      .slice(0, 16),
    '218f52771d3ef3bd',
  );
});
/* Act 36 of 2026, sections 3, 7, 10 and 12(4), read on December 30, 2026. */
test('words that take effect on a later day do not stand as the law of today', () => {
  assert.deepEqual(
    Object.keys(st).filter(k => st[k].later),
    ['75:102', '75:3801', '75:3806', '75:3808'],
  );
  const s = st['75:3808'],
    text = l => l.paras.map(p => p.text).join(' ');
  assert.equal(s.later.from, '2027-11-20');
  assert.match(text(s), /\(i\) Section 1556 \(relating to ignition interlock limited license\)/);
  assert.doesNotMatch(text(s), /interlock device\b|3805\.1/);
  assert.match(text(s.later), /\(ii\.1\) Section 3805\.1/);
  assert.equal(defines(st['75:3801'], 'Ignition interlock system').length, 1);
  const line = 'July 20, 2026, P.L.436, No.36, eff. 16 months';
  assert.deepEqual(notYet([`(${line})`], '2026-12-30'), ['2027-11-20']);
  assert.deepEqual(notYet([`(${line})`], '2027-11-20'), []);
  assert.deepEqual(notYet(['(Dec. 20, 2026, P.L.1, No.1, eff. 60 days)'], '2026-12-30'), ['2027-02-18']);
});
test('every line of a breakdown rests on words that stand in the statute, in the place it names', () => {
  assert.deepEqual(twice, []);
  assert.deepEqual(
    Object.entries(all).flatMap(([k, b]) => faults(k, b, st)),
    [],
  );
  assert.deepEqual(
    wanted().keys.filter(k => !all[k]),
    [],
  );
});
test('the check notices a changed quote, a wrong place, a missing state of mind and a word that is not defined', () => {
  const key = '18:2702(a)(1)',
    broken = fn => {
      const b = structuredClone(all[key]);
      fn(b);
      return faults(key, b, st).length;
    };
  assert.equal(
    broken(() => {}),
    0,
  );
  assert.ok(broken(b => (b.elements[0].quote = 'causes bodily injury to a friend')));
  assert.ok(broken(b => (b.elements[0].at = '(z)(9)')));
  assert.ok(broken(b => (b.elements = b.elements.filter(x => x.kind !== 'mind'))));
  assert.ok(broken(b => b.words.push({ word: 'Friend', at: '18:2301' })));
  /* An empty quote, a part that nothing shows, a grade that is not the one in its quote, and “silent” over a stated intent. */
  assert.ok(broken(b => (b.elements[0].quote = [])));
  assert.ok(broken(b => (b.elements[0].quote = 'a')));
  assert.ok(broken(b => (b.exept = [])));
  assert.ok(broken(b => (b.grades[0].grade = 'M-2')));
  assert.ok(broken(b => (b.grades = [])));
  assert.ok(broken(b => (b.silent = true)));
  assert.equal(spelled('is a felony of the third degree'), 'F-3');
  assert.equal(spelled(['a felony of the third degree', 'one grade higher than specified']), null);
});
/* Read against the statutes on December 30, 2026. The window says on each of these that the statute does not show the grade that the guidelines list. */
test('the charge lines whose grade the statute does not show are the known ones', () => {
  const found = new Set();
  for (const l of lines) {
    const p = placeFor(l),
      ends = endsOf(l),
      b = breakdownOf(p, all, !!ends),
      grade = gradeOf(l.cls);
    if (grade && (!ends || b.earlier) && !b.grades.some(g => g.grade === grade))
      found.add(`${p.key}${spell(p.path)} ${grade}`);
  }
  assert.deepEqual(
    [...found].sort(),
    JSON.parse(fs.readFileSync('tests/fixtures/grades-not-shown.json', 'utf8')).sort(),
  );
});
test('an offense in § 6105(a.1) that is listed under (a)(1) has its own elements', () => {
  const at = desc => {
    const p = placeFor(lines.find(l => /6105\(a\)\(1\)/.test(l.cite) && l.desc.includes(desc)));
    return p.key + spell(p.path);
  };
  assert.equal(at('accept w/PFA'), '18:6105(a.1)(3)');
  assert.equal(at('fail to relinquish w/PFA'), '18:6105(a.1)(2)');
  assert.equal(at('return to person w/PFA'), '18:6105(a.1)(5)');
  assert.equal(at('active PFA'), '18:6105(a)(1)');
});
test('a line for offenses before a change gets the older words where they are here', () => {
  const p = { key: '18:5902', path: ['a', '1'] };
  assert.equal(breakdownOf(p, all, true).earlier, true);
  assert.ok(!breakdownOf(p, all).earlier);
  assert.match(all['18:5902(a)(1)'].elements[0].text, /adult/);
  assert.doesNotMatch(JSON.stringify(breakdownOf(p, all, true)), /adult/);
});
test('the words that are marked are the run that holds the quote', () => {
  const list = st['18:4119'].paras,
    quote = all['18:4119(a)'] && all['18:4119(a)'].grades.find(g => /^\(i\)/.test(g.at || ''));
  const near = passage(list, ['i', '1'], quote && quote.quote);
  assert.ok(near && list.slice(near.from, near.to + 1).every(p => inside(p, ['i', '1'])));
  assert.equal(passage(list, ['z']), null);
  const whole = passage(st['18:6102'].paras, [], '"Firearm." Any pistol or revolver');
  assert.match(st['18:6102'].paras[whole.from].text, /^"Firearm\."/);
});
test('the mark stands at the paragraph that holds the words, inside the run of the subsection', () => {
  const flat = t => t.replace(/\s+/g, ' ');
  let far = 0,
    above = 0;
  for (const [key, b] of Object.entries(all))
    for (const x of [...b.elements, ...(b.about || []), ...(b.grades || []), ...(b.except || [])]) {
      const p = placeOf(x.at, key.split('(')[0]),
        old = b.earlier && st[p.key].earlier,
        /* As the window does it: the older words where they have that subsection. */
        list = (old && old.paras.some(q => inside(q, p.path)) ? old : st[p.key]).paras,
        words = [].concat(x.quote).map(flat),
        run = passage(list, p.path, x.quote),
        has = q => words.some(w => flat(q.text).includes(w));
      assert.ok(run && run.hit >= run.from && run.hit <= run.to, key + ' ' + x.at);
      if (run.hit > run.from) far++;
      /* Words from the line above a list of clauses, such as “which can be used:”, lead to the clause. */
      if (!has(list[run.hit])) {
        above++;
        assert.ok(!list.slice(run.from, run.to + 1).some(has), key + ' ' + x.at);
      }
    }
  assert.ok(far > 300, String(far));
  assert.ok(above < 60, String(above));
});
test('a heading that fills its own paragraph is bold like the others', () => {
  for (const k of Object.keys(st))
    for (const p of (k !== 'read' && !st[k].act && st[k].paras) || [])
      if (/^\([a-z.\d]+\) [^()]*\.--$/.test(p.text)) assert.equal(p.head, p.text.length, k + ' ' + p.text);
});
/* Read in the official text on December 30, 2026. */
test('the words that were taken out of the law are named, and the older text stands in their place', () => {
  const gone = [
    ...new Set(
      lines
        .map(l => placeFor(l))
        .filter(p => isGone(st[p.key], p.path))
        .map(
          p => p.key + ' ' + (p.path[0] || '') + (p.key === '18:6318' || p.key === '35:780-113' ? ' ' + p.path[1] : ''),
        ),
    ),
  ].sort();
  assert.deepEqual(gone, [
    '18:5902 b',
    '18:5902 b.1',
    '18:5902 d',
    '18:5902 e',
    '18:6318 a 1',
    '18:7510 a',
    '35:780-113 a 40',
  ]);
  for (const l of lines) {
    const p = placeFor(l);
    if (!isGone(st[p.key], p.path)) continue;
    const was = st[p.key].earlier;
    assert.match(was.until, /^20\d\d-\d\d-\d\d$/);
    assert.ok(was.law && /^https:\/\/www\.legis\.state\.pa\.us\//.test(was.url));
    assert.deepEqual(nearest(was.paras, p.path), p.path, l.cite);
    assert.equal(all[p.key + spell(p.path)].earlier, true, l.cite);
  }
});
test('a citation is read as it is printed', () => {
  assert.deepEqual(readCite('35 P.S. § 780-113(a)(30)'), {
    key: '35:780-113',
    title: '35',
    section: '780-113',
    path: ['a', '30'],
  });
  assert.deepEqual(readCite('75 Pa.C.S. § 1543(b)(1.1)(i)').path, ['b', '1.1', 'i']);
  assert.equal(readCite('35 P.S. §§ 4001—4015'), null);
  assert.deepEqual(placeOf('(a)(1)', '18:2702'), { key: '18:2702', path: ['a', '1'] });
  assert.deepEqual(placeOf('18:3903(a.1)', '18:3921'), { key: '18:3903', path: ['a.1'] });
  assert.equal(shortName(st['18:3903'], ['a']), '§ 3903(a)');
  assert.equal(placeFor({ cite: '18 Pa.C.S. § 2502 Inchoate', cls: '' }).started, true);
});
test('a definition comes with what is set in under it, and no more', () => {
  assert.match(defines(st['18:2301'], 'Serious bodily injury')[0].text, /substantial risk of death/);
  assert.equal(defines(st['18:2301'], 'Serious bodily injury').length, 1);
  assert.equal(defines(st['18:103'], 'Element of an offense').length, 6);
  assert.deepEqual(defines(st['18:2301'], 'Friend'), []);
  /* “(i)” inside “(1)” is not a new subsection, and a definition that ends with a colon is not whole. */
  assert.equal(defines(st['18:2713'], 'Caretaker').length, 11);
  /* The closing sentence of the definition stands at the margin. */
  assert.match(
    defines(st['18:911'], 'Racketeering activity').at(-1).text,
    /^An act which otherwise would be considered/,
  );
  assert.match(defines(st['18:6111'], 'Firearm', ['f']).at(-1).text, /barrel length of less than 15 inches/);
  for (const [k, b] of Object.entries(all))
    for (const w of b.words || []) {
      const at = placeOf(w.at, k.replace(/\(.*/, '')),
        last = defines(st[at.key], w.word, at.path).at(-1);
      assert.doesNotMatch(last ? last.text : '', /:$/, `${k} ${w.word}`);
    }
});
test('a subsection is the paragraphs under its own letters', () => {
  const p = st['18:2702'].paras;
  assert.equal(p.filter(x => inside(x, ['a', '1'])).length, 1);
  assert.equal(p.filter(x => inside(x, ['a'])).length, 10);
  assert.deepEqual(nearest(st['35:780-113'].paras, ['a', '31', 'i']), ['a', '31']);
});
test('the grade of a line is compared in the letters of the breakdown, and only where the line names one', () => {
  assert.deepEqual(
    ['F-1', 'M', 'Summary', 'Murder of 2nd Degree', 'F-3^1', 'Same as underlying offense', '18 Pa.C.S. § 905', ''].map(
      gradeOf,
    ),
    ['F-1', 'M', 'S', 'Murder-2', 'F-3', null, null, null],
  );
});
test('a section that a court has struck says so, unless its text has been put right since', () => {
  assert.match(struck(st['18:6108']).join(), /^Section 6108 was declared unconstitutional as applied on June 23, 2025/);
  assert.equal(struck(st['75:1543']).length, 2);
  /* Only the subsection that was struck, and the amendment since then. */
  assert.deepEqual(struck(st['75:1543'], ['a']), []);
  assert.deepEqual(struck(st['75:1543'], ['b', '1', 'iii']), []);
  assert.match(
    struck(st['75:1543'], ['b', '1.1', 'i']).join(),
    /^Section 1543\(b\)\(1\.1\)\(i\) was declared .* After that decision, Act 58 of 2025 amended subsection \(b\)\(1\)\(i\) and \(ii\) and \(1\.1\)\(i\)\.$/,
  );
  assert.equal(struck(st['75:1543'], ['b', '1.1', 'i']).length, 1);
  /* An amendment that is still to come is not named as law. */
  assert.match(struck(st['75:3806'])[0], /Act 58 of 2025 amended subsection \(a\) and added subsection \(b\)\(4\)\.$/);
  assert.deepEqual(struck(st['18:3503']), []);
  assert.deepEqual(struck(st['18:2710']), []);
});
test('the definitions of § 2301 are named as those of chapters 23 to 32 where another chapter uses them', () => {
  assert.equal(outside('18:2301', '18:2702'), false);
  assert.equal(outside('18:2301', '18:3301'), true);
  assert.equal(outside('18:2301', '75:3732'), true);
  assert.equal(outside('18:3301', '18:3502'), false);
});

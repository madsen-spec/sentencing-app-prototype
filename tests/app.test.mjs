/* The app around the figures: what a search leads with when it is typed as people talk, and the chips that narrow a list. */
import { test, assert, fs, server, list, done } from './setup.mjs';
const { find, told, filterOf, NO_GRADE } = await server.ssrLoadModule('/src/app/find.js');
test.after(done);
/* The lines in the order the screen prints them. */
const shown = (q, opts = {}) => {
    const r = find(q, opts),
      ids = new Set(r.results.map(x => x.e.id));
    return r.groups.flatMap(g => g.items.filter(e => ids.has(e.id)));
  },
  chips = q => {
    const l = find(q, {}).results.map(r => r.e),
      f = filterOf(l);
    return { ...f, l, of: k => l.filter(e => f.of(e) === k), key: f.of };
  };

test('a search in everyday words leads with the section it means', () => {
  const value = /\(\$200-\$2,000\/no threat\)$/;
  for (const [q, cite, desc] of [
    ['theft of $400', '18 Pa.C.S. § 3921(a)', value],
    ['first theft $400', '18 Pa.C.S. § 3921(a)', value],
    ['a theft of $400', '18 Pa.C.S. § 3921(a)', value],
    ['theft $400 first offense', '18 Pa.C.S. § 3921(a)', value],
    ['theft first offense', '18 Pa.C.S. § 3921(a)', /\$/],
    ['theft', '18 Pa.C.S. § 3921(a)', /\$/],
    ['theft 400', '18 Pa.C.S. § 3921(a)', value],
    ['theft of 400 dollars', '18 Pa.C.S. § 3921(a)', value],
    ['stole 400', '18 Pa.C.S. § 3921(a)', value],
    ['theft 1,500', '18 Pa.C.S. § 3921(a)', value],
    ['theft 8000', '18 Pa.C.S. § 3921(a)', />\$2,000-\$25,000/],
    ['theft 8k', '18 Pa.C.S. § 3921(a)', />\$2,000-\$25,000/],
    ['theft of a car', '18 Pa.C.S. § 3921(a)', /motorized vehicle/],
    ['receiving stolen property', '18 Pa.C.S. § 3925(a)', /\$/],
    ['retail theft 400', '18 Pa.C.S. § 3929(a)(1)', />=\$150/],
    ['theft of mail first offense', '18 Pa.C.S. § 3936(a)', /./],
    ['homicide by vehicle', '75 Pa.C.S. § 3732(a)', /^Homicide by vehicle$/],
    ['vehicular homicide', '75 Pa.C.S. § 3732(a)', /^Homicide by vehicle$/],
    ['75 3732(a)', '75 Pa.C.S. § 3732(a)', /^Homicide by vehicle$/],
    ['aggravated assault by vehicle', '75 Pa.C.S. § 3732.1(a)', /^Aggravated assault by vehicle$/],
    ...[
      'gun no permit',
      'no gun permit',
      'gun with no permit',
      'handgun without a permit',
      'pistol no license',
      'unlicensed gun',
      'gun in car no permit',
      'carrying without a permit',
      'no permit to carry',
      'gun without a license',
    ].map(q => [q, '18 Pa.C.S. § 6106(a)(1)', /^Firearms-carried w\/o license/]),
  ]) {
    const [e] = shown(q);
    assert.ok(e && e.cite === cite && desc.test(e.desc), `${q} leads with ${e && e.cite + ' ' + e.desc}`);
    assert.equal(find(q, {}).results[0].e.cite, cite, q);
  }
  /* Philadelphia has a section of its own, and a license to drive or to sell drugs is not a license to carry. */
  assert.match(shown('gun in Philadelphia no permit')[0].cite, /§ 6108/);
  assert.equal(told('driving without a license'), 'driving without a license');
});
test('a number alone after a theft is its amount, unless it is a section', () => {
  for (const [q, want] of [
    ['theft 8000', 'theft $8000'],
    ['theft of 400', 'theft $400'],
    ['theft over 2000', 'theft over $2000'],
    ['shoplifting 120', 'shoplifting $120'],
    ['retail theft 400 3rd offense', 'retail theft $400 3rd offense'],
    ['bad check 500 dollars', 'bad check $500'],
    ['first theft', 'theft'],
  ])
    assert.equal(told(q), want);
  /* A section, a grade, a degree and an offense step that the listing has stay as they were typed. */
  for (const q of [
    'theft 3921',
    'theft 3929.1',
    'theft 18 3921(a)',
    'theft f3',
    'theft f 3',
    'first degree murder',
    'retail theft first offense',
    'shoplifting 2nd offense',
    'dui 2',
    'robbery 3701',
    'pwid cocaine 12 grams',
    'simple assault first offense',
  ])
    assert.equal(told(q), q);
  assert.ok(shown('theft 3921').every(e => e.cite.startsWith('18 Pa.C.S. § 3921')));
});
test('a misspelled theft is corrected, and what was typed can still be searched', () => {
  for (const [typed, corrected] of [
    ['theif', 'theft'],
    ['thief', 'theft'],
    ['first theif $400', 'first theft $400'],
  ]) {
    const r = find(typed, {});
    assert.equal(r.correction.typed, typed);
    assert.equal(r.correction.corrected, corrected);
    assert.equal(shown(typed)[0].cite, '18 Pa.C.S. § 3921(a)');
  }
  assert.equal(find('theif', { noCorrection: true }).results.length, 0);
  /* The button repeats what was typed, not the longer words it stands for. */
  assert.equal(find('agravated asault', {}).correction.typed, 'agravated asault');
  assert.ok(!find('theft', {}).correction);
});
test('every line of a list stands under one chip', () => {
  for (const q of [
    'cocaine',
    'heroin',
    'fentanyl',
    'marijuana',
    'pwid',
    'pwid marijuana',
    'possession',
    'possession with intent',
    'deliver narcotics',
    'deliver cocaine and heroin',
    'drug trafficking',
    'obtaining drugs by fraud',
    'dui',
    'dui second',
    'dui 3rd offense',
    'murder',
    'corruption of minors',
    '6318',
    'attempted murder',
    'theft',
    'vehicle',
    'firearm',
  ]) {
    const c = chips(q);
    assert.equal(
      c.all.reduce((n, k) => n + c.of(k).length, 0),
      c.l.length,
      q,
    );
    for (const k of c.all) assert.ok(c.of(k).length, q + ': ' + k);
    if (c.name === 'grade')
      for (const e of c.l) assert.equal(c.key(e), e.grade || e.parent?.grade || NO_GRADE, q + ' ' + e.cite);
  }
  /* A second offense or a sale to a minor has no grade of its own in the listing. It goes with the line it raises. */
  const c = chips('cocaine');
  assert.deepEqual(c.all, ['f', 'm']);
  assert.ok(c.of('f').some(e => /780-114/.test(e.desc)) && c.of('f').some(e => /780-115/.test(e.desc)));
  assert.equal(chips('possession with intent').name, 'drug');
  /* The whole listing at once: a line with no grade at all has a chip too. */
  const f = filterOf(list);
  assert.equal(
    f.all.reduce((n, k) => n + list.filter(e => f.of(e) === k).length, 0),
    list.length,
  );
  assert.equal(f.all.at(-1), NO_GRADE);
});
test('the Guide has every lapse period of 204 Pa. Code § 303a.4(c), for adults and for juveniles', () => {
  const guide = JSON.parse(fs.readFileSync('content/guide.json', 'utf8')),
    lapse = guide.find(g => g.id === 'prs').bullets.filter(b => b.startsWith('Lapse, '));
  assert.deepEqual(
    lapse.map(b => b.slice(7, -1).split(': ')),
    [
      ['group 1 adult conviction', '10 years from conviction'],
      ['groups 2 and 3 adult conviction', '15 crime-free years from release'],
      ['group 4 adult conviction', '25 crime-free years from release'],
      ['group 2 juvenile adjudication', 'at age 25'],
      ['group 3 juvenile adjudication', '10 crime-free years from the last adjudication or conviction'],
      [
        'group 4 juvenile adjudication for an offense at age 14 or 15',
        '10 crime-free years from the last adjudication or conviction',
      ],
      [
        'group 4 juvenile adjudication for an offense at age 16 or older',
        '15 crime-free years from the last adjudication or conviction',
      ],
    ],
  );
  /* A range has the same dash as in the matrix. The hyphen in the number of a section is none: since December 30, 2026 the Guide names 35 P.S. § 780-115. */
  for (const g of guide)
    for (const t of [...g.body, ...(g.bullets || [])]) assert.doesNotMatch(t.replace(/§ \d+-\d+/g, ''), /\d-<?\d+ /, t);
});

/* Safari learned to look behind in a pattern with version 16.4. In an older one a single such pattern stops the whole app when it starts, and no engine that these tests run in shows that. */
test('no pattern in the app looks behind, which would keep it from opening on an iPhone or iPad before 16.4', () => {
  const files = ['src', 'web'].flatMap(d =>
    fs
      .readdirSync(d, { recursive: true })
      .map(f => d + '/' + String(f).replace(/\\/g, '/'))
      .filter(f => /\.(js|jsx|mjs|html)$/.test(f)),
  );
  assert.ok(files.length > 90, files.length + ' files');
  const bad = files.filter(f => /\(\?<[=!]/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
/* Two versions can stand at one web address. A browser then gives them one store, so the public copy gives each its own first word for all it keeps. A second place that spells out the word can be missed there, and two windows then no longer hear each other. */
test('the first word of what the app keeps in a browser is written in one file only', () => {
  const files = fs
    .readdirSync('src/app', { recursive: true })
    .map(f => 'src/app/' + String(f).replace(/\\/g, '/'))
    .filter(f => /\.jsx?$/.test(f));
  assert.ok(files.length > 50, files.length + ' files');
  const names = files.filter(f =>
    /colloquy\d?\\*\.(?!js|mjs|test)/.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')),
  );
  assert.deepEqual(names, ['src/app/platform.js']);
});
test('the four patterns that looked behind still find what they found', () => {
  const first = q => shown(q)[0] || {};
  for (const [q, cite, desc] of [
    ['dui .16', '75 Pa.C.S. § 3802(c)', /1st off/],
    ['dui 0.16', '75 Pa.C.S. § 3802(c)', /1st off/],
    ['dui bac of .12', '75 Pa.C.S. § 3802(b)', /1st off/],
    ['dui bac=.09', '75 Pa.C.S. § 3802(a)(2)', /1st off/],
    ['35 p.s. § 691.602', '35 P.S. §§ 691', /./],
    ['§ 691.602(b)', '35 P.S. §§ 691', /./],
    ['disorderly conduct fight', '18 Pa.C.S. § 5503(a)(1)', /./],
  ]) {
    const e = first(q);
    assert.ok(e.cite?.startsWith(cite) && desc.test(e.desc), `${q}: ${e.cite} ${e.desc}`);
  }
  for (const q of ['780-114', '§ 780-114', '35 p.s. § 780-114', 'pwid 780-115'])
    assert.match(shown(q)[0].desc, /780-11[45]/, q);
  /* A fight between animals is another crime, 18 Pa.C.S. § 5543. */
  for (const q of ['dog fight', 'cock fighting', 'animal fight'])
    assert.ok(!shown(q).some(e => e.cite.includes('§ 5503')), q + ': ' + shown(q)[0]?.cite);
});

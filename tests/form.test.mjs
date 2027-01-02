/* The intake form PA-01 without a screen: the reader on the four fictional pages that came with the form, the answers while a person checks them, and what goes into a case. The pages and what stands on them (tests/fixtures/form) are those of the form's makers, not output of this app. */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { M, assert, done, fs, server, test } from './setup.mjs';

const at = p => server.ssrLoadModule(p),
  { engines, readForm } = await at('/src/reader/form/read.mjs'),
  { NEEDS } = await at('/src/reader/form/needs.mjs'),
  A = await at('/src/app/form/answers.mjs'),
  C = await at('/src/app/form/charges.mjs'),
  { catalog } = await at('/src/app/intake/lines.js'),
  { openFormJob } = await at('/src/app/form/job.js');
const DIR = 'tests/fixtures/form/',
  FILES = path.resolve('reader-files'),
  has = NEEDS.every(n => fs.existsSync(path.join(FILES, n))),
  truth = f => JSON.parse(fs.readFileSync(`${DIR}${f}.json`, 'utf8')),
  pdf = f => ({ bytes: new Uint8Array(fs.readFileSync(f)) }),
  photo = async (f, change = x => x) => {
    const { data, info } = await change(sharp(DIR + f).rotate())
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { picture: { data, width: info.width, height: info.height, channels: info.channels } };
  },
  /* Every box whose value is not what stands on the page. */
  wrong = (x, want) => Object.entries(x.fields).filter(([k, f]) => f.value !== (want[k] ?? '')),
  sure = f => !f.check && !f.others && !f.unclear;
const real = { skip: has ? false : 'the reader files are not here (reader/README.md)' },
  E = has
    ? await engines({
        file: async n => new Uint8Array(fs.readFileSync(path.join(FILES, n))),
        load: n => import(pathToFileURL(path.join(FILES, n)).href),
      })
    : null;

test('a form filled in on a screen comes over exactly, also its marks', real, () => {
  for (const f of ['five', 'two']) {
    const x = readForm(E, pdf(`${DIR}${f}.pdf`)),
      want = truth(f);
    assert.equal(x.kind, 'pdf');
    assert.equal(Object.keys(x.fields).length, 83);
    assert.deepEqual(wrong(x, want), []);
    assert.ok(Object.values(x.fields).every(sure));
  }
});
test('the empty form that the app hands out is read as empty, with nothing in doubt', real, () => {
  const x = readForm(E, pdf('src/app/form/Colloquy-Intake-PA01.pdf'));
  assert.deepEqual(wrong(x, {}), []);
  assert.ok(Object.values(x.fields).every(sure));
});
test('a photo taken at an angle: what is wrong is marked as not sure', real, async () => {
  const x = readForm(E, await photo('angle.jpg')),
    bad = wrong(x, truth('five'));
  assert.equal(x.kind, 'picture');
  assert.ok(bad.length <= 2, JSON.stringify(bad));
  assert.ok(
    bad.every(([, f]) => !sure(f)),
    JSON.stringify(bad),
  );
});
test('a page that stands on its head is found', real, async () => {
  const x = readForm(E, await photo('angle.jpg', s => sharp(s.options.input.file).rotate(180)));
  assert.ok(wrong(x, truth('five')).every(([, f]) => !sure(f)));
});
test('letters like handwriting: every mark is right, and each wrong reading is marked as not sure', real, async () => {
  const x = readForm(E, await photo('pen.jpg')),
    want = truth('two'),
    bad = wrong(x, want);
  assert.ok(bad.length <= 10, JSON.stringify(bad));
  for (const [k, f] of bad) {
    assert.ok(!sure(f), `${k} is wrong and says nothing: ${JSON.stringify(f)}`);
    assert.notEqual(f.from, 'box');
  }
});
test('two marks for one question are no answer, and an empty box stays empty', real, async () => {
  /* A second cross is drawn into “No” beside the citizen's mark. */
  const { default: form } = await at('/src/reader/form/layout.json'),
    b = form.fields.find(f => f.key === 'citizen').boxes.no,
    k = 1836 / 612,
    cross = Buffer.from(
      `<svg width="1836" height="2376"><path stroke="#111" stroke-width="5" d="M${b[0] * k + 5} ${b[1] * k + 5}L${
        (b[0] + b[2]) * k - 5
      } ${(b[1] + b[3]) * k - 5}M${(b[0] + b[2]) * k - 5} ${b[1] * k + 5}L${b[0] * k + 5} ${
        (b[1] + b[3]) * k - 5
      }"/></svg>`,
    ),
    x = readForm(E, await photo('pen.jpg', s => s.composite([{ input: cross }])));
  assert.deepEqual(x.fields.citizen, { value: '', from: 'box', unclear: true });
  assert.deepEqual(x.fields.phone, { value: '', from: 'empty' });
  const r = A.begin(x.fields);
  assert.equal(A.whyLook(r, 'citizen'), 'mark');
  assert.equal(C.personOf(r.values).noncitizen, undefined);
});
test('another paper is not taken for the form', real, async () => {
  const page = await sharp('tests/fixtures/complaint/Page-1.jpg')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.throws(
    () => readForm(E, { picture: { data: page.data, width: page.info.width, height: page.info.height, channels: 3 } }),
    e => e.code === 'form' && /not recognized/.test(e.message),
  );
  assert.throws(
    () => readForm(E, pdf('tests/fixtures/complaint/Complaint.pdf')),
    e => e.code === 'form' && /one page/.test(e.message),
  );
  assert.throws(
    () => readForm(E, { bytes: new Uint8Array(200) }),
    e => e.code === 'form' && /could not be opened/.test(e.message),
  );
});

/* ---- the answers ---- */
const fieldsOf = (f, how = { from: 'form' }) =>
    Object.fromEntries(Object.entries(truth(f)).map(([k, value]) => [k, { value, ...how }])),
  filledIn = (f = 'five') => A.begin(fieldsOf(f));
test('a section is confirmed only after each entry in doubt was looked at, and a change opens it again', () => {
  let r = A.begin({ ...fieldsOf('two', { from: 'print' }), dob: { value: '03471994', from: 'print', check: true } });
  /* The docket and the office reference are compared sign by sign, the date of birth was not sure. */
  assert.deepEqual(A.toLook(r, '01'), ['dob', 'ref', 'docket']);
  assert.equal(A.confirm(r, '01').done['01'], undefined);
  r = A.change(r, 'dob', '03/17/1994');
  r = A.look(A.look(r, 'ref'), 'docket');
  r = A.confirm(r, '01');
  assert.equal(r.done['01'], true);
  assert.equal(A.nextOpen(r), '02');
  assert.equal(A.change(r, 'client', 'X').done['01'], undefined);
  assert.equal(r.read.dob, '03471994');
  const dob = A.summary(r)[0].answers.find(a => a.key === 'dob');
  assert.deepEqual([dob.value, dob.read], ['03/17/1994', '03471994']);
});
test('more than five counts: rows are added, belong to section 2, and open it again', () => {
  let r = filledIn();
  for (const s of A.SECTIONS) r = A.confirm(r, s);
  assert.equal(A.allDone(r), true);
  r = A.addRow(r, 'c');
  assert.equal(A.nextOpen(r), '02');
  assert.equal(r.rows.c.at(-1), 'c6');
  assert.equal(A.charges(r).length, 5);
  r = A.change(r, 'c6_cite', '18 5503(a)(1)');
  assert.equal(A.charges(r).length, 6);
  for (let i = 0; i < 60; i++) r = A.addRow(r, 'c');
  assert.equal(r.rows.c.length, A.MOST);
});
test('days and times: one full day, the month first, and an hour that can be only one', () => {
  assert.equal(A.dayOf('2/11/2027'), '2027-02-11');
  assert.equal(A.dayOf('02-11-27'), '2027-02-11');
  for (const x of ['02/30/2027', '13/01/2026', '2027-02-11', '02/2027', '', 'soon', '03471994'])
    assert.equal(A.dayOf(x), '');
  assert.equal(A.offenseDay('12/31/2023'), '');
  assert.equal(A.offenseDay('01/01/2024'), '2024-01-01');
  assert.equal(A.momentOf('11/09/2026 16:20'), '2026-11-09T16:20');
  assert.equal(A.momentOf('11/09/2026 4:20 PM ET'), '2026-11-09T16:20');
  assert.equal(A.momentOf('11/09/2026 12:05 am'), '2026-11-09T00:05');
  for (const x of ['11/09/2026', '11/09/2026 24:10', '11/09/2026 16:75', '11/09/2026 16:20 PM', '16:20'])
    assert.equal(A.momentOf(x), '');
});

/* ---- the charges ---- */
const row = (r, n) => C.rowIn(r, 'c' + n);
test('a citation finds the lines of its own section, the written subsection and grade first, and never another section', () => {
  const r = filledIn(),
    l = C.linesFor(row(r, 1), catalog());
  assert.match(l[0].cite, /^18 Pa\.C\.S\. § 2702\(a\)\(1\)$/);
  assert.ok(l.every(e => e.cite.startsWith('18 Pa.C.S. § 2702(')));
  assert.ok(C.exactly(row(r, 1), l[0]));
  for (const cite of ['18 Pa.C.S. § 2702(a)(1)', '18 Pa. C.S.A. 2702 (A)(1)', '18-2702a1'])
    assert.ok(C.exactly({ cite, grade: 'F-1' }, l[0]), cite);
  /* (a)(1) is not (a)(11), and one figure less is another section. */
  assert.ok(!C.exactly({ cite: '18 2702(a)(11)', grade: 'F1' }, l[0]));
  assert.deepEqual(C.linesFor({ cite: '18 270', grade: 'F1' }, catalog()), []);
  assert.deepEqual(C.linesFor({ cite: '', grade: 'F1' }, catalog()), []);
  /* Without a title nothing is guessed. */
  assert.ok(C.linesFor({ cite: '2702(a)(1)', grade: 'F1' }, catalog()).length === 0);
  const drug = C.linesFor({ cite: '35 780-113(a)(30)', grade: 'F' }, catalog());
  assert.ok(drug.length > 5 && drug.every(e => e.cite.includes('780-113')));
  const [assault] = C.linesFor({ cite: '18 section 2701(a)(1)', grade: 'M2' }, catalog());
  assert.equal(assault.cite, '18 Pa.C.S. § 2701(a)(1)');
});
test('(a.1) is not (a)(1): no two citations of the list are taken for each other, and unclear writing is not exact', () => {
  const by = cite => catalog().find(e => e.cite === cite),
    one = by('18 Pa.C.S. § 3307(a)(1)'),
    dot = by('18 Pa.C.S. § 3307(a.1)');
  assert.ok(one && dot);
  const says = (cite, e) => C.exactly({ cite, grade: e.cls }, e, catalog());
  assert.ok(says('18 3307(a)(1)', one) && !says('18 3307(a)(1)', dot));
  assert.ok(says('18 3307(a.1)', dot) && !says('18 3307(a.1)', one));
  assert.ok(!says('18 3307 a1', one) && !says('18 3307(a1)', dot), 'it can be either');
  assert.ok(says('18 2701a1', by('18 Pa.C.S. § 2701(a)(1)')), 'where the list has only one, it is that one');
  /* Every citation of the list finds itself first, and never another one as the same. */
  const cites = [...new Map(catalog().map(e => [e.cite.replace(/[\s—-]/g, ''), e])).values()];
  for (const e of cites) {
    const same = C.linesFor(e, catalog()).filter(l => C.exactly(e, l, catalog()));
    for (const l of same) assert.equal(l.cite.replace(/[\s—-]/g, ''), e.cite.replace(/[\s—-]/g, ''));
  }
});
test('an attempt, a solicitation or a conspiracy only where the list has figures for one, on every line of the list', async () => {
  const { specOf } = await at('/src/engine/index.mjs');
  let without = 0,
    own = 0;
  for (const e of catalog()) {
    const v = M.charge(M.newCharge(specOf(e.id), { offenseDate: '2026-11-09', inchoate: true }), null),
      counts = !!v.row.adjustments.inchoate;
    if (/Inchoate/.test(e.cite)) {
      own++;
      assert.match(C.formIssue(e, 'listed'), /only for an attempt/);
      assert.equal(C.formIssue(e, 'conspiracy'), '');
    } else {
      /* What the case would silently leave out is refused here. */
      if (!counts) without++;
      assert.equal(!C.formIssue(e, 'attempt'), counts, e.cite);
      assert.equal(C.formIssue(e, 'listed'), '');
    }
  }
  assert.equal(own, 8);
  assert.ok(without > 50, String(without));
  /* Murder: its section offers the lines for an attempt too. */
  const l = C.linesFor({ cite: '18 2502(a)', grade: 'H1' }, catalog());
  assert.equal(l.filter(e => /Inchoate/.test(e.cite)).length, 2);
});
test('every count needs a line, the way it is charged, a day in range, and a look where paper and line differ', () => {
  const r = filledIn(),
    x = row(r, 2),
    [line] = C.linesFor(x, catalog()),
    other = catalog().find(e => e.cite === '18 Pa.C.S. § 2702(a)(1)');
  assert.equal(C.ready(x, {}, null), false);
  assert.equal(C.ready(x, { choice: String(line.id) }, line), false, 'the way it is charged is open');
  assert.equal(C.ready(x, { choice: String(line.id), form: 'listed' }, line), true);
  assert.equal(C.ready(x, { form: 'listed' }, other), false, 'another line');
  assert.equal(C.ready(x, { form: 'listed', differs: true }, other), true);
  const murder = catalog().find(e => e.cite === '18 Pa.C.S. § 2502(a)');
  assert.equal(C.ready(x, { form: 'attempt', differs: true }, murder), false);
  assert.equal(C.ready(x, { form: 'listed', differs: true }, murder), true);
  /* The form of the example was filled in with two offenses after the arrest. */
  const after = row(r, 4);
  assert.equal(C.arrestBefore(r, x), '');
  assert.equal(C.arrestBefore(r, after), '2026-11-09');
  assert.equal(C.arrestBefore(A.change(r, 'arrest', '11/09/2026'), after), '2026-11-09', 'the day is enough');
  assert.match(C.rowIssue({ ...x, date: '' }, {}, line), /blank/);
  assert.match(C.rowIssue({ ...x, date: '11/2026' }, {}, line), /not a full day/);
  assert.match(C.rowIssue({ ...x, date: '01/02/2020' }, {}, line), /January 1, 2024/);
  assert.match(C.rowIssue({ ...x, date: '01/02/2099' }, {}, line), /still to come/);
  assert.match(C.rowIssue({ ...x, event: 'Z' }, {}, line), /one letter/);
  assert.equal(
    C.rowIssue(x, {}, line, () => 'Not that day.'),
    'Not that day.',
  );
});
test('the list as a whole: numbers, doubles and the total', () => {
  const r = filledIn();
  assert.equal(C.listIssue(r), '', 'gaps in the filed numbers are fine');
  assert.match(C.listIssue(A.change(r, 'total', '6')), /count total is 6, and 5 charges/);
  assert.match(C.listIssue(A.change(r, 'total', '')), /total is open/);
  assert.match(C.listIssue(A.change(r, 'c2_n', '1')), /same count number/);
  assert.match(C.listIssue(A.change(r, 'c2_n', '')), /filed count number/);
  assert.equal(C.listIssue(A.begin()), '');
});

/* ---- the case ---- */
const picksFor = r =>
  Object.fromEntries(
    A.charges(r).map(c => {
      const x = C.rowIn(r, c);
      return [c, { choice: String(C.linesFor(x, catalog()).find(e => C.exactly(x, e)).id), form: 'listed' }];
    }),
  );
test('blank, no and unknown stay three things, and nothing that counsel must decide is taken over by itself', () => {
  const r = filledIn(),
    x = C.caseOf(r, picksFor(r), catalog(), {});
  assert.deepEqual(x.profile, {
    cdl: true,
    order: false,
    children: true,
    licensed: true,
    elder: true,
    publicjob: false,
    housing: false,
    noncitizen: false,
  });
  /* No guns, but the license to carry is not known. */
  assert.ok(!('gun' in x.profile));
  assert.deepEqual(x.risks, {});
  assert.deepEqual(x.history, {});
  assert.equal(x.arrest, '');
  assert.equal(x.prs, '2');
  assert.deepEqual(x.dates, { offense: '', hearing: '2027-02-11', sentencing: '2027-03-12' });
  assert.deepEqual(
    x.charges.map(c => [c.count, c.facts.offenseDate, c.facts.event, c.facts.inchoate]),
    [
      ['1', '2026-11-09', 'A', undefined],
      ['2', '2026-11-09', 'A', undefined],
      ['3', '2026-11-06', 'B', undefined],
      ['5', '2026-11-10', 'C', undefined],
      ['7', '2026-11-11', 'D', undefined],
    ],
  );
  /* An answer that does not fit what the form says is not taken either. */
  const more = { paper: 'information', county: 'Bucks', arrest: true, dui: 'some', violent: 'some', sexual: 'some' },
    y = C.caseOf(r, picksFor(r), catalog(), more);
  assert.deepEqual(y.risks, { paper: 'information', county: 'Bucks' });
  assert.deepEqual(y.history, { dui: 'some' });
  assert.equal(y.arrest, '2026-11-09T16:20');
  /* What was chosen beside an answer goes with that answer. */
  assert.deepEqual(C.caseOf(A.change(r, 'filing', ''), picksFor(r), catalog(), more).risks, { county: 'Bucks' });
  assert.deepEqual(C.caseOf(A.change(r, 'county', ' '), picksFor(r), catalog(), more).risks, { paper: 'information' });
  assert.equal(C.caseOf(A.change(r, 'prs', 'unknown'), picksFor(r), catalog(), {}).prs, null);
  assert.equal(C.caseOf(A.change(r, 'prs', ''), picksFor(r), catalog(), {}).prs, null);
});
test('an attempt is entered as one, a count can be left out, and one day for all is the day of the case', () => {
  const r = filledIn('two'),
    picks = picksFor(r);
  picks.c1.form = 'attempt';
  let x = C.caseOf(r, picks, catalog(), {});
  assert.equal(x.charges[0].facts.inchoate, true);
  assert.equal(x.dates.offense, x.charges[0].facts.offenseDate);
  picks.c1.out = true;
  x = C.caseOf(r, picks, catalog(), {});
  assert.deepEqual(
    x.charges.map(c => c.count),
    ['4'],
  );
});
test('a line that was not in force on the day has no figures, and the page can say why', async () => {
  const { specOf } = await at('/src/engine/index.mjs'),
    late = catalog().find(e => e.eff === '2/12/2024' && e.cite.includes('3011(a)(1)')),
    v = M.charge(M.newCharge(specOf(late.id), { offenseDate: '2024-01-02' }), null);
  assert.match(v.row.none.text, /listing is for offenses from February 12, 2024/);
});

/* ---- the window's own work, with a stand-in for the reader ---- */
const standIn = answer => {
  const own = { heard() {}, asked: [], closed: 0, close: () => own.closed++ };
  own.ask = async (what, x) => (own.asked.push([what, Object.keys(x)]), answer(x));
  return own;
};
test('a read, a change and the close: a changed count loses its line, and nothing is left at the end', async () => {
  const reader = standIn(() => ({ page: {}, fields: fieldsOf('two', { from: 'form' }), kind: 'pdf' })),
    job = openFormJob({ paint() {}, reader, page: async () => 'blob:page' });
  await job.read(new File(['%PDF-1.4 x'], 'a.pdf'));
  assert.deepEqual(reader.asked, [['read', ['bytes']]]);
  assert.equal(job.s.phase, 'answers');
  while (job.confirm());
  assert.equal(job.s.phase, 'case');
  job.pick('c1', { choice: '98', form: 'listed' });
  job.pick('c2', { choice: '99', form: 'listed' });
  job.sure(true);
  job.change('c1_cite', '18 2701(a)(1)');
  assert.deepEqual(Object.keys(job.s.picks), ['c2']);
  assert.equal(job.s.sure, false);
  /* The same for what counsel chose on the last page beside an answer that then changed, and for nothing else. */
  job.be({ arrest: true, paper: 'complaint', county: 'Bucks', dui: 'some' });
  job.change('arrest', '11/08/2026 10:00');
  assert.deepEqual(job.s.more, { paper: 'complaint', county: 'Bucks', dui: 'some' });
  assert.equal(job.s.picks.c2.choice, '99');
  job.change('filing', '');
  job.change('county', '');
  job.change('dui', 'no');
  assert.deepEqual(job.s.more, {});
  /* A date that was left out can stand there again, with other words beside it. */
  job.be({ out: { urgent: ['2026-12-30'], next: ['2027-01-06'] } });
  job.change('urgent', 'PFA 12/30/2026');
  assert.deepEqual(job.s.more.out, { urgent: [], next: ['2027-01-06'] });
  job.close();
  assert.equal(job.s.answers, null);
  assert.equal(job.s.source, null);
  assert.equal(reader.closed, 1);
});
test('what goes wrong says what to do, and typing the answers always works', async () => {
  const fail = e =>
      openFormJob({
        paint() {},
        reader: standIn(() => {
          throw e;
        }),
        pixels: async () => ({}),
      }),
    file = new File(['x'], 'a.jpg');
  let job = fail(Object.assign(new Error(), { code: 'form', kind: 'Lay the sheet flat.' }));
  await job.read(file);
  assert.equal(job.s.error, 'Lay the sheet flat.');
  assert.equal(job.s.busy, null);
  job = fail(Object.assign(new Error('JORDAN SAMPLE'), { code: 'odd' }));
  await job.read(file);
  assert.match(job.s.error, /The reader stopped/);
  await job.read(new File([], 'a.pdf'));
  assert.match(job.s.error, /empty/);
  job.byHand();
  assert.equal(job.s.phase, 'answers');
  assert.equal(A.toLook(job.s.answers, '01').length, 0);
});
test.after(done);

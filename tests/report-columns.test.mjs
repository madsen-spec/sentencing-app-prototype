/* A report as a page on a phone: the cells of a row stand one below the other there, so each figure has the name of its column beside it (paged, reading.js). A wrong name would be worse than none, so every table of the three reports is laid out here once more, cell by cell. All cases are made up. */
import { M, R, assert, byCite, caseOf, charge, done, flat, server, test } from './review/kit.mjs';
const { firstPage, page, paged } = await server.ssrLoadModule('/src/app/reading.js');
test.after(done);

const AGG = byCite('2702(a)(1)', /cause SBI$/), // F-1, OGS 18
  DUI = byCite('3802(c)', /2nd off\)$/), // M-1, OGS 9
  RETAIL = byCite('3929(a)(1)', />\$1,000/), // F-3, OGS 7
  THEFT = byCite('3921(a)', />\$2,000/),
  SUMMARY = byCite('5503(a)(1)', /./),
  day = { dates: { offense: '2026-03-01' } },
  three = () => [charge(AGG, { dw: 'used' }), charge(DUI), charge(RETAIL)],
  offered = [charge(DUI, {}, { uid: 'o1' }), charge(THEFT, {}, { uid: 'o2' })],
  CASES = {
    'three charges': caseOf(three(), day),
    'three charges without a day': caseOf(three()),
    'charges with days of their own': caseOf([charge(AGG, { offenseDate: '2026-02-01' }), charge(RETAIL)]),
    'the offer': caseOf(three(), { ...day, offer: offered, side: 'offer' }),
    'as charged, beside an offer': caseOf(three(), { ...day, offer: offered }),
    'an offer of one charge': caseOf(three(), { offer: [charge(DUI, {}, { uid: 'o1' })], side: 'offer' }),
    'one charge': caseOf([charge(AGG)], day),
    'no score': caseOf(three(), { ...day, prs: null }),
    'a DUI on another line than the entries': caseOf([charge(DUI, { bac: '0.09', bacIn: 'yes' }), charge(RETAIL)], day),
    'a summary offense': caseOf([charge(SUMMARY), charge(RETAIL)], day),
    'eight charges': caseOf(
      [98, 85, 1104, 2034, 595, 1586, 25, 129].map(id => charge(id)),
      {
        ...day,
        prs: '3',
        profile: { noncitizen: true, licensed: true, boards: ['nursing'] },
      },
    ),
  },
  reading = async (kind, c) => (await R.buildReport(kind, c, M.caseView(c))).reading,
  words = n => flat([n.text, ...(n.kids || []).map(words)].filter(Boolean).join(' ')),
  tables = nodes => nodes.filter(n => n.tag === 'table'),
  after = (nodes, head) => nodes.slice(nodes.findIndex(n => n.tag === 'h2' && words(n) === head) + 1),
  /* One row as a reader sees it on a phone. */
  read = r => r.kids.map(k => (k.of ? k.of + ': ' : '') + words(k)),
  row = (table, start) => read(table.kids.find(r => words(r).startsWith(start)));
/* The columns that each cell of a table stands in, laid out as a browser does it. */
function laid(table) {
  const grid = [];
  return table.kids.flatMap((r, y) => {
    let x = 0;
    return r.kids.map(cell => {
      grid[y] ||= [];
      while (grid[y][x]) x++;
      const at = [];
      for (let i = 0; i < (cell.cols || 1); i++, x++) {
        at.push(x);
        for (let j = 0; j < (cell.rows || 1); j++) (grid[y + j] ||= [])[x] = cell;
      }
      return { cell, row: r, at };
    });
  });
}

test('every figure in every table of the three reports has the name of the column it stands in', async () => {
  let named = 0;
  for (const [name, c] of Object.entries(CASES))
    for (const kind of ['short', 'full', 'client'])
      for (const t of tables(paged(await reading(kind, c)))) {
        const cells = laid(t),
          heads = t.kids[0].head
            ? cells.filter(x => x.row === t.kids[0] && x.cell.tag === 'th' && x.cell !== t.kids[0].kids[0])
            : [],
          over = at => heads.filter(h => h.at.some(i => at.includes(i))).map(h => h.cell.name || words(h.cell));
        for (const { cell, row, at } of cells) {
          const where = `${name}, ${kind}: ${words(row).slice(0, 90)}`,
            names = over(at);
          if (row === t.kids[0] || cell.tag === 'th' || heads.length < 2 || at.length > 2 || row.kids.length < 2) {
            assert.equal(cell.of, undefined, where);
            continue;
          }
          named++;
          assert.equal(names.length, at.length, where);
          names.forEach(n =>
            assert.ok(cell.of.toLowerCase().includes(n.toLowerCase()), `${cell.of} / ${n} / ${where}`),
          );
          assert.equal(/, either way$/.test(cell.of), cell.rows > 1, where);
          assert.equal(/ and /.test(cell.of), at.length > 1, where);
        }
      }
  assert.ok(named > 900, `only ${named} cells`);
});
test('the figures of the lawyer’s report read by themselves', async () => {
  const [first, ...rest] = tables(paged(await reading('short', CASES['three charges'])));
  assert.deepEqual(row(first, '3. Retail theft').slice(1), [
    'Guideline range for the minimum: 1 to 4 months',
    'Mandatory minimum: None found',
    'Maximum: 7 years',
    'Fine: Up to $15,000',
  ]);
  /* Another result has a row for each way of running the sentences. What is the same both ways stands in the first of them. */
  const other = rest.find(t => /^If one fact changes/.test(words(t))),
    i = other.kids.findIndex(r => /^With a victim under 13/.test(words(r)));
  assert.deepEqual(
    other.kids
      .slice(i, i + 2)
      .map(read)
      .map(l => l.slice(-5).filter(x => !/^With a victim/.test(x))),
    [
      [
        'Concurrent',
        'Guideline range for the minimum: 66 to 78 months',
        'Mandatory minimum: 5 years',
        'Maximum: 20 years',
        'Fine, either way: $1,500 to $50,000',
      ],
      [
        'Consecutive',
        'Guideline range for the minimum: 71 to 89 months',
        'Mandatory minimum: 5 years plus 90 days',
        'Maximum: 32 years',
      ],
    ],
  );
});
test('the offer: each figure says its side, one for both says both, and a note under them says neither', async () => {
  const nodes = paged(await reading('short', CASES['the offer'])),
    [t] = tables(after(nodes, 'What the offer changes'));
  assert.match(row(t, 'Guideline range')[1], /^As charged: 66 to 78 months/);
  assert.match(row(t, 'Guideline range')[2], /^Offer: 4 to 7 months/);
  assert.match(row(t, 'Driving')[1], /^As charged and offer: Applies\./);
  const note = t.kids.filter(r => r.kids.length === 1);
  assert.ok(note.length > 3);
  for (const r of note) assert.match(read(r)[0], /^(?:Not listed|Still applies|Can still|Listed only|Label|Number)/);
});
test('what a column takes for granted stays once in its head, and the figures have the short name', async () => {
  const nodes = paged(await reading('short', caseOf(three(), { offer: offered, side: 'offer' }))),
    [t] = tables(after(nodes, 'What the offer changes')),
    heads = t.kids[0].kids.slice(1);
  for (const [i, name] of ['As charged', 'Offer'].entries()) {
    assert.match(words(heads[i]), new RegExp(`^${name}\\. Assumes `));
    assert.ok(!heads[i].named, 'the assumption is hidden on a phone');
    assert.match(row(t, 'Guideline range')[i + 1], new RegExp(`^${name}: \\d`));
  }
  assert.ok(!t.kids[0].named);
});
test('the client summary: the sentence between two rows ends no table, so every row has its two names', async () => {
  const c = CASES['three charges'],
    was = after(await reading('client', c), 'The numbers in short'),
    all = after(paged(await reading('client', c)), 'The numbers in short'),
    [t] = tables(all);
  /* In the tree of the PDF the rows after that sentence are a table without a head. */
  assert.ok(!tables(was)[1].kids[0].head);
  assert.match(words(t), /Could be longer if /);
  for (const [start, both, apart] of [
    ['Ordinary longest', '20 years', '32 years'],
    ['Shortest sentence', '90 days', '90 days'],
    ['Ordinary guideline range', '66 to 78 months', '71 to 89 months'],
  ])
    assert.deepEqual(row(t, start).slice(1), [`Sentences at the same time: ${both}`, `One after another: ${apart}`]);
  /* Both names stand beside the figures, so the row of names has nothing left to say on a phone. */
  assert.ok(t.kids[0].named);
  /* One charge has one column, and its figures need no name. */
  const [one] = tables(after(paged(await reading('client', CASES['one charge'])), 'The numbers in short'));
  assert.ok(!one.kids.some(r => r.named || r.kids.some(k => k.of || k.named)));
});
test('the page has the words of the PDF in the same order, also where only its first page is shown', async () => {
  const all = l => flat(l.map(words).join(' '));
  for (const [name, c] of Object.entries(CASES))
    for (const kind of ['short', 'full', 'client']) {
      const nodes = await reading(kind, c),
        { opening, rest } = firstPage(nodes);
      for (const l of [nodes, opening, rest]) assert.equal(all(paged(l)), all(l), `${name}, ${kind}`);
      assert.equal(paged(nodes).links, nodes.links);
      assert.equal(paged(nodes).title, nodes.title);
    }
});
test('a table whose cells do not fill its columns gets no names', () => {
  const td = (text, more) => ({ tag: 'td', text, ...more }),
    th = (text, more) => ({ tag: 'th', text, ...more }),
    head = { tag: 'tr', head: true, kids: [td(''), th('Concurrent'), th('Consecutive')] },
    table = (...rows) => ({ tag: 'table', kids: [head, ...rows.map(kids => ({ tag: 'tr', kids }))] }),
    of = (...rows) =>
      paged([table(...rows)])[0]
        .kids.slice(1)
        .map(r => r.kids.map(k => k.of));
  assert.deepEqual(of([th('Maximum'), td('2 years'), td('4 years')]), [[undefined, 'Concurrent', 'Consecutive']]);
  assert.deepEqual(of([th('Maximum'), td('2 years')]), [[undefined, undefined]]);
  assert.deepEqual(of([th('Maximum'), td('1'), td('2'), td('3')]), [[undefined, undefined, undefined, undefined]]);
  /* Then the heads stay in sight, because no figure has their words. */
  assert.ok(!paged([table([th('Maximum'), td('2 years')])])[0].kids[0].named);
});
test('the web page of a report has the same names', async () => {
  const t = page(await reading('client', CASES['three charges']));
  assert.match(t, /<td data-of="Sentences at the same time">20\syears<\/td>/);
  assert.match(t, /<tr class="named">/);
  assert.match(t, /td\[data-of\]::before\{content:attr\(data-of\) ": "/);
});
test('a line that is bold in the PDF is bold on the page, and no other is', async () => {
  const c = CASES['three charges'],
    doc = await R.buildReport('client', c, M.caseView(c)),
    WARNING = 'Your sentence is still being checked. Do not decide whether to plead from these figures.',
    all = (l, found = []) => (l.forEach(n => (n.bold && found.push(words(n)), all(n.kids || [], found))), found),
    drawn = flat(
      doc.said
        .filter(t => t.bold)
        .map(t => t.s)
        .join(' '),
    ),
    bold = all(doc.reading);
  assert.ok(bold.includes(WARNING), bold.join(' | '));
  for (const t of bold) assert.ok(drawn.includes(t), t);
  const html = flat(page(doc.reading));
  assert.ok(html.includes(`<p class="bold">${WARNING}</p>`));
  assert.match(html, /\.bold\{font-weight:600\}/);
  /* Small print keeps its own look. */
  assert.match(html, /<p class="soft">/);
});
test('two figures in one cell stand on two lines, as in the PDF', async () => {
  const nodes = await reading('short', CASES['the offer']),
    [t] = tables(after(paged(nodes), 'What the offer changes')),
    html = page(nodes);
  /* The words of a cell keep the end of a line, and the page shows it. */
  assert.equal(t.kids.find(r => words(r).startsWith('Ordinary maximum')).kids[1].kids[0].text.split('\n').length, 2);
  assert.match(html, /20\syears concurrent\n32\syears consecutive/);
  assert.match(html, /td p\{white-space:pre-line\}/);
});

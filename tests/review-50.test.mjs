/* The links of the Full report, and the report as a page that can be read [P03].
   The page numbers in “At a glance” were places on a page that a mouse could press. The tree that a screen reader follows did not know them, so a reader heard no link, and Tab had no order to follow. */
import { M, R, assert, caseOf, charge, done, flat, server, test } from './review/kit.mjs';

const { page: whole } = await server.ssrLoadModule('/src/app/reading.js');
test.after(done);

const P = { gun: true, noncitizen: true, licensed: true, boards: ['nursing'] },
  three = () => caseOf([charge(98), charge(2034), charge(595)], { prs: '1', profile: P }),
  CASES = {
    'three counts': three(),
    'one count, nothing known': caseOf([charge(430)], { prs: null, profile: {} }),
    'an offer': caseOf([charge(98, {}, { n: 1 }), charge(2034, {}, { n: 2 })], {
      prs: '2',
      profile: P,
      offer: [charge(2034, {}, { n: 2, uid: 'o2' })],
      side: 'offer',
    }),
    'eight counts': caseOf(
      [98, 85, 1104, 2034, 595, 1586, 25, 129].map(id => charge(id)),
      { prs: '3', profile: P },
    ),
  },
  H = 792;
const build = (kind, c) => R.buildReport(kind, c, M.caseView(c));

/* A PDF as its objects: number → what stands in it. */
function read(doc) {
  const raw = Buffer.from(doc.output('arraybuffer')).toString('latin1'),
    all = new Map([...raw.matchAll(/(?:^|\n)(\d+) 0 obj\n([\s\S]*?)\nendobj/g)].map(m => [+m[1], m[2]])),
    kids = /\/Type \/Pages\n\/Kids \[([^\]]*)\]/.exec(raw)[1],
    pages = [...kids.matchAll(/(\d+) 0 R/g)].map(m => +m[1]),
    root = +/\/StructTreeRoot (\d+) 0 R/.exec(raw)[1],
    tree = +/\/ParentTree (\d+) 0 R/.exec(all.get(root))[1],
    inner = /\/Nums \[([\s\S]*)\]>>/.exec(all.get(tree))[1],
    nums = [...inner.matchAll(/(\d+) (?:\[([^\]]*)\]|(\d+) 0 R)/g)].map(m => [
      +m[1],
      m[3] ? +m[3] : m[2].match(/\d+(?= 0 R)/g).map(Number),
    ]);
  return { raw, all, pages, root, nums, next: +/\/ParentTreeNextKey (\d+)/.exec(all.get(root))[1] };
}
const words = hex => Buffer.from(hex.replace(/^FEFF/i, ''), 'hex').swap16().toString('utf16le');
/* Every place on a page that can be pressed. */
function links(pdf) {
  const out = [];
  pdf.pages.forEach((id, i) => {
    const l = /\/Annots \[([\s\S]*?)\]\n/.exec(pdf.all.get(id) + '\n');
    if (!l) return;
    assert.doesNotMatch(l[1], /<</, 'an annotation without a number of its own, on page ' + (i + 1));
    for (const [, n] of l[1].matchAll(/(\d+) 0 R/g)) {
      const body = pdf.all.get(+n);
      assert.match(body, /\/Subtype \/Link/);
      const rect = /\/Rect \[([^\]]*)\]/.exec(body)[1].trim().split(/\s+/).map(Number),
        dest = /\/Dest \[(\d+) 0 R \/XYZ (\S+) (\S+) (\S+)\]/.exec(body),
        said = /\/Contents <([0-9A-Fa-f]+)>/.exec(body),
        key = /\/StructParent (\d+)/.exec(body);
      out.push({
        id: +n,
        page: i + 1,
        rect,
        to: dest && pdf.pages.indexOf(+dest[1]) + 1,
        top: dest && +dest[3],
        words: said && words(said[1]),
        key: key && +key[1],
      });
    }
  });
  return out;
}
const walk = (l, f, up = []) =>
  l.forEach(n => {
    f(n, up);
    walk(n.kids || [], f, [...up, n]);
  });
const nodes = (doc, test) => {
  const out = [];
  walk(doc.reading, (n, up) => test(n) && out.push({ ...n, up }));
  return out;
};

for (const [name, c] of Object.entries(CASES))
  test(`Full report, ${name}: every link stands in the tree beside its words, and the tree leads back from each place that can be pressed`, async () => {
    const doc = await build('full', c),
      pdf = read(doc),
      all = links(pdf),
      by = new Map(pdf.nums);
    assert.ok(all.length > 8, `${all.length} links`);
    assert.equal(pdf.nums.length, by.size, 'a key stands twice in the parent tree');
    assert.deepEqual(
      pdf.nums.map(x => x[0]),
      pdf.nums.map(x => x[0]).sort((a, b) => a - b),
      'the keys do not go up',
    );
    assert.ok(pdf.next > Math.max(...by.keys()), 'the next key is taken');
    for (const l of all) {
      assert.equal(typeof l.key, 'number', 'no StructParent');
      const el = by.get(l.key);
      assert.equal(typeof el, 'number', `key ${l.key} leads to ${el}`);
      const body = pdf.all.get(el);
      assert.match(body, /\/S \/Link\b/);
      assert.match(body, new RegExp(`/Type /OBJR (?:/Pg \\d+ 0 R )?/Obj ${l.id} 0 R\\b`));
      /* The words that are seen belong to the same element. */
      const own = /\/K \[(\d+)/.exec(body);
      assert.ok(own, 'a link without words: ' + body);
      const on = +/\/Pg (\d+) 0 R/.exec(body)[1];
      assert.equal(pdf.pages.indexOf(on) + 1, l.page);
      const marks = by.get(l.page - 1);
      assert.equal(marks[+own[1]], el, 'the words of the link belong to another element');
      /* And its parent knows it. */
      const parent = +/\/P (\d+) 0 R/.exec(body)[1];
      assert.match(pdf.all.get(parent), new RegExp(`\\[(?:[^\\]]* )?${el} 0 R`));
    }
  });

test('a link says where it goes, and goes to the heading itself, not to the top of its page', async () => {
  const doc = await build('full', CASES['three counts']),
    all = links(read(doc)),
    to = all.filter(l => /^Go to /.test(l.words || ''));
  assert.equal(
    to.length,
    nodes(doc, n => n.tag === 'tr' && n.kids.some(k => (k.kids || []).some(x => x.tag === 'a'))).length,
  );
  assert.ok(to.length > 8);
  for (const l of to) {
    const [, label, page] = /^Go to (.+), page (\d+)$/.exec(l.words);
    assert.equal(+page, l.to, l.words);
    const head = doc.said.find(t => t.bold && t.page === l.to && flat(t.s) === label);
    assert.ok(head, `no heading “${label}” on page ${l.to}`);
    const above = l.top - (H - head.y);
    assert.ok(above > 8 && above < 40, `${label}: the page opens ${Math.round(above)} points above the heading`);
    /* The place that can be pressed holds the name and the number of its row. */
    assert.ok(
      doc.said.some(
        t => t.page === l.page && !t.bold && flat(t.s) === label && H - t.y > l.rect[1] && H - t.y < l.rect[3],
      ),
      label + ' stands outside its link',
    );
    assert.ok(l.rect[2] - l.rect[0] > 400 && l.rect[3] - l.rect[1] >= 12);
  }
  assert.ok(to.some(l => l.words.startsWith('Go to Firearms, page ')));
});

test('each of those parts leads back to “At a glance”, in words that are printed', async () => {
  const doc = await build('full', CASES['three counts']),
    all = links(read(doc)),
    back = all.filter(l => /^Go back to /.test(l.words || '')),
    glance = doc.said.find(t => t.bold && t.s === 'At a glance');
  assert.equal(back.length, all.length - back.length);
  for (const l of back) {
    assert.equal(l.words, `Go back to At a glance, page ${glance.page}`);
    assert.equal(l.to, glance.page);
    assert.ok(l.top > H - glance.y);
  }
  /* They stand on the line of the heading, so no page is longer for them. */
  for (const t of doc.said.filter(t => /^At a glance: page \d+$/.test(flat(t.s))))
    assert.ok(
      doc.said.some(h => h.bold && h.page === t.page && Math.abs(h.y - t.y) < 3),
      'the way back stands on a line of its own',
    );
});

test('a second copy of the same PDF is the same, and the other two reports have no place to press outside the tree', async () => {
  const c = CASES['three counts'],
    doc = await build('full', c),
    [a, b] = [links(read(doc)), links(read(doc))];
  assert.ok(a.length);
  assert.deepEqual(a, b);
  for (const kind of ['short', 'client']) assert.deepEqual(links(read(await build(kind, c))), [], kind);
});

test('control: a table that runs on to the next page stays one table, and its column names are read once', async () => {
  const doc = await build('full', CASES['eight counts']),
    tables = nodes(doc, n => n.tag === 'table'),
    long = tables.filter(t => {
      const on = new Set();
      walk([t], n => (n.marks || []).forEach(([p]) => on.add(p)));
      return on.size > 1;
    });
  assert.ok(long.length, 'no table runs on to another page here');
  for (const t of long) assert.ok(t.kids.filter(r => r.head).length < 2, 'column names twice');
});

test('the report as a page: a row of “At a glance” leads to its part, each part leads back, and each address stands once', async () => {
  for (const c of [CASES['three counts'], CASES['an offer']]) {
    const doc = await build('full', c),
      html = whole(doc.reading, { title: 'x' }),
      ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]),
      heads = new Map(
        [...html.matchAll(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map(m => [
          m[1],
          flat(m[2]).replace(/&amp;/g, '&'),
        ]),
      ),
      inside = [...html.matchAll(/<a href="#([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)];
    assert.equal(new Set(ids).size, ids.length, 'an address stands twice');
    assert.ok(inside.length > 16, `${inside.length} links`);
    for (const [, id, more, text] of inside) {
      assert.ok(heads.has(id), '#' + id + ' leads nowhere');
      const name = /aria-label="([^"]+)"/.exec(more)?.[1] || flat(text);
      if (heads.get(id) === 'At a glance') assert.match(name, /At a glance/);
      else {
        assert.equal(flat(text).replace(/&amp;/g, '&'), heads.get(id));
        assert.equal(name.replace(/&amp;/g, '&'), 'Go to ' + heads.get(id));
      }
    }
  }
});

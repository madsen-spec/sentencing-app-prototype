/* The app's screens and reports as words, read in Node without a browser. Preact draws the app's own components on a stand-in for the page: elements, text and listeners, no layout.
   tests/ui.mjs checks what things look like. This shows what they say, so a test or tools/impact.mjs can read every surface of one case in a moment. */
import fs from 'node:fs';
import path from 'node:path';
import { h, options, render } from 'preact';
import { jsPDF } from 'jspdf';

/* ---- a stand-in for the page ---- */
class Node {
  constructor(type, name) {
    Object.assign(this, { nodeType: type, nodeName: name, localName: name, childNodes: [], parentNode: null });
    Object.assign(this, { attrs: {}, on: {}, dataset: {}, style: { setProperty() {} } });
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  get children() {
    return this.childNodes.filter(n => n.nodeType === 1);
  }
  get firstChild() {
    return this.childNodes[0] || null;
  }
  get nextSibling() {
    const l = this.parentNode ? this.parentNode.childNodes : [];
    return l[l.indexOf(this) + 1] || null;
  }
  get ownerDocument() {
    return globalThis.document;
  }
  insertBefore(n, ref) {
    n.remove();
    const at = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    this.childNodes.splice(at, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n) {
    return this.insertBefore(n, null);
  }
  append(...l) {
    l.forEach(n => this.appendChild(n));
  }
  removeChild(n) {
    this.childNodes.splice(this.childNodes.indexOf(n), 1);
    n.parentNode = null;
    return n;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  removeAttribute(k) {
    delete this.attrs[k];
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }
  addEventListener(type, f) {
    (this.on[type] ||= new Set()).add(f);
  }
  removeEventListener(type, f) {
    this.on[type]?.delete(f);
  }
  getBoundingClientRect() {
    return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 };
  }
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
  closest() {
    return null;
  }
  contains() {
    return false;
  }
  matches() {
    return false;
  }
  focus() {}
  blur() {}
  scrollTo() {}
  scrollIntoView() {}
}
/* The names of the parts drawn so far, so that a tool can say which part of a screen it has not read. */
const drawn = new Set();
let page = null;
function openPage() {
  if (page) return page;
  const before = options.vnode;
  options.vnode = v => {
    if (before) before(v);
    if (typeof v.type === 'function') drawn.add(v.type.name);
  };
  page = new Node(9, '#document');
  const text = t => Object.assign(new Node(3, '#text'), { data: String(t) }),
    none = () => {},
    globals = {
      document: Object.assign(page, {
        createElement: n => new Node(1, n),
        createElementNS: (space, n) => new Node(1, n),
        createTextNode: text,
        documentElement: new Node(1, 'html'),
        body: new Node(1, 'body'),
        activeElement: null,
      }),
      window: globalThis,
      innerWidth: 390,
      innerHeight: 844,
      matchMedia: () => ({ matches: false, addEventListener: none, removeEventListener: none }),
      getComputedStyle: () => ({ fontSize: '17px', getPropertyValue: () => '' }),
      ResizeObserver: class {
        observe() {}
        disconnect() {}
      },
      addEventListener: none,
      removeEventListener: none,
    };
  for (const [k, v] of Object.entries(globals)) if (globalThis[k] === undefined) globalThis[k] = v;
  /* What would run after the page is painted needs a real page. A change made by a tap is drawn at once. */
  options.requestAnimationFrame = none;
  options.debounceRendering = f => f();
  return page;
}
const all = (n, fits, out = []) => {
  if (fits(n)) out.push(n);
  n.childNodes.forEach(x => all(x, fits, out));
  return out;
};
function press(n) {
  const e = { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} };
  for (const f of n.on.click || []) f.call(n, e);
}

/* ---- its words ---- */
const BLOCK = new Set(
  'p li ul ol div section header footer main aside nav article form h1 h2 h3 h4 table caption tr dl dt dd button label input select option textarea'.split(
    ' ',
  ),
);
export const flat = s =>
  String(s)
    .replace(/[\u200b\u2060]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
/* One line for each block. spoken: what a screen reader says, with the label in place of what a control shows and without what is hidden from it. */
function lines(root, spoken) {
  const out = [];
  let line = '',
    gap = false;
  const end = () => {
      const t = flat(line);
      if (t) out.push(t);
      line = '';
      gap = false;
    },
    add = t => {
      if (gap && line && !/\s$/.test(line) && !/^[\s.,;:)⁠]/.test(t)) line += ' ';
      gap = false;
      line += t;
    };
  const walk = n => {
    if (n.nodeType === 3) return add(n.data);
    if (spoken && n.attrs['aria-hidden'] === 'true') return;
    const block = BLOCK.has(n.localName),
      label = spoken && n.attrs['aria-label'];
    if (block) end();
    else if (n.childNodes.length) gap = true;
    if (label) add(label);
    /* A group's label comes before what is in it. The label of a control or a picture stands in its place. */
    if (!label || /^(?:ul|ol|table|section|nav|aside|main|form|div)$/.test(n.localName)) n.childNodes.forEach(walk);
    if (block) end();
    else gap = true;
  };
  walk(root);
  end();
  return out;
}

/* ---- the reports ---- */
jsPDF.API.events.push([
  'initialized',
  function () {
    const doc = this,
      real = doc.text,
      own = (doc.words = []);
    doc.text = function (s, x, y) {
      for (const one of [].concat(s)) own.push({ page: doc.getCurrentPageInfo().pageNumber, s: String(one) });
      return real.apply(doc, arguments);
    };
  },
]);

export const SIDES = { charged: 'As charged', offer: 'Offer' },
  REPORTS = { short: 'Short report', full: 'Full report', client: 'Client report' };
/* The sheets that a screen keeps open under a name, with what each is called. A new sheet goes on one of these two lists, or is drawn by itself like those of Score.jsx below. A version without it leaves it out. */
const SHEETS = {
    Case: { case: { about: 'About the defendant', score: 'Prior record score', saved: 'Saved cases' } },
    Charges: { picker: { omni: 'Unlisted offense', ogs: 'Gravity score' } },
    Guide: {
      guide: {
        prs: 'Prior record score',
        look: 'Appearance',
        data: 'Privacy and saved data',
        about: 'Sources and limits',
        law: 'Dates and changes in the law',
      },
    },
  },
  /* What these say depends on the case. */
  OF_CASE = { history: 'Dates and earlier convictions', plea: 'Plea hearing and agreement' };
/* What one copy of the app says about a case. server comes from tools/server.mjs or serve(). state is a case as the app keeps it. */
export async function reader(server) {
  openPage();
  const get = f => server.ssrLoadModule('/src/app/' + f),
    M = await get('model.js'),
    R = await get('report.js'),
    store = await get('store.js'),
    screens = {};
  /* A screen that an older version does not have is left out. */
  for (const n of [
    'Case',
    'Court',
    'Detail',
    'Compare',
    'Charges',
    'Matrix',
    'Guide',
    'AreaSheet',
    'Answers',
    'Score',
    'Currency',
    'DoFirst',
    'Private',
    'Export',
    'Settle',
  ])
    if (fs.existsSync(path.join(server.config.root, `src/app/screens/${n}.jsx`)))
      Object.assign(screens, await get(`screens/${n}.jsx`));
  /* What the preview before a PDF says. An older version made the file at once. */
  const output = fs.existsSync(path.join(server.config.root, 'src/app/output.js')) ? await get('output.js') : null;
  /* A case may leave out what it does not use. The app's own empty case fills it in. */
  const empty = structuredClone(store.state.current),
    whole = c => ({ ...structuredClone(empty), ...c });
  /* Draws one screen, opens every fold on it and reads it. patch goes into the app's state: the open charge, the tab or an open sheet. sheet: reads the open sheet without the screen behind it. */
  function screen(name, state, patch = {}, props = {}, sheet = false) {
    const s = store.state,
      was = { ...s },
      root = new Node(1, 'div'),
      body = page.body;
    body.childNodes = [];
    Object.assign(s, { ready: true, open: null, held: {}, opened: {}, court: name === 'Court', toast: null, ...patch });
    if (state) s.current = whole(state);
    try {
      render(h(screens[name], props), root);
      for (let n = 0; n < 5; n++) {
        const shut = [root, body].flatMap(r =>
          all(r, x => x.attrs?.['aria-expanded'] === 'false' && /\b(?:fold|more-due)\b/.test(x.attrs.class || '')),
        );
        if (!shut.length) break;
        shut.forEach(press);
      }
      const read = spoken => [...(sheet ? [] : lines(root, spoken)), ...lines(body, spoken)];
      return { seen: read(false), said: read(true) };
    } finally {
      render(null, root);
      body.childNodes = [];
      for (const k of Object.keys(s)) if (!(k in was)) delete s[k];
      Object.assign(s, was);
    }
  }
  /* The pages of a saved report, each as the runs of text in the order they were drawn. */
  async function report(kind, state) {
    const c = whole(state),
      doc = await R.buildReport(kind, c, M.caseView(c)),
      out = [];
    doc.words.forEach(t => (out[t.page - 1] ||= []).push(flat(t.s)));
    return out;
  }
  /* Adds a sheet to a set of pages, if this version has it. */
  const addSheet = (out, label, name, state, held, props = {}) => {
    if (!screens[name]) return;
    const s = screen(name, state, { held }, props, true);
    if (s.seen.length) out[label] = s;
  };
  const none = () => {};
  /* The pages that need no case. Someone with a license stands for the defendant, so that the list of boards is open. */
  async function alone() {
    const { guide, matrix } = await get('data.js'),
      /* With a label. A case without one is listed by the time of the reading. */
      nobody = { label: 'DEMO ONLY', profile: { licensed: true } },
      out = {
        'Case, empty': screen('Case', {}, { tab: 'case' }),
        Charges: screen('Charges', {}, { tab: 'charges' }),
        'Charges: an open line': screen(
          'Detail',
          {},
          { tab: 'charges', open: { spec: { offense: 595 }, facts: {} } },
          { onBack: none, backLabel: 'Charges' },
        ),
        /* Earlier convictions, asked before the charge is added. */
        'Charges: earlier matters': screen(
          'Detail',
          {},
          { tab: 'charges', open: { spec: { offense: 2034 }, facts: {}, prs: '1' }, held: { history: 'dui' } },
          { onBack: none, backLabel: 'Charges' },
          true,
        ),
        'Charges: a search': screen('Charges', {}, { tab: 'charges', query: 'retail theft' }),
        Matrix: screen('Matrix', {}, { tab: 'matrix' }),
        Guide: screen('Guide', {}, { tab: 'guide' }),
      };
    for (const [name, held] of Object.entries(SHEETS))
      for (const [key, list] of Object.entries(held))
        for (const [id, label] of Object.entries(list)) addSheet(out, `${name}: ${label}`, name, nobody, { [key]: id });
    for (const g of guide) addSheet(out, 'Guide: ' + g.title, 'Guide', {}, { guide: g.title });
    /* A charge tried at a score is added to a case that has none. */
    const tried = { spec: { offense: 595 }, facts: {}, prs: '2', onClose: none };
    addSheet(out, 'Charges: a tried score', 'AddScore', {}, {}, tried);
    /* The matrix shows every cell. Opened, one of each kind: its level and the form of its figures. */
    const kinds = {};
    for (const r of matrix.rows)
      for (const [prs, c] of Object.entries(r.cells))
        kinds[c.level + c.text.replace(/\d+/g, '0')] ||= { ...c, ogs: r.ogs, prs: +prs };
    const each = Object.values(kinds).map(cell => screen('Matrix', {}, { held: { cell } }, {}, true));
    out['Matrix: an open cell'] = { seen: each.flatMap(x => x.seen), said: each.flatMap(x => x.said) };
    return out;
  }
  /* Every surface of one case. With an offer, the screens of both sides and the comparison. */
  async function surfaces(state) {
    const out = {};
    for (const side of state.offer ? ['charged', 'offer'] : ['charged']) {
      const c = whole({ ...state, side }),
        name = n => (state.offer ? `${n}, ${SIDES[side].toLowerCase()}` : n),
        v = M.caseView(c);
      out[name('Case')] = screen('Case', c, { tab: 'case' });
      for (const [id, label] of Object.entries(OF_CASE))
        addSheet(out, name('Case: ' + label), 'Case', c, { case: id, changes: false });
      /* What comes first in this case, each row on the sheet that it opens, and what another case score would change. Two orders bring two rows of one rule. An older version opens a notice by its rule. */
      const rows = {};
      for (const d of v.duties || []) {
        const n = (rows[d.rule] = (rows[d.rule] || 0) + 1);
        addSheet(out, name(`Case: ${d.rule}${n > 1 ? ' ' + n : ''}`), 'Case', c, {
          'first-case': screens.opens ? screens.opens(d) : d.rule,
        });
      }
      if (c.reminders) addSheet(out, name('Case: Dates from the interview'), 'Case', c, { 'first-case': 'reminders' });
      /* The private talk before a plea. */
      if (screens.PrivateSheet)
        addSheet(out, name('Case: Private review before a plea'), 'Case', c, {
          'first-case': 'private',
          'private-rules': true,
        });
      if (c.charges.length + (c.offer || []).length > 1)
        addSheet(out, name('Case: another score'), 'ScoreChange', c, {
          'score-ask': { to: c.prs === '3' ? '4' : '3' },
        });
      out[name('Court view')] = screen('Court', c, { tab: 'case' });
      if (screens.AgeLine) out[name('Line at the top')] = screen('AgeLine', c, { tab: 'case' }, { onOpen: none });
      if (screens.Currency)
        out[name('Dates and changes in the law')] = screen('Currency', c, { tab: 'case' }, { onClose: none }, true);
      M.listOf(c).forEach((x, i) => {
        out[name(`Charge detail ${i + 1}`)] = screen(
          'Detail',
          c,
          { tab: 'case', open: { uid: x.uid } },
          { onBack: none, backLabel: 'Case' },
        );
      });
      for (const a of M.byArea(v.consequences))
        if (a.list.length)
          out[name(a.label)] = screen('AreaSheet', c, { tab: 'case' }, { a, title: 'DEMO ONLY', onClose: none });
      for (const [kind, label] of Object.entries(REPORTS)) {
        const pages = await report(kind, c);
        out[name(label)] = { seen: pages.flat(), said: [], pages };
        /* The file name holds the time, so here it is always the same one. */
        if (screens.Preview)
          out[name('Before the ' + label.toLowerCase())] = screen(
            'Preview',
            c,
            { tab: 'case' },
            { x: output.outputOf(kind, c, v, new Date(2026, 0, 2)), pages: pages.length },
          );
      }
    }
    if (state.offer) out.Comparison = screen('Compare', state, { tab: 'case' }, { c: whole(state), onClose: none });
    return out;
  }
  /* The parts of the screens that nothing read by this thread has drawn. */
  const dir = path.join(server.config.root, 'src/app'),
    parts = ['ui.jsx', ...fs.readdirSync(path.join(dir, 'screens')).map(f => 'screens/' + f)].flatMap(f =>
      [
        ...fs
          .readFileSync(path.join(dir, f), 'utf8')
          .matchAll(/^(?:export )?(?:function ([A-Z]\w*)|const ([A-Z]\w*) = (?:\([^=]*\)|\w+) =>)/gm),
      ].map(m => (m[1] || m[2]) + ', ' + f),
    ),
    unread = () => parts.filter(p => !drawn.has(p.split(',')[0]));
  return { server, M, R, store, screen, report, surfaces, alone, unread };
}

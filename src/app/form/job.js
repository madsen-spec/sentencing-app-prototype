/* One intake form, from the page to a case. Everything it knows is in this object, in memory, and goes when the window closes. The screens (Form.jsx) only draw it and call these functions. */
import { openReader } from '../../reader/client.js';
import { WEB } from '../../reader/web.mjs';
import * as A from './answers.mjs';
import { pixelsOf, urlOf } from './picture.js';

const MOST = 36 * 2 ** 20,
  SAY = {
    files: WEB
      ? 'Parts of the reader are missing at this address. Type the answers instead, or try again later.'
      : 'Parts of the reader are missing in this copy of the app. Type the answers instead, or install the app again.',
    load: 'The reader did not come over in full. Check the connection and try again, or type the answers.',
    memory: 'This device ran out of memory. Close other apps and try again, or type the answers.',
    source: 'The page could not be opened. Try another photo or PDF, or type the answers.',
    stopped: 'The reader stopped. Try again, or type the answers.',
  };
const wordsOf = e => (e?.code === 'form' ? e.kind : SAY[e?.code] || SAY.stopped),
  other = text => Object.assign(new Error('form'), { code: 'form', kind: text });
/* What is chosen on the last page beside an answer of the form. */
const BESIDE = {
  arrest: 'arrest',
  filing: 'paper',
  county: 'county',
  dui: 'dui',
  violent: 'violent',
  sexual: 'sexual',
};
const make = () => new Worker(new URL('../../reader/form/worker.js', import.meta.url), { type: 'module' });

export function openFormJob({ paint, reader = openReader(make), pixels = pixelsOf, page = urlOf }) {
  const s = {
    phase: 'page',
    /* { page, total }: which line is being read. */
    busy: null,
    error: '',
    files: null,
    /* This browser had no room to keep the reader. */
    unkept: false,
    /* The page as it was read: { url, kind }. Nothing where the answers are typed. */
    source: null,
    answers: null,
    section: A.SECTIONS[0],
    /* The box that is being checked, marked on the page beside it. */
    spot: '',
    /* What was chosen for each charge: { choice, form, differs, out }. */
    picks: {},
    more: {},
    sure: false,
  };
  let closed = false,
    stop = null;
  const set = patch => {
    if (closed) return;
    Object.assign(s, patch);
    paint();
  };
  reader.heard = files =>
    set({ files: files && files.got < files.all ? files : null, ...(files && { unkept: !files.kept }) });
  const forget = () => s.source && URL.revokeObjectURL(s.source.url);
  const start = (answers, source) => {
    forget();
    set({ answers, source, phase: 'answers', section: A.SECTIONS[0], spot: '', picks: {}, more: {}, sure: false });
  };
  async function read(file) {
    if (s.busy) return;
    stop = new AbortController();
    const { signal } = stop;
    set({ busy: {}, error: '' });
    try {
      if (!file.size) throw other('This file is empty.');
      if (file.size > MOST) throw other('This file is too large. Up to 36 MB can be read here.');
      const pdf = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer()).includes('%PDF-'),
        x = pdf
          ? { bytes: new Uint8Array(await file.arrayBuffer()) }
          : {
              picture: await pixels(file).catch(() => {
                throw other('This picture could not be opened. Choose a JPEG or PNG photo, or a PDF.');
              }),
            };
      const out = await reader.ask('read', x, { signal, on: ({ page, total }) => set({ busy: { page, total } }) }),
        url = await page(out.page);
      if (closed || signal.aborted) return URL.revokeObjectURL(url);
      start(A.begin(out.fields), { url, kind: out.kind });
    } catch (e) {
      if (e?.name !== 'AbortError') set({ error: wordsOf(e) });
    } finally {
      stop = null;
      set({ busy: null });
    }
  }
  /* A changed answer takes back what was built on it: the line that was picked for that charge, what counsel chose beside that answer on the last page, and the last confirmation. */
  const answers = (next, key = '') => {
    const row = /^c\d+_/.test(key) ? key.split('_')[0] : '',
      { [row]: gone, ...picks } = s.picks,
      { [BESIDE[key]]: old, ...more } = s.more;
    if (more.out) more.out = { ...more.out, [key]: [] };
    set({ answers: next, picks, more, sure: false, error: '' });
  };
  return {
    s,
    read,
    byHand: () => start(A.begin(), null),
    cancel: () => stop?.abort(),
    change: (key, value) => answers(A.change(s.answers, key, value), key),
    look: key => answers(A.look(s.answers, key)),
    addRow: kind => answers(A.addRow(s.answers, kind)),
    goto: section => set({ section, spot: '', phase: 'answers' }),
    spot: key => key !== s.spot && set({ spot: key }),
    /* → the section that is open next, or nothing when all five are confirmed. */
    confirm() {
      const next = A.confirm(s.answers, s.section),
        to = next.done[s.section] ? A.nextOpen(next) : s.section;
      set({ answers: next, section: to || s.section, phase: to ? 'answers' : 'case', spot: '', sure: false });
      return to;
    },
    to: phase => set({ phase, error: '', spot: '' }),
    pick: (row, patch) => set({ picks: { ...s.picks, [row]: { ...s.picks[row], ...patch } }, sure: false }),
    be: more => set({ more: { ...s.more, ...more }, sure: false }),
    sure: on => set({ sure: on }),
    say: error => set({ error }),
    any: () => !!s.answers || !!s.busy,
    close() {
      stop?.abort();
      reader.close();
      forget();
      closed = true;
      s.answers = s.source = null;
    },
  };
}

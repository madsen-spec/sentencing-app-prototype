/* The reader's own thread. It holds the pages of one import and nothing of the case.
   It loads files of this app only and has no way to send anything out (fence.mjs). Ending the thread is how a read is stopped and how everything it holds is given up. */
import './fence.mjs';
import lock from '../../reader/lock.json';
import { LIST, folder, source as filesFrom } from './files.mjs';
import { WEB } from './web.mjs';
import { ENGINE, RUNTIME } from './about.mjs';
import { start } from './runtime.mjs';
import { packet, pictureOf } from './packet.mjs';
import { broken, failed } from './failed.mjs';
import { forgetRefused, refused } from './refused.mjs';

let base = '';
const at = name => new URL(name, base).href;
const say = (id, x, give = []) => self.postMessage({ id, ...x }, give);
let engine = null,
  source = null,
  newest = 0,
  /* What was asked before a start failed fails with it. Otherwise every photo that waits would ask for all the files once more. */
  spoilt = { id: 0 };
let file = null;
const begin = async id => {
  file ||= filesFrom(base, LIST, files => self.postMessage({ files }));
  file.start();
  try {
    const out = await start({
      file,
      load: name => import(/* @vite-ignore */ at(name)),
      python: { indexURL: at('pyodide/') },
      list: LIST,
      calm: WEB,
      step: name => say(id, { step: name }),
    });
    file.done();
    return out;
  } catch (e) {
    file.fail();
    engine = null;
    spoilt = { id: newest, error: e };
    throw e;
  }
};
const boot = async id => {
  if (id <= spoilt.id) throw spoilt.error;
  return (engine ||= begin(id));
};
const hash = async bytes =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');

const does = {
  async start(id) {
    await boot(id);
    return { engine: ENGINE, runtime: RUNTIME, files: lock.id };
  },
  async check(id) {
    const t = performance.now(),
      { reader, memory } = await boot(id),
      result = JSON.parse(reader.check());
    return { ...result, seconds: (performance.now() - t) / 1000, memory: memory() };
  },
  async pages(id, { bytes }) {
    const { reader } = await boot(id);
    try {
      const [total, thumb] = reader.pages(bytes);
      return { total, thumb };
    } catch (e) {
      throw failed(e, 'source');
    }
  },
  async look(id, { bytes, cut }) {
    const { reader } = await boot(id);
    try {
      const [about, thumb] = reader.look(bytes, cut !== false);
      return { ...JSON.parse(about), thumb };
    } catch (e) {
      throw failed(e, 'source');
    }
  },
  async fix(id, { bytes, corners, turn, even }) {
    const { reader } = await boot(id);
    try {
      const [about, thumb, picture] = reader.fix(bytes, JSON.stringify(corners || null), turn || 0, !!even);
      return { ...JSON.parse(about), thumb, bytes: picture };
    } catch (e) {
      throw failed(e, 'source');
    }
  },
  /* pages: the bytes of each picture in the order of the complaint, or one PDF. */
  async read(id, { pages, kind }) {
    const { reader } = await boot(id);
    let bytes,
      format,
      packed = false;
    if (kind === 'pdf') [bytes, format] = [pages[0], 'pdf'];
    else if (pages.length === 1) [bytes, format] = [pages[0], pictureOf(pages[0]).type];
    else [bytes, format, packed] = [packet(pages), 'pdf', true];
    source = null;
    const sha256 = await hash(bytes);
    let text;
    try {
      text = reader.read(bytes, format, (page, total) => say(id, { page, total }));
    } catch (e) {
      throw failed(e, 'source');
    }
    const extraction = JSON.parse(text);
    if (extraction.source_sha256 !== sha256 || extraction.version !== ENGINE)
      throw Object.assign(new Error('mismatch'), { code: 'source' });
    /* One photo is one page. A file can hold more than one picture. */
    if (kind !== 'pdf' && extraction.page_count !== pages.length)
      throw Object.assign(new Error('pages'), { code: 'source' });
    const code = broken(extraction);
    if (code) throw Object.assign(new Error('page'), { code });
    source = { bytes, text, sha256 };
    /* What a PDF with a text of its own prints around each charge (printed.mjs). It stands beside the reading and is no part of it, so a file that does not give it is read all the same. */
    let printed = null;
    if (kind === 'pdf')
      try {
        printed = JSON.parse(reader.printed(bytes));
      } catch {}
    /* The mark names the set of files too, so it changes with every engine and model. */
    return { sha256, packed, extraction, printed, runtime: `${RUNTIME} ${lock.id}` };
  },
  /* One page of the document that was read, as the reader saw it. */
  async page(id, { sha256, number }) {
    const { reader } = await boot(id);
    if (!source || source.sha256 !== sha256) throw Object.assign(new Error('gone'), { code: 'gone' });
    return { bytes: reader.page(source.bytes, source.text, number) };
  },
  /* The reader's own check of a finished review. It refuses one that is incomplete or belongs to another document. */
  async apply(id, { review }) {
    const { reader } = await boot(id);
    if (!source || source.sha256 !== review.source_sha256) throw Object.assign(new Error('gone'), { code: 'gone' });
    try {
      return JSON.parse(reader.apply(source.text, JSON.stringify(review)));
    } catch (e) {
      throw failed(e, 'review');
    }
  },
};
/* One thing at a time, in the order asked. Only a code goes back when something fails: a message could quote the document. */
let last = Promise.resolve();
self.onmessage = ({ data: { id, what, ...x } }) => {
  if (x.base) return void (base = folder(x.base));
  newest = id;
  last = last.then(async () => {
    forgetRefused();
    try {
      const out = await does[what](id, x);
      if (refused()) throw Object.assign(new Error('refused'), { code: 'memory' });
      say(
        id,
        { done: out },
        [out.bytes, out.thumb].filter(Boolean).map(b => b.buffer),
      );
    } catch (e) {
      const { code } = failed(Object(e), 'stopped');
      say(id, {
        failed: refused() && !['files', 'gone'].includes(code) ? 'memory' : code,
        name: e?.name || '',
      });
    }
  });
};

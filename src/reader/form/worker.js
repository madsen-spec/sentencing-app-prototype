/* The thread that reads an intake form. It holds one page while it reads and nothing of the case. Like the thread of the complaint reader it loads files of this app only and cannot send anything out (fence.mjs), and ending it gives up everything it holds. */
import '../fence.mjs';
import { failed } from '../failed.mjs';
import { folder, source } from '../files.mjs';
import { NEEDS } from './needs.mjs';
import { engines, readForm } from './read.mjs';

let base = '',
  ready = null;
const say = (id, x, give = []) => self.postMessage({ id, ...x }, give);
let file = null;
const start = async () => {
  file ||= source(base, NEEDS, files => self.postMessage({ files }));
  file.start();
  try {
    const out = await engines({ file, load: name => import(/* @vite-ignore */ new URL(name, base).href) });
    file.done();
    return out;
  } catch (e) {
    file.fail();
    ready = null;
    throw e;
  }
};
const boot = () => (ready ||= start());
const does = {
  async read(id, x) {
    return readForm(await boot(), x, (page, total) => say(id, { page, total }));
  },
};
self.onmessage = async ({ data: { id, what, ...x } }) => {
  if (x.base) return void (base = folder(x.base));
  try {
    const out = await does[what](id, x);
    say(id, { done: out }, [out.page.data.buffer]);
  } catch (e) {
    /* The words of the form's own reader say what to do with the picture. Any other message could quote the page, so only its code goes back. */
    const { code } = failed(Object(e), 'source');
    say(id, { failed: code, name: code === 'form' ? e.message : e?.name || '' });
  }
};

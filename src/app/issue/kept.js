/* The reports on this device, under a key of their own. “Erase saved data” takes them out with the cases (store.js). Where the device does not keep them, this page holds them until it closes. */
import { device } from '../platform.js';
import { MOST, isReport, without, withReport } from './issue.mjs';

const KEY = 'issues';
let here = [];
/* What was typed and not kept yet. It stays until it is kept, erased or the app closes, so a look at the screen behind loses nothing. */
export const typed = { now: null };
const stored = async () => {
  const raw = await device.get(KEY);
  if (!raw) return [];
  try {
    const l = JSON.parse(raw);
    return Array.isArray(l) ? l.filter(isReport) : [];
  } catch {
    return [];
  }
};
/* → { list, safe }. safe: false when the device does not have what the list shows. */
export async function reports() {
  try {
    const l = await stored(),
      extra = here.filter(r => !l.some(x => x.id === r.id));
    return { list: [...extra, ...l], safe: !extra.length };
  } catch {
    return { list: here, safe: !here.length };
  }
}
/* Each change starts from what the device has now, so another window's report is not lost, and it counts only once it was read back. */
async function change(fn) {
  try {
    const next = fn(await stored());
    if (next.length) await device.set(KEY, JSON.stringify(next));
    else await device.del(KEY);
    const now = await stored();
    return now.length === next.length && next.every((r, i) => now[i].id === r.id);
  } catch {
    return false;
  }
}
/* Nothing is pushed out to make room: a full list takes no more, and full says so. */
export async function keepReport(r) {
  const now = await reports();
  if (now.list.length >= MOST) return { ...now, full: true };
  if (!(await change(l => withReport(l, r)))) here = withReport(here, r);
  return reports();
}
export async function dropReport(id) {
  here = without(here, id);
  await change(l => without(l, id));
  return reports();
}
/* True when nothing is left. The device is asked again: a removal that it refuses leaves nothing behind where there was nothing.
   again: a second try after an erase that did not finish. It takes only what is older than that erase. A report kept since then is often about it. */
let asked = '';
export async function dropReports(again = false) {
  if (again)
    try {
      if (!(await device.get(KEY))) return true;
      const l = await stored(),
        newer = r => r.at > asked;
      return (l.length > 0 && l.every(newer)) || change(x => x.filter(newer));
    } catch {
      return false;
    }
  asked = new Date().toISOString();
  here = [];
  typed.now = null;
  try {
    await device.del(KEY);
  } catch {
    /* what is there now decides */
  }
  try {
    return !(await device.get(KEY));
  } catch {
    return false;
  }
}

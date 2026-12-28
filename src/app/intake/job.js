/* One import, from the first page to the counts in a case. Everything it knows is in this object, in memory. It is given up as a whole when the import ends or is closed, and nothing of it is written anywhere.
   The screens (Intake.jsx) only draw it and call these functions. */
import { openReader } from '../../reader/client.js';
import { WEB } from '../../reader/web.mjs';
import { confirmProjection } from './decisions.mjs';
import { MOST, Refused, edited, fitsWith, manifestOf, needsDrawing, needsLight, pageOf } from './queue.js';
import * as R from './review.mjs';

const SAY = {
  files: WEB
    ? 'Parts of the reader are missing at this address. Nothing was added to a case. Try again later.'
    : 'Parts of the reader are missing in this copy of the app. Install the app again.',
  load: 'The reader did not come over in full. Check the connection and try again.',
  memory: 'This device ran out of memory. Close other apps, or read fewer pages at a time.',
  source: 'The reader could not open this document. It may be damaged, locked with a password or of another kind.',
  review: 'The reader did not accept this check. Go over the rows again.',
  stopped: 'The reader stopped. Nothing was added to a case. Try again.',
  gone: 'The reader stopped. Nothing was added to a case. Try again.',
};
export const wordsOf = e =>
  e instanceof Refused ? e.message : SAY[e?.code] || 'That did not work. Nothing was added to a case.';
const cancelled = e => e?.name === 'AbortError';
/* The pages as they are now, in order, with what was done to each. */
const stateOf = items => JSON.stringify(items.map(x => [x.hash, x.corners, x.turn % 4, x.even]));
const pictureUrl = bytes => URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));

export function openJob({ reader = openReader(), paint }) {
  const s = {
      phase: 'pages',
      items: [],
      /* What is being done: { what, step, page, total }. */
      busy: null,
      error: '',
      /* { got, all }: how much of the reader has come over, on the web version alone (reader/files.mjs). */
      files: null,
      /* This browser had no room for all of it. */
      unkept: false,
      /* What the check of this device found, when somebody asked for it. */
      device: null,
      reading: null,
      review: null,
      page: 1,
      row: null,
      place: null,
      /* Which row was entered by hand in the place of which: { read: entered }. */
      instead: {},
      /* Charges that a person added from the page and then left out with a reason. The reader's form of a review has no place for them. */
      dropped: [],
      mapped: null,
      choices: {},
      sure: { person: false, counsel: false },
    },
    pictures = new Map();
  let closed = false,
    stop = null;
  const set = patch => {
    if (closed) return;
    Object.assign(s, patch);
    paint();
  };
  reader.heard = files =>
    set({ files: files && files.got < files.all ? files : null, ...(files && { unkept: !files.kept }) });
  const patchItem = (id, patch) =>
    set({ items: s.items.map(x => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x)) });
  const find = id => s.items.find(x => x.id === id);
  const forget = x => x?.thumb && URL.revokeObjectURL(x.thumb);
  const dropPictures = () => {
    pictures.forEach(p => p.then(URL.revokeObjectURL, () => {}));
    pictures.clear();
  };

  /* ---- the pages ---- */
  const lost = e => ['gone', 'stopped', 'memory'].includes(e?.code);
  /* The first look at a page: where its edges are, whether it can be read, and a small picture for the list. When the reader's thread ends in the middle, it looks once more by itself. */
  async function look(id, last) {
    const x = find(id);
    if (!x) return;
    try {
      if (x.type === 'pdf') {
        const { total, thumb } = await reader.ask('pages', { bytes: x.bytes });
        if (!find(id) || closed) return;
        forget(find(id));
        return patchItem(id, { pages: total, thumb: pictureUrl(thumb), state: total > MOST ? 'long' : 'ready' });
      }
      /* The scanner of an iPhone has cut its pages already. */
      const seen = await reader.ask('look', { bytes: x.bytes, cut: x.from !== 'scanner' });
      if (!find(id) || closed) return;
      const { thumb, ...rest } = seen;
      forget(find(id));
      patchItem(id, { look: rest, corners: rest.corners, even: needsLight(rest.quality), thumb: pictureUrl(thumb) });
      await shape(id);
    } catch (e) {
      if (cancelled(e) || closed || !find(id)) return;
      if (lost(e) && !last) return look(id, true);
      fails(id, e);
    }
  }
  /* A page that the reader could not look at stays in the list. Where it was the reader that stopped, the page can be tried again. */
  const fails = (id, e) => patchItem(id, { state: 'bad', why: wordsOf(e), retry: lost(e) || e?.code === 'load' });
  /* The picture that goes to the reader, drawn anew after each change of its edges, its turn or its light. A change made in the meantime wins. */
  async function shape(id) {
    const x = find(id);
    if (!x) return;
    if (!edited(x)) return patchItem(id, { final: null, quality: x.look.quality, state: 'ready' });
    const as = JSON.stringify([x.corners, x.turn % 4, x.even]);
    patchItem(id, { state: 'busy' });
    const { thumb, bytes, quality } = await reader.ask('fix', {
        bytes: x.bytes,
        corners: x.corners,
        turn: x.turn % 4,
        even: x.even,
      }),
      now = find(id);
    if (!now || closed || JSON.stringify([now.corners, now.turn % 4, now.even]) !== as) return;
    forget(now);
    /* A cut page is measured as the photo showed it, so evening out the light does not hide that it was dark. */
    patchItem(id, {
      final: bytes,
      thumb: pictureUrl(thumb),
      quality: x.even ? x.look.quality : quality,
      state: 'ready',
    });
  }
  const reshape = (id, patch) => {
    patchItem(id, { ...patch, state: 'busy' });
    return shape(id).catch(e => !cancelled(e) && !closed && find(id) && fails(id, e));
  };
  const retry = id => {
    if (find(id)?.look) return reshape(id, {});
    patchItem(id, { state: 'new' });
    return look(id);
  };
  /* instead: the page that the new one takes the place of. Where several came, as from the page scanner, the others follow it. */
  async function add(files, from, instead) {
    const added = [];
    let after = null;
    set({ error: '' });
    for (const f of files) {
      try {
        const x = await pageOf(f, from);
        if (closed) return added;
        const at = instead ? s.items.findIndex(y => y.id === instead) : -1,
          next = after ? s.items.findIndex(y => y.id === after) + 1 : 0,
          list = [...s.items];
        if (at >= 0) list.splice(at, 1, x);
        else if (next) list.splice(next, 0, x);
        else list.push(x);
        fitsWith(
          list.filter(y => y !== x),
          [x],
        );
        if (at >= 0) {
          forget(s.items[at]);
          instead = null;
          after = x.id;
        } else if (next) after = x.id;
        set({ items: list });
        added.push(x.id);
        look(x.id);
      } catch (e) {
        set({ error: wordsOf(e) });
        if (!(e instanceof Refused)) break;
      }
    }
    return added;
  }
  const remove = id => {
    forget(find(id));
    set({ items: s.items.filter(x => x.id !== id), error: '' });
  };
  const move = (id, by) => {
    const l = [...s.items],
      i = l.findIndex(x => x.id === id),
      j = i + by;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    set({ items: l });
  };

  /* ---- reading ---- */
  const extractionOf = async signal => {
    const items = s.items,
      alone = items.length === 1,
      pages = [];
    for (const x of items) {
      if (!needsDrawing(x, alone)) pages.push(x.bytes);
      else if (x.final && edited(x)) pages.push(x.final);
      else {
        const made = await reader.ask('fix', { bytes: x.bytes, corners: null, turn: 0, even: false }, { signal });
        pages.push(made.bytes);
      }
    }
    return reader.ask(
      'read',
      { pages, kind: items[0].type === 'pdf' ? 'pdf' : 'pictures' },
      { signal, on: x => s.busy && set({ busy: { ...s.busy, ...x } }) },
    );
  };
  async function run(what, fn) {
    if (s.busy) return;
    stop = new AbortController();
    set({ busy: { what }, error: '' });
    try {
      await fn(stop.signal);
    } catch (e) {
      if (!cancelled(e)) set({ error: wordsOf(e) });
    } finally {
      stop = null;
      set({ busy: null });
    }
  }
  /* Pages that the phone's own scanner hands over one by one. Until the last one is here nothing else can be done with the list, so no page is left out of a read or lost to a second scan. from(step, signal) → { pages, over, missed } or null. → false when the scanner did not start. */
  async function take(from, instead) {
    let started = true;
    await run('pages', async signal => {
      const found = await from((page, total) => s.busy && set({ busy: { what: 'pages', page, total } }), signal);
      if (closed) return;
      if (!found) return void (started = false);
      if (found.pages.length) await add(found.pages, 'scanner', instead);
      const { missed, over } = found,
        which = missed.length === 1 ? `Page ${missed[0]}` : `Pages ${missed.join(', ')}`;
      set({
        error: [
          s.error,
          missed.length &&
            `${which} of this scan could not be taken over. Take ${missed.length === 1 ? 'it' : 'them'} again.`,
          over && `One complaint can have up to ${MOST} pages here. The last ${over} were not taken.`,
        ]
          .filter(Boolean)
          .join(' '),
      });
    });
    return started;
  }
  const read = () =>
    run('read', async signal => {
      const { sha256, packed, extraction, runtime } = await extractionOf(signal);
      if (closed) return;
      dropPictures();
      set({
        reading: { sha256, packed, extraction, runtime, manifest: manifestOf(s.items), of: stateOf(s.items) },
        review: R.begin(extraction),
        phase: 'check',
        page: 1,
        row: extraction.charges.find(r => r.evidence.page === 1)?.id || null,
        place: null,
        instead: {},
        dropped: [],
        mapped: null,
        choices: {},
        sure: { person: false, counsel: false },
      });
    });
  /* The phone may end the reader's thread while the app is in the background. The same document read again gives the same reading, so the checks made so far stay. Anything else ends them. */
  async function again(signal) {
    const { sha256, extraction } = await extractionOf(signal);
    if (sha256 !== s.reading.sha256 || JSON.stringify(extraction) !== JSON.stringify(s.reading.extraction)) {
      set({ phase: 'pages', reading: null, review: null, mapped: null });
      throw new Refused('The second reading was not the same as the first. Read the pages again.');
    }
  }
  /* One second reading for everything that waits for it. A person can stop it, and it ends in every case, so the window never stays behind it. */
  let healing = null;
  const heal = () =>
    (healing ||= (async () => {
      const own = !s.busy;
      if (own) {
        stop = new AbortController();
        set({ busy: { what: 'again' }, error: '' });
      }
      try {
        await again(stop.signal);
      } catch (e) {
        if (own && !cancelled(e)) set({ error: wordsOf(e) });
        throw e;
      } finally {
        healing = null;
        if (own) {
          stop = null;
          set({ busy: null });
        }
      }
    })());
  const picture = n => {
    if (!pictures.has(n)) {
      const ask = () => reader.ask('page', { sha256: s.reading.sha256, number: n }),
        made = ask()
          .catch(e => {
            if (!lost(e)) throw e;
            return heal().then(ask);
          })
          .then(x => pictureUrl(x.bytes));
      made.catch(() => pictures.delete(n));
      pictures.set(n, made);
      /* A few pages at a time are enough. */
      if (pictures.size > 4) {
        const [old] = pictures.keys();
        pictures.get(old).then(URL.revokeObjectURL, () => {});
        pictures.delete(old);
      }
    }
    return pictures.get(n);
  };

  /* ---- the check by the attorney ---- */
  /* Any change of the check takes back what was built on it. id: the row that was changed. The line and the day chosen for it belong to what it said before. */
  const without = id => Object.fromEntries(Object.entries(s.choices).filter(([k]) => k.split('/').at(-1) !== id));
  const review = (next, more, id) =>
    set({
      review: next,
      mapped: null,
      sure: { person: false, counsel: false },
      error: '',
      ...(id && next !== s.review && { choices: without(id) }),
      ...more,
    });
  const goto = (n, id) => {
    const rows = R.entriesOn(s.review, n);
    set({ page: n, row: id || (rows.find(e => e.status === 'pending') || rows[0])?.id || null, place: null });
  };
  /* The row that was read, also for one that was entered by hand in its place. */
  const originOf = id => Object.keys(s.instead).find(k => s.instead[k] === id) || null,
    readOf = id => R.rowOf(s.reading.extraction, originOf(id) || id),
    unlink = id => Object.fromEntries(Object.entries(s.instead).filter(([k, v]) => k !== id && v !== id));
  /* A row that is settled closes, and the next open one on the page opens. */
  const settled = (next, id) => {
    const left = R.entriesOn(next, s.page).find(e => e.status === 'pending' && e.id !== id);
    review(next, next === s.review ? {} : { row: left?.id || null, place: null }, id);
  };
  const nextOpen = () => s.reading.extraction.pages.map(p => p.page).find(n => !s.review.pages.includes(n)) || null;
  const finish = () => {
    const now = R.finishPage(s.review, s.reading.extraction, s.page);
    if (now === s.review) return;
    review(now);
    const n = nextOpen();
    if (n) goto(n);
  };
  const verify = () =>
    run('verify', async signal => {
      const x = s.reading.extraction,
        done = R.finished(s.review, x, new Date().toISOString()),
        ask = () => reader.ask('apply', { review: done }, { signal });
      const projection = await ask().catch(async e => {
        if (!lost(e)) throw e;
        await heal();
        return ask();
      });
      if (closed) return;
      try {
        confirmProjection(projection, s.reading.sha256);
      } catch (e) {
        throw new Refused(e.message);
      }
      set({ mapped: { projection, review: done }, phase: 'match' });
    });
  return {
    s,
    add,
    take,
    retry,
    remove,
    move,
    turn: id => reshape(id, { turn: ((find(id)?.turn || 0) + 1) % 4 }),
    cut: (id, corners) => reshape(id, { corners }),
    light: (id, even) => reshape(id, { even }),
    read,
    cancel: () => stop?.abort(),
    picture,
    goto,
    look: (row, place = null) => set({ row, place }),
    /* A place that a remark names. It can stand on another page. */
    show: (n, place) => set(n === s.page ? { place } : { page: n, row: null, place }),
    change: (id, f, t) => review(R.change(s.review, id, f, t), {}, id),
    /* From the match back to one row, with a field written as the list writes it. The row has to be checked again. */
    rewrite(id, f, t) {
      const page = s.review.entries.find(e => e.id === id).page;
      review(R.change(s.review, id, f, t), { phase: 'check', page, row: id, place: null }, id);
    },
    byHand(id) {
      const [next, made] = R.byHand(s.review, s.reading.extraction, id);
      review(next, { row: made, place: null, instead: { ...s.instead, [id]: made } }, id);
    },
    originOf,
    readOf,
    /* The rows that do not go into the case, each with its reason. One that was entered anew by hand is still in. */
    leftOut: () => [
      ...s.review.entries
        .filter(e => e.status === 'excluded' && !s.instead[e.id])
        .map(e => ({ id: e.id, page: e.page, text: e.values.description, note: e.note })),
      ...s.dropped,
    ],
    check: id => settled(R.check(s.review, id), id),
    /* A row that was replaced takes its own place again, and the one entered by hand goes. */
    reopen(id) {
      const made = s.instead[id];
      review(
        R.reopenRow(made ? R.leaveOut(s.review, made) : s.review, id),
        { row: id, place: null, instead: unlink(id) },
        made,
      );
    },
    /* Nothing that stood on a page goes without a trace. The reason for a row entered by hand passes to the row that was read, and a charge that a person added is remembered with its reason. One that holds nothing yet is only taken away. */
    leaveOut(id, why) {
      const e = s.review.entries.find(x => x.id === id),
        from = originOf(id),
        note = String(why || '').trim();
      if (e?.added && !note && !R.blank(e)) return;
      let next = R.leaveOut(s.review, id, why);
      if (from) next = R.leaveOut(next, from, note);
      if (e?.added && !from && note)
        s.dropped = [
          ...s.dropped,
          { id: `dropped-${s.dropped.length}`, page: e.page, text: e.values.description, note },
        ];
      s.instead = unlink(id);
      settled(next, id);
    },
    reset: id => review(R.reset(s.review, s.reading.extraction, id), {}, id),
    addRow() {
      const [next, id] = R.add(s.review, s.reading.extraction, s.page);
      review(next, { row: id, place: null });
    },
    area: (i, yes) => review(R.seeArea(s.review, s.reading.extraction, i, yes)),
    finish,
    nextOpen,
    verify,
    choose: (key, pick) => set({ choices: { ...s.choices, [key]: pick }, sure: { ...s.sure, counsel: false } }),
    be: patch => set({ sure: { ...s.sure, ...patch } }),
    back: () => set({ phase: s.phase === 'match' ? 'check' : 'pages', error: '' }),
    /* The pages are the ones that were read, so the check can go on where it was. */
    same: () => !!s.reading && s.reading.of === stateOf(s.items),
    on: () => set({ phase: 'check', error: '' }),
    say: error => set({ error }),
    /* The reader's own thirteen checks, each with a small made-up sample, on this device. They say whether its engines work here, not whether a page is read right. */
    device: () =>
      run('device', async signal => {
        const x = await reader.ask('check', {}, { signal, on: y => set({ busy: { what: 'device', ...y } }) }),
          all = Object.values(x.checks);
        set({
          device: {
            good: x.ready && all.every(v => v === 'ok'),
            right: all.filter(v => v === 'ok').length,
            total: all.length,
            seconds: x.seconds,
            memory: Math.round(Object.values(x.memory).reduce((n, b) => n + b, 0) / 1048576),
          },
        });
      }),
    /* Work that would be lost if the import were closed now. */
    any: () => s.items.length > 0,
    close() {
      if (closed) return;
      closed = true;
      stop?.abort();
      reader.close();
      s.items.forEach(forget);
      dropPictures();
      Object.assign(s, { items: [], reading: null, review: null, mapped: null, choices: {} });
    },
  };
}

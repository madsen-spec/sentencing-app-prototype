/* One import, from the first page to the counts in a case. Everything it knows is in this object, in memory. It is given up as a whole when the import ends or is closed, and nothing of it is written anywhere.
   The screens (Intake.jsx) only draw it and call these functions. */
import { openReader } from '../../reader/client.js';
import { WEB } from '../../reader/web.mjs';
import { clashes, confirmProjection, ended, endingOf, rowIssue, sourceDate } from './decisions.mjs';
import { behindOf, besideOf, nearOf, otherCase, otherPage, paperName, papersOf, siblingsOf } from './papers.mjs';
import { MOST, Refused, edited, fitsWith, manifestOf, needsDrawing, needsLight, pageOf } from './queue.js';
import * as R from './review.mjs';
import { pagesText, upper, vagueText } from './words.mjs';

const SAY = {
  files: WEB
    ? 'Parts of the reader are missing at this address. Nothing was added to a case. Try again later.'
    : 'Parts of the reader are missing in this copy of the app. Install the app again.',
  load: 'The reader did not come over in full. Check the connection and try again.',
  memory: 'This device ran out of memory. Close other apps, or read fewer pages at a time.',
  source: 'The reader could not open this document. It may be damaged, locked with a password or of another kind.',
  review: 'The reader did not accept this check. Go over the charges again.',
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
      /* What the last decision did to other rows: { joined, passed, moved, back } (review.mjs, newsOf). */
      told: null,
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
      const { sha256, packed, extraction, printed, runtime } = await extractionOf(signal);
      if (closed) return;
      dropPictures();
      set({
        reading: { sha256, packed, extraction, runtime, manifest: manifestOf(s.items), of: stateOf(s.items) },
        review: R.begin(extraction, printed),
        phase: 'check',
        page: 1,
        row: null,
        place: null,
        told: null,
        mapped: null,
        choices: {},
        sure: { person: false, counsel: false },
      });
      /* The first page with a charge comes first, not a cover letter. */
      goto(nextOpen());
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
  /* told: what the change did to other rows, until the next one (review.mjs, newsOf). */
  const review = (next, more, id) => {
    const news = next !== s.review && R.newsOf(s.review, next);
    set({
      review: next,
      mapped: null,
      sure: { person: false, counsel: false },
      error: '',
      ...(id && next !== s.review && { choices: without(id) }),
      told: news && Object.values(news).some(l => l.length) ? news : null,
      ...more,
    });
  };
  const goto = (n, id) => {
    if (!n) return;
    const rows = R.entriesOn(s.review, n).filter(e => !R.isRepeat(s.review, e.id));
    set({ page: n, row: id || (rows.find(e => e.status === 'pending') || rows[0])?.id || null, place: null });
  };
  const x = () => s.reading.extraction,
    view = () => R.viewOf(s.review, x()),
    entry = id => s.review.entries.find(e => e.id === id),
    originOf = id => R.originOf(s.review, id),
    readOf = id => R.rowOf(x(), originOf(id) || id);
  /* A row that is settled closes, and the next open one on the page opens. */
  const settled = (next, id) => {
    const left = R.entriesOn(next, s.page).find(e => e.status === 'pending' && e.id !== id);
    review(next, next === s.review ? {} : { row: left?.id || null, place: null }, id);
  };
  const nextOpen = () => R.nextPage(s.review, s.reading.extraction);
  /* all: every page that has nothing open, this one too. */
  const finish = all => {
    const x = s.reading.extraction,
      now = (all === true ? R.quiet(s.review, x) : [s.page]).reduce((r, n) => R.finishPage(r, x, n), s.review);
    if (now === s.review) return;
    review(now);
    const n = nextOpen();
    if (n) goto(n);
  };
  /* Where a row stands in the list. */
  const place = id => s.review.entries.findIndex(e => e.id === id);
  /* What the other papers say about a charge, and the days that they print for it. */
  const beside = id => {
    const e = entry(id);
    if (!e) return [];
    const row = y => R.asRow(s.review, x(), y),
      me = row(e),
      /* A skipped one counts too: it is on the page. */
      l = siblingsOf(
        view(),
        me,
        R.listedIn(s.review, true)
          .filter(y => y !== e)
          .map(row),
      ),
      after = l.filter(y => y.group === e.group && !y.out).some(y => place(y.id) > place(me.id));
    return besideOf(R.nowOf(s.review, x()), R.repeatsNow(s.review), me.id, me.values, l, !after);
  };
  const fact = id => R.factOf(s.review, id);
  /* The day that the page itself prints below the charge comes first. */
  const daysOf = id => {
    const found = new Map(),
      e = entry(id),
      own = fact(id)?.day,
      all = [...(e && own ? [{ dates: [own], name: paperName(e.group), pages: [e.page] }] : []), ...beside(id)];
    for (const b of all)
      for (const d of b.dates) {
        const day = sourceDate(d);
        if (day && !found.has(day)) found.set(day, { day, name: b.name, pages: b.pages });
      }
    return [...found.values()];
  };
  /* Why a row cannot be checked as it stands, beside what it lacks. case: its page names two cases, or none in a file with two. ended: the page prints an outcome for it (decisions.mjs, rowIssue). number: the page prints another number than the one that was read. */
  /* What another paper of the case prints as the end of a charge. A person decides on it in the last step (Match.jsx): they skip the charge, or say that it is still open. */
  const endedBy = id => {
    const all = beside(id),
      said = all.flatMap(b =>
        b.dispositions.filter(ended).map(d => `the ${b.name}, ${pagesText(b.pages)}, says “${d}” for this charge`),
      ),
      either = [...new Set(all.flatMap(b => b.vague.filter(v => ended(v.outcome)).map(v => vagueText(s.review, v))))];
    return [said.length && upper(said.join(', and ')) + '.', ...either].filter(Boolean).join(' ');
  };
  const caseOpen = group => !!otherCase(view(), group)?.torn && s.review.said[group] !== 'other',
    issueOf = id => {
      const e = entry(id),
        f = fact(id),
        below = R.outcomeBelow(s.review, e);
      if (caseOpen(e.group))
        return { text: 'Say above which case this page is of. If you do not want this charge, skip it.', case: true };
      if (f?.span && !e.added && e.values.number === readOf(id)?.number && e.values.number !== f.span)
        return {
          text: `The page prints the numbers ${f.span} here, and they were read as ${e.values.number || 'nothing'}.`,
          number: f.span,
        };
      if (ended(below))
        return {
          text: `The page says how this charge ended: “${below}.” Skip it, or add it as an open charge.`,
          open: true,
        };
      return rowIssue(R.asItStands(x(), e));
    };
  const NOTHING = 'Every charge was skipped, so there is nothing to add.';
  const verify = () =>
    run('verify', async signal => {
      if (!R.sumOf(s.review).rows && R.leftOut(s.review).length) throw new Refused(NOTHING);
      /* The reader knows nothing of these, so they are looked at here once more. */
      const held = s.review.entries.find(
        e => e.status === 'checked' && (o => o?.case || o?.number || o?.open)(issueOf(e.id)),
      );
      if (held) {
        const o = issueOf(held.id),
          n = held.values.number;
        goto(held.page, held.id);
        throw new Refused(`Page ${held.page}${n && !o.case ? `, offense ${n}` : ''}: ${o.text}`);
      }
      const done = R.finished(s.review, x(), new Date().toISOString()),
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
      /* “It is still open” was said to what the other papers said then. */
      const now = Object.fromEntries(
        Object.entries(s.choices).map(([k, c]) => [
          k,
          c.open && c.to !== endedBy(k.split('/').at(-1)) ? { ...c, open: false, ok: false } : c,
        ]),
      );
      set({ mapped: { projection, review: done }, phase: 'match', choices: now });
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
    goto(n, id) {
      s.told = null;
      goto(n, id);
    },
    look: (row, place = null) => set({ row, place }),
    /* A place that a remark names. It can stand on another page. */
    show: (n, place) => set(n === s.page ? { place } : { page: n, row: null, place }),
    change: (id, f, t) => review(R.change(s.review, id, f, t), {}, id),
    /* From the match back to one row, with a field written as the list writes it. The row has to be checked again. */
    rewrite(id, f, t) {
      const page = s.review.entries.find(e => e.id === id).page;
      review(R.change(s.review, id, f, t), { phase: 'check', page, row: id, place: null }, id);
    },
    /* From the match back to one charge, to look at it again. */
    revisit(id) {
      set({ phase: 'check', error: '' });
      goto(s.review.entries.find(e => e.id === id).page, id);
    },
    /* counts: a quantity that the person gives in the same step. */
    byHand(id, counts = null) {
      const [next, made] = R.byHand(s.review, s.reading.extraction, id, counts);
      review(next, { row: made, place: null }, id);
    },
    originOf,
    placeOf: id => R.placeOf(s.review, id),
    readOf,
    leftOut: () => R.leftOut(s.review).map(e => ({ id: e.id, page: e.page, text: e.values.description })),
    beside,
    daysOf,
    /* Another charge of the same paper that has the same number. */
    clashOf(id) {
      const open = s.review.entries.filter(e => e.status !== 'excluded'),
        pair = clashes(open.map(e => ({ group: e.group, number: e.values.number, e }))).find(l =>
          l.some(r => r.e.id === id),
        );
      return pair?.find(r => r.e.id !== id).e || null;
    },
    check: id => {
      const o = issueOf(id);
      if (!o?.case && !o?.number) settled(R.check(s.review, id, x()), id);
    },
    issueOf,
    endedBy,
    caseOpen,
    factOf: fact,
    /* A person says that a charge is open, whatever the page prints beside it. */
    asOpen(id) {
      const e = entry(id),
        o = endingOf(R.asItStands(x(), e)),
        next = R.asOpen(s.review, id);
      review(o ? R.change(next, id, 'description', o.description) : R.change(next, id, 'disposition', ''), {}, id);
    },
    /* A row that was replaced takes its own place again, and the one entered by hand goes. */
    reopen(id) {
      const made = s.review.instead[id];
      review(R.reopenRow(s.review, id, x()), { row: id, place: null }, made);
    },
    /* One step, and no question why. Nothing that stood on a page goes without a trace (review.mjs). */
    skip: id => settled(R.skip(s.review, id, x()), id),
    /* Every charge on this page that is still open. */
    skipRest() {
      const ids = R.entriesOn(s.review, s.page)
        .filter(e => e.status === 'pending')
        .map(e => e.id);
      s.choices = Object.fromEntries(Object.entries(s.choices).filter(([k]) => !ids.includes(k.split('/').at(-1))));
      review(
        ids.reduce((r, id) => R.skip(r, id, x()), s.review),
        { row: null, place: null },
      );
    },
    /* From the last step. The other lines and days stay as they were chosen. */
    async skipLast(id) {
      const next = R.skip(s.review, id, x()),
        old = s.mapped;
      if (!R.sumOf(next).rows) return review(next, { phase: 'check', row: null, place: null, error: NOTHING }, id);
      review(next, { mapped: old }, id);
      /* Something waits for a person again. */
      if (!R.isDone(next, x())) {
        set({ phase: 'check', mapped: null });
        return goto(nextOpen());
      }
      await verify();
      /* The reader did not confirm it, so nothing may stand on what it confirmed before. */
      if (s.mapped === old) review(next, { phase: 'check', error: s.error });
    },
    /* A row that was taken for a repeat, listed as a charge of its own. */
    split(id) {
      review(R.split(s.review, id, x()), { page: entry(id).page, row: id, place: null });
    },
    /* A person says of which case a paper is: 'same' or 'other'. */
    sayCase(group, word) {
      review(R.sayCase(s.review, x(), group, word));
      goto(s.page);
    },
    /* The paper of another case that a page or its paper may be of. said: what a person said about it. */
    caseOf(n) {
      const { group } = x().pages[n - 1],
        { [group]: own, ...said } = s.review.said,
        now = group && otherCase(view(), group),
        /* Where a person spoke about this very paper: the numbers as they were read, or what was asked after they had spoken about others. What was answered can always be taken back, also where nothing would ask it any more. */
        asked =
          own &&
          (otherCase(x(), group) ||
            otherCase({ ...view(), said }, group) ||
            now || { what: '', here: '', there: '', first: papersOf(x())[0] }),
        o = group && (asked || now || otherPage(x(), n));
      /* Whether the paper counts as another case can also follow from what a person said about a paper that it goes with. */
      return o ? { ...o, ...(o.first.group && { sure: !!now?.sure }), group, said: own || '' } : null;
    },
    /* Whether the charges of a paper count as those of another case. */
    isOther: group => !!otherCase(view(), group)?.sure,
    /* A row that a person says is the same charge as one that is listed. */
    join: (id, to) => settled(R.join(s.review, id, to, x()), id),
    /* The offense behind an attempt, a solicitation or a conspiracy that the page charges by its own section. */
    behind(id) {
      const e = entry(id);
      return behindOf(
        e.values,
        R.listedIn(s.review, true).filter(y => y !== e),
      );
    },
    /* fields: several at once, for one step of a person. */
    fill: (id, fields) =>
      review(
        Object.entries(fields).reduce((r, [f, t]) => R.change(r, id, f, t), s.review),
        {},
        id,
      ),
    /* The listed charge of an earlier paper that a row is much like, as both stand now (papers.mjs, nearOf). → { id: its place, entry, others: the places of those that it is like just as much, exact, again } or null */
    near(id) {
      const e = entry(id);
      if (e.added && R.blank(e)) return null;
      const row = y => R.asRow(s.review, x(), y),
        listed = R.listedIn(s.review, true),
        like = nearOf(R.nowOf(s.review, x()), R.repeatsNow(s.review), row(e), listed.map(row)),
        /* A line that a person took out of a charge goes back to that one. */
        was = R.cameFrom(s.review, x(), id),
        found =
          was && listed.some(y => R.placeOf(s.review, y.id) === was)
            ? { again: false, ...like, row: { id: was }, others: [], exact: !like || like.exact || like.row.id !== was }
            : like;
      return found
        ? {
            id: found.row.id,
            entry: R.liveOf(s.review, found.row.id),
            others: found.others.map(p => p.id),
            exact: found.exact,
            again: found.again,
          }
        : null;
    },
    reset: id => review(R.reset(s.review, x(), id), {}, id),
    addRow() {
      const [next, id] = R.add(s.review, s.reading.extraction, s.page);
      review(next, { row: id, place: null });
    },
    area: (i, yes) => review(R.seeArea(s.review, s.reading.extraction, i, yes)),
    doubt: (id, yes) => review(R.seeDoubt(s.review, id, yes)),
    areas: () => review(R.seeAreas(s.review, s.reading.extraction, s.page)),
    loose: yes => review(R.seeLoose(s.review, s.page, yes)),
    /* The page shows that others may be missing. */
    gap: yes => review(R.seeGap(s.review, s.page, yes)),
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

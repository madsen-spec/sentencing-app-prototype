/* One import, from the first page to the counts in a case. Everything it knows is in this object, in memory. It is given up as a whole when the import ends or is closed, and nothing of it is written anywhere.
   The screens (Intake.jsx) only draw it and call these functions. */
import { openReader } from '../../reader/client.js';
import { WEB } from '../../reader/web.mjs';
import {
  alike,
  boundTo,
  clashes,
  confirmProjection,
  countsOf,
  dayNow,
  endOf,
  ended,
  endedAs,
  endingOf,
  keyOf,
  rowIssue,
  sourceDate,
  togetherAs,
  withoutEnding,
  writtenOver,
} from './decisions.mjs';
import {
  behindOf,
  besideOf,
  givesNumbers,
  isNewCount,
  keepsNumber,
  kindIn,
  leadOf,
  nearOf,
  otherCase,
  otherPage,
  paperName,
  papersOf,
  siblingsOf,
  toldOf,
  tookPlace,
} from './papers.mjs';
import { numbersOf } from './printed.mjs';
import { MOST, Refused, edited, fitsWith, manifestOf, needsDrawing, needsLight, pageOf } from './queue.js';
import * as R from './review.mjs';
import { CORRECTED, alsoText, countsText, pagesText, upper, vagueText } from './words.mjs';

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
      /* The answer that charges of two cases stay together: { to: what it was given to (decisions.mjs, togetherAs), on: the day }. */
      together: null,
      choices: {},
      /* What was skipped on the last step, in that order, each as it was before: { id, place, review, choices }. */
      skipped: [],
      sure: { person: false, counsel: false },
      /* The pages that stood drawn on the screen. */
      seen: [],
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
  /* The printed lines of the first reading (reader/worker.js). '' where there were none. */
  let around = '';
  const linesOf = printed => (printed?.some(l => l?.length) ? JSON.stringify(printed) : '');
  const read = () =>
    run('read', async signal => {
      const { sha256, packed, extraction, printed, runtime } = await extractionOf(signal);
      if (closed) return;
      dropPictures();
      around = linesOf(printed);
      set({
        reading: { sha256, packed, extraction, runtime, manifest: manifestOf(s.items), of: stateOf(s.items) },
        review: R.begin(extraction, printed),
        phase: 'check',
        page: 1,
        row: null,
        place: null,
        told: null,
        mapped: null,
        together: null,
        choices: {},
        skipped: [],
        sure: { person: false, counsel: false },
        seen: [],
      });
      /* The first page with a charge comes first, not a cover letter. */
      goto(nextOpen());
    });
  /* The phone may end the reader's thread while the app is in the background. The same document read again gives the same reading, so the checks made so far stay. Anything else ends them. Where only the second reading lacks the printed lines, the first one said more, and the check stands on it. */
  async function again(signal) {
    const { sha256, extraction, printed } = await extractionOf(signal),
      lines = linesOf(printed);
    if (
      sha256 !== s.reading.sha256 ||
      JSON.stringify(extraction) !== JSON.stringify(s.reading.extraction) ||
      (lines && lines !== around)
    ) {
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
      skipped: [],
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
  let heard = {};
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
  /* all: every page that has nothing open, this one too. A page that was not opened is never among them. */
  const finish = all => {
    const x = s.reading.extraction,
      now = (all === true ? R.quiet(s.review, x).filter(n => s.seen.includes(n)) : [s.page]).reduce(
        (r, n) => R.finishPage(r, x, n),
        s.review,
      );
    if (now === s.review) return;
    review(now);
    const n = nextOpen();
    if (n) goto(n);
  };
  /* Where a row stands in the list. */
  const place = id => s.review.entries.findIndex(e => e.id === id);
  const fact = id => R.factOf(s.review, id),
    /* The end of a charge as its page was read, whatever stands in the fields now. The printed lines show the whole of it, where the row alone can have only its first line. */
    printedEnd = id => {
      const r = readOf(id);
      return (r && [fact(id)?.outcome, endOf(r)].find(ended)) || '';
    },
    /* What a person wrote over it. */
    wroteOver = id => {
      const printed = printedEnd(id);
      return printed ? writtenOver(R.liveOf(s.review, id).values, readOf(id), printed) : '';
    },
    /* They said that it was misread. That holds for the word they wrote then, and ends with it. */
    wasMisread = id => {
      const wrote = wroteOver(id);
      return !!wrote && alike(wrote, s.review.misread[R.placeOf(s.review, id)]);
    },
    /* The outcome of this line is a correction. The words of a page are only those that were read on it. */
    isTyped = l => {
      const r = readOf(l.row);
      return !!l.outcome && ![r?.disposition, r && endOf(r), fact(l.row)?.outcome].some(w => alike(w, l.outcome));
    };
  /* The numbers of a line, where they stand for all of its counts. A line “1” with the quantity 2 does not say which counts it means. */
  const shownBy = (r, numbers) => (r.counts > numbers.length ? [] : numbers);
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
      after = l.filter(y => y.group === e.group && !y.out).some(y => place(y.id) > place(me.id)),
      now = R.nowOf(s.review, x()),
      /* What a person wrote over an outcome is no word of that paper, unless they said that it was misread. */
      charges = now.charges.map(r => {
        const wrote = s.review.same[r.id]?.by && wroteOver(r.id);
        return wrote ? { ...r, disposition: wasMisread(r.id) ? wrote : readOf(r.id).disposition } : r;
      });
    return withCounts(id, besideOf({ ...now, charges }, R.repeatsNow(s.review), me.id, me.values, l, !after)).map(
      b => ({
        ...b,
        typed: b.dispositions.filter(d => b.ends.filter(l => l.outcome === d).every(isTyped)),
        vague: b.vague.map(v => ({ ...v, ...(isTyped(v) && { typed: true }) })),
      }),
    );
  };
  /* The same with the counts of the charge that each outcome is about, where the papers show it (decisions.mjs, countsOf). ends: units: those counts. dated: the day of each line, with the counts that it is about. counted: the sentence about them, where not every count ended the same way. Then dispositions has only what is said of the whole charge. */
  const withCounts = (id, all) => {
    const { group, page, values } = R.liveOf(s.review, id),
      read = readOf(id),
      span = fact(id)?.span || read?.number,
      own = numbersOf(values.number),
      it = { own, was: numbersOf(span).length > own.length ? numbersOf(span) : own, n: values.counts },
      notes = s.review.facts.notes,
      /* The numbers of an information can be new. A docket sheet can print the first ones beside them, and those are the numbers of the papers before it. */
      later = /^(charge_list|cp_docket)$/.test(kindIn(group)),
      printedOn = r => {
        const mine = numbersOf(r.number);
        return mine.length ? mine : fact(r.id)?.numbers || [];
      },
      lineOf = r => shownBy(r, !later && fact(r.id)?.first.length ? fact(r.id).first : printedOn(r));
    if (it.was.length < 2 && !(it.n > 1)) return all;
    const now = R.repeatsNow(s.review);
    return all.map(b => {
      const lines = all.filter(y => leadOf(x(), y.group) === leadOf(x(), b.group)).flatMap(y => y.rows),
        /* A page that speaks of changed numbers says nothing by its numbers. */
        moved = notes[page] || lines.some(r => notes[r.evidence.page]),
        about = r => (moved ? null : countsOf(it, lineOf(r), lines.flatMap(lineOf))),
        ends = b.ends
          .map(l => {
            const units = about(b.rows.find(y => y.id === l.row));
            return units ? { ...l, units } : l;
          })
          .filter(l => !l.units || l.units.length),
        some = ends.filter(l => l.units),
        gone = some.filter(l => ended(l.outcome)),
        /* Every count ended in the same way: then it is said of the charge. */
        whole = gone.every(l => new Set(gone.flatMap(y => (y.outcome === l.outcome && y.units) || [])).size === it.n),
        range = own.length > 1;
      return {
        ...b,
        ends,
        /* A line that can be another charge just as well is about no count for certain. */
        dated: b.rows.map(r => ({
          row: r.id,
          day: sourceDate(r.offense_date || fact(r.id)?.day),
          units: now[r.id]?.or ? null : about(r),
        })),
        dispositions: [...new Set((whole ? ends : ends.filter(l => !l.units)).map(l => l.outcome))],
        ...(!whole && {
          counted:
            countsText(
              [...gone, ...some.filter(l => !gone.includes(l))].map(l => ({
                ...l,
                label: range ? l.units.map(i => own[i - 1]) : printedOn(b.rows.find(y => y.id === l.row)),
              })),
              it.n,
              range ? 'count' : 'line',
            ) + (gone.some(isTyped) ? CORRECTED : ''),
        }),
      };
    });
  };
  /* The day that the page itself prints below the charge comes first. only: the counts that go in, where a person leaves the others out. A day that is printed for the others alone is not offered, nor is that of a count that a person took out of the range. */
  const daysOf = (id, only = null) => {
    const found = new Map(),
      e = entry(id),
      own = fact(id)?.day,
      all = [...(e && own ? [{ dates: [own], name: paperName(e.group), pages: [e.page] }] : []), ...beside(id)];
    for (const b of all)
      for (const d of b.dates) {
        const day = sourceDate(d),
          lines = (b.dated || []).filter(l => l.day === day),
          gone = l => l.units && !l.units.some(i => !only || only.includes(i));
        if (lines.length && lines.every(gone)) continue;
        if (day && !found.has(day)) found.set(day, { day, name: b.name, pages: b.pages });
      }
    return [...found.values()];
  };
  /* A line that a person lists as another charge is no longer tied to the one that it was first matched with. → the places of those that they then skipped. What their paper says of the number that both have is asked about all the same. */
  const partedFrom = id => {
    const at = R.placeOf(s.review, id);
    if (!s.review.own.includes(at) || !s.review.first[at]) return [];
    return R.repeatsNow({ ...s.review, same: s.review.first })[at].to.filter(t => {
      const e = R.liveOf(s.review, t);
      return e?.status === 'excluded' && !R.isRepeat(s.review, e.id);
    });
  };
  /* Why a row cannot be checked as it stands, beside what it lacks. case: its page names two cases, or none in a file with two. ended: the page prints an outcome for it (decisions.mjs, rowIssue). number: the page prints another number than the one that was read. */
  /* What another paper of the case prints as the end of a charge. A person decides on it in the last step (Match.jsx): they skip the charge, or say that it is still open. */
  const endedIn = all => {
      const said = all.flatMap(b =>
          [
            ...(b.counted ? [b.counted] : []),
            ...b.dispositions.filter(ended).map(d => `“${d}” for this charge${b.typed.includes(d) ? CORRECTED : ''}`),
          ].map(d => `the ${b.name}, ${pagesText(b.pages)}, says ${d}`),
        ),
        either = [...new Set(all.flatMap(b => b.vague.filter(v => ended(v.outcome)).map(v => vagueText(s.review, v))))];
      return [said.length && upper(said.join(', and ')) + '.', ...either].filter(Boolean).join(' ');
    },
    /* What a sentence says of the count by its number, on whatever page: “Count 1 is withdrawn.” (papers.mjs, toldOf) units: the counts that it names, where the line of a charge has several and it names some of them. */
    told = id => {
      /* Every row asks for it, and it is the same for all of them until something changes. */
      if (heard.of !== s.review) heard = { of: s.review, rows: toldOf(view(), R.repeatsNow(s.review)).rows };
      const at = R.placeOf(s.review, id),
        { page, values } = R.liveOf(s.review, id),
        { number, counts: n } = values,
        own = numbersOf(number),
        said = heard.rows[at] || [],
        left = partedFrom(id)
          .flatMap(t => heard.rows[t] || [])
          .filter(o => o.numbers.some(k => own.includes(k)) && !said.some(p => p.page === o.page && p.text === o.text)),
        l = [...said, ...left];
      if (!l.length) return l;
      const span = numbersOf(fact(id)?.span || readOf(id)?.number),
        was = span.length > own.length ? span : own,
        /* A person took counts out of the range. The order is then that of the range as it was read. */
        cut = own.length === n && was.length > n && own.every(k => was.includes(k)),
        still = units => (units && cut ? units.map(i => own.indexOf(was[i - 1]) + 1).filter(Boolean) : units),
        now = R.repeatsNow(s.review),
        notes = s.review.facts.notes,
        /* The numbers of all lines that the paper of this one has for the charge. None where a page speaks of changed numbers (withCounts). */
        among = row => {
          const paper = r => leadOf(x(), r.group),
            mine = paper(readOf(row)),
            l = x().charges.filter(r => paper(r) === mine && now[r.id]?.to.includes(at) && !now[r.id].or);
          return notes[page] || l.some(r => notes[r.evidence.page])
            ? []
            : l.flatMap(r => shownBy(r, fact(r.id)?.numbers || []));
        };
      return l
        .map(o => {
          /* A count whose new one is a count of this charge too has not ended. */
          const gone = o.numbers.filter(k => !o.stays.includes(k)),
            line = fact(o.row)?.numbers || [],
            /* On a line of another paper the counts have other numbers, and the same order. */
            elsewhere = () => {
              const all = among(o.row);
              return countsOf(
                { own: line, n: cut ? was.length : n },
                gone,
                gone.every(k => all.includes(k)) ? all : [],
              );
            },
            units = !gone.length
              ? null
              : o.row === at || left.includes(o)
              ? countsOf({ own, was, n }, gone, gone)
              : still(elsewhere());
          return units && units.length !== n ? { ...o, units } : o;
        })
        .filter(o => !o.units || o.units.length);
    },
    /* A count that replaced one of the first paper stands for it, and keeps the number that it has on its own paper. */
    replaces = id => tookPlace(view(), R.repeatsNow(s.review), R.placeOf(s.review, id)),
    /* With all charges of the first paper skipped, the numbers of the next paper hold (papers.mjs, givesNumbers). */
    numbered = id => {
      const x = view(),
        kept = s.mapped?.projection.charges;
      return keepsNumber(
        x,
        R.repeatsNow(s.review),
        R.placeOf(s.review, id),
        leadOf(x, kept ? givesNumbers(x, kept) : papersOf(x)[0]?.group),
      );
    },
    /* The outcomes that are printed at such a line (partedFrom). The sentences about it come with told. */
    leftBehind = id => {
      const { number, counts } = R.liveOf(s.review, id).values,
        own = numbersOf(number);
      return partedFrom(id)
        .map(t => ({ e: R.liveOf(s.review, t), r: readOf(t) }))
        .map(({ e, r }) => ({
          group: e.group,
          page: e.page,
          row: r.id,
          number: r.number,
          outcome: wasMisread(r.id) ? wroteOver(r.id) : printedEnd(r.id),
          line: numbersOf(r.number),
          r,
        }))
        .filter(l => ended(l.outcome) && l.line.some(n => own.includes(n)))
        .map(({ line, r, ...l }) => {
          const units = countsOf({ own, n: counts }, shownBy(r, line), line);
          return { ...l, ...(units && { units }) };
        });
    },
    /* What other papers print as the end of a charge, and each line that says so: its paper, page and row, its words, and the counts that it is about where it is not about all. The answer of the person rests on all of it (decisions.mjs, boundTo), and the case keeps it. spoken: the line is such a sentence, and row the line with the number that it names. said: the words on the screen. either: the line can be another charge just as well. null: no other paper says so. */
    contrary = id => {
      const all = beside(id),
        left = leftBehind(id),
        spoken = told(id),
        n = R.liveOf(s.review, id).values.counts,
        said = [
          endedIn(all),
          ...left.map(
            l =>
              `The ${paperName(l.group)}, page ${l.page}, which you skipped, says “${l.outcome}” for number ${
                l.number
              }${isTyped(l) ? CORRECTED : ''}.`,
          ),
          ...spoken.map(o => `The ${o.name}, page ${o.page}, says “${o.text}.”`),
        ]
          .filter(Boolean)
          .join(' ');
      return said
        ? {
            said,
            by: [
              ...all.flatMap(b =>
                [...b.ends, ...b.vague.map(v => ({ ...v, either: true }))].map(l => ({ group: b.group, ...l })),
              ),
              ...left,
              ...spoken.map(({ text, ...l }) => ({ ...l, outcome: text, spoken: true })),
            ]
              .filter(l => ended(l.outcome))
              .map(({ group, row, page, outcome, either, units, spoken }) => ({
                group,
                page,
                row,
                outcome,
                ...(either && { either }),
                ...(units?.length < n && { units }),
                ...(spoken ? { spoken } : isTyped({ row, outcome }) && { misread: true }),
              })),
          }
        : null;
    },
    endedBy = id => contrary(id)?.said || '',
    boundOf = row => boundTo(row, s.reading.sha256, contrary(row.id)),
    /* What the page itself prints as the end of a charge that a person added as an open one, and the day of that answer. The words are those that were read, whatever stands in the fields now. misread: the person said that they are not those of the page. */
    openedBy = id => {
      const row = R.placeOf(s.review, id),
        r = s.review.open.includes(row) && R.rowOf(x(), row),
        outcome = r && printedEnd(id);
      return outcome
        ? {
            group: r.group,
            page: r.evidence.page,
            row,
            outcome,
            on: s.review.openOn[row],
            ...(s.review.misread[row] && { misread: true }),
          }
        : null;
    };
  const caseOpen = group => !!otherCase(view(), group)?.torn && s.review.said[group] !== 'other',
    issueOf = id => {
      const e = entry(id),
        f = fact(id),
        printed = printedEnd(id),
        wrote = wroteOver(id),
        misread = wasMisread(id),
        below = misread ? '' : R.outcomeBelow(s.review, e);
      if (caseOpen(e.group))
        return { text: 'Say above which case this page is of. If you do not want this charge, skip it.', case: true };
      if (f?.span && !e.added && e.values.number === readOf(id)?.number && e.values.number !== f.span)
        return {
          text: `The page prints the numbers ${f.span} here, and they were read as ${e.values.number || 'nothing'}.`,
          number: f.span,
        };
      if (wrote && !misread)
        return { text: `This page was read as “${printed}.” You wrote “${wrote}.”`, open: true, misread: true };
      if (ended(below)) return endedAs(below);
      const issue = rowIssue({ ...R.asItStands(x(), e), ...(misread && { disposition: wrote }) }, printed);
      /* The printed lines show the whole outcome, where the row alone has only its first line. */
      return issue?.open && printed && !wrote ? endedAs(printed) : issue;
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
      /* “It is still open” was said to what the pages said then. A charge that is not among these now is asked about when it comes back. */
      const rows = new Map(projection.charges.map(r => [keyOf(r), r])),
        now = Object.fromEntries(
          Object.entries(s.choices).map(([k, c]) => [
            k,
            c.open && rows.has(k) && c.to !== boundOf(rows.get(k)) ? { ...c, open: false, ok: false } : c,
          ]),
        );
      /* An answer about other charges than these ends. */
      const holds = s.together?.to === togetherAs(projection, s.reading.sha256, s.review.said);
      set({
        mapped: { projection, review: done },
        phase: 'match',
        choices: now,
        together: holds ? s.together : null,
      });
    });
  /* A change of the check that is made on the last step. The step stays open where nothing waits for a person again. */
  const redo = async (next, more) => {
    const old = s.mapped;
    review(next, { ...more, mapped: old });
    if (!R.isDone(next, x())) {
      set({ phase: 'check', mapped: null });
      return goto(nextOpen());
    }
    await verify();
    /* The reader did not confirm it, so nothing may stand on what it confirmed before. */
    if (s.mapped === old) review(next, { phase: 'check', error: s.error });
  };
  /* The other lines that say a charge once more, and the pages that print a day for it. either: the line can be another charge just as well. units: the counts of the charge that it is about, where the papers show it (withCounts). */
  const printedOn = id => {
    const at = R.placeOf(s.review, id),
      now = R.repeatsNow(s.review),
      dayIn = r => sourceDate(r.offense_date || fact(r.id)?.day),
      own = R.rowOf(x(), at),
      also = x()
        .charges.filter(r => now[r.id] && [...now[r.id].to, ...(now[r.id].or || [])].includes(at))
        .map(r => ({ r, either: !!now[r.id].or })),
      about = Object.fromEntries(beside(id).flatMap(b => (b.dated || []).map(l => [l.row, l.units]))),
      days = [...(own ? [own] : []), ...also.filter(a => !a.either).map(a => a.r)].map(r => ({
        day: dayIn(r),
        page: r.evidence.page,
        ...(about[r.id] && { units: about[r.id] }),
      }));
    return {
      also: also.map(({ r, either }) => ({
        group: r.group,
        page: r.evidence.page,
        row: r.id,
        number: r.number,
        ...(about[r.id] && { units: about[r.id] }),
        ...(either && { either }),
      })),
      days: [
        ...days,
        ...daysOf(id)
          .filter(d => d.pages.length === 1 && !days.some(o => o.day === d.day))
          .map(d => ({ day: d.day, page: d.pages[0] })),
      ].filter(d => d.day),
    };
  };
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
    /* The picture of a page is on the screen, or the app says there that it cannot be shown. */
    drawn: n => s.seen.includes(n) || set({ seen: [...s.seen, n] }),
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
    told,
    replaces,
    numbered,
    /* What the pages print that takes a paper, or what it says, back or changes it. A person reads it beside an outcome. */
    alsoOn: pages =>
      [...new Set(pages)].flatMap(n => (s.review.facts.undoes?.[n] ? [alsoText(n, s.review.facts.undoes[n])] : [])),
    contrary,
    boundOf,
    openedBy,
    caseOpen,
    factOf: fact,
    /* A person says that a charge is open, whatever the page prints beside it. The outcome goes from the field and from the words of the charge in one step. */
    asOpen(id) {
      const e = entry(id),
        row = R.asItStands(x(), e),
        read = readOf(id),
        /* A part of the outcome can stand in the words of the charge. */
        whole = row.description === read?.description && fact(id)?.description,
        /* The page can print none, and a person wrote one there. */
        words =
          !printedEnd(id) && !endingOf({ ...row, disposition: null })
            ? row.description
            : whole
            ? endingOf({ ...row, description: whole, disposition: null })?.description || whole
            : withoutEnding(row, read),
        next = R.change(R.asOpen(s.review, id, dayNow(), wasMisread(id)), id, 'disposition', '');
      review(words === row.description ? next : R.change(next, id, 'description', words), {}, id);
    },
    /* Or that the outcome was misread, and that what they wrote is right. */
    misread: id => review(R.asMisread(s.review, id, wroteOver(id)), {}, id),
    /* The outcome that a person said was misread, or ''. */
    misreadOf: id => (wasMisread(id) ? printedEnd(id) : ''),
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
        choices = without(id),
        was = { id, place: R.placeOf(s.review, id), review: s.review, choices: s.choices };
      const skipped = [...s.skipped, was];
      if (!R.sumOf(next).rows)
        return review(next, { phase: 'check', row: null, place: null, error: NOTHING, choices, skipped });
      await redo(next, { choices, skipped });
    },
    /* One of them comes back as it was, with its line, its day and its tick. What was skipped after it stays out. */
    async takeAgain(id) {
      const i = s.skipped.findIndex(o => o.id === id);
      if (i < 0) return;
      let next = s.skipped[i].review;
      const own = Object.entries(s.skipped[i].choices).filter(([k]) => k.split('/').at(-1) === id),
        later = s.skipped.slice(i + 1).map(o => {
          const was = { ...o, review: next };
          next = R.skip(next, o.id, x());
          return was;
        });
      await redo(next, {
        choices: { ...s.choices, ...Object.fromEntries(own) },
        skipped: [...s.skipped.slice(0, i), ...later],
      });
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
        o = group && (asked || now || otherPage(view(), n));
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
      /* A line that a person took out of a charge goes back to that one. */
      const was = R.cameFrom(s.review, x(), id);
      if (!was && isNewCount(view(), R.repeatsNow(s.review), R.placeOf(s.review, id))) return null;
      const row = y => R.asRow(s.review, x(), y),
        listed = R.listedIn(s.review, true),
        like = nearOf(R.nowOf(s.review, x()), R.repeatsNow(s.review), row(e), listed.map(row)),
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
    free: yes => review(R.seeFree(s.review, x(), s.page, yes)),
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
    /* A person says that charges of two cases go into one case here, or takes that back. */
    keepTogether: yes =>
      set({
        together: yes ? { to: togetherAs(s.mapped.projection, s.reading.sha256, s.review.said), on: dayNow() } : null,
        sure: { person: false, counsel: false },
      }),
    /* What the last step gives to buildBatch of all this (decisions.mjs). */
    handed: () => ({
      said: s.review.said,
      noted: s.review.facts.noted,
      together: s.together,
      places: Object.fromEntries(s.mapped.projection.charges.map(r => [r.id, printedOn(r.id)])),
    }),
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
      Object.assign(s, { items: [], reading: null, review: null, mapped: null, choices: {}, skipped: [] });
      around = '';
    },
  };
}

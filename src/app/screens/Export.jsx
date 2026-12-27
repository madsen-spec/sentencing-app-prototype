import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fresh, openWaiting, sameWork, state, toast, useStore, waitsFor } from '../store.js';
import { caseView, nb } from '../model.js';
import { buildReport } from '../report.js';
import { LOOK, NOT_FOR_CLIENTS, OUTSIDE, outputOf } from '../output.js';
import { Dots, Sheet } from '../ui.jsx';
import { bring, log, native, sharePdf, sheetHere } from '../platform.js';
import { Reading } from './Reading.jsx';

const Sum = ({ rows }) => (
  <dl class="group pad sum">
    {rows.filter(Boolean).map(([k, v]) => (
      <div>
        <dt>{nb(k)}</dt>
        <dd>{typeof v === 'string' ? nb(v) : v}</dd>
      </div>
    ))}
  </dl>
);
const Counts = ({ name, list }) =>
  list.length > 0 && (
    <>
      <h3 class="side">
        {name}: {list.length}
      </h3>
      <ul class="group score-list">
        {list.map(x => (
          <li>
            <span class="rt">
              <b>{nb(x.title)}</b>
              <small>{nb([x.under, x.note].filter(Boolean).join('. '))}</small>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
const BROKEN = {
  build: 'The PDF could not be made. Close this and try again. If that does not help, reload the page.',
  failed: 'Sharing did not work. Nothing was shared, saved or copied.',
  unwritten: 'This phone did not take the PDF, so nothing was shared or saved. It may be out of space.',
  closed: 'The share sheet was closed. Nothing was shared, saved or copied.',
  left: ' A temporary copy is still on this phone. The app tries to remove it again when it next starts.',
};
/* A file name may break after each underscore. */
const parted = name => name.split('_').map((t, i, all) => (i < all.length - 1 ? [t + '_', <wbr />] : t));
/* The public test version never hands a client's summary to another app. A reviewer looks at it here and can save it. */
const onlySaved = kind => __WEB_TEST__ && kind === 'client';
const Shown = ({ kind }) =>
  onlySaved(kind) && (
    <div class="notice">
      <p>{NOT_FOR_CLIENTS}</p>
    </div>
  );
/* What the preview says. x: from outputOf(). pages: 0 until the PDF is made. read: opens the words of the PDF as a page. */
export const Preview = ({ x, pages, read }) => (
  <>
    <Shown kind={x.kind} />
    <p class="foot top">{LOOK}</p>
    <Sum
      rows={[
        ['File', <span class="file">{parted(x.file)}</span>],
        ['Written for', x.reader],
        ['Side', x.side],
        ['Contents', x.holds],
        ['Review', <Dots as="span" list={x.review} />],
        ['Length', pages ? `${pages} ${pages === 1 ? 'page' : 'pages'}` : '…'],
        x.shownLabel && ['Label', `“${x.shownLabel}” is printed in it`],
      ]}
    />
    {read && (
      <button type="button" class="btn quiet full" data-id="read" disabled={!pages} onClick={read}>
        Read it here as a page
      </button>
    )}
    <section>
      <h2>Charges</h2>
      <Counts name="In the PDF" list={x.counts.in} />
      <Counts name="Left out of the figures" list={x.counts.out} />
      <Counts name="Not calculated" list={x.counts.aside} />
      {x.omitted && <p class="foot out">{x.omitted}</p>}
    </section>
    <section>
      <h2>Figures</h2>
      {x.scope && <p class="notice stop">{nb(x.scope)}</p>}
      <Sum rows={[['Prior record score', x.score], ...x.figures.map(f => [f.name, f.value])]} />
    </section>
    <section>
      <h2>Still open</h2>
      <ul class="group pad open-points">
        {x.risks.map(t => (
          <li>{nb(t)}</li>
        ))}
      </ul>
    </section>
    {x.answers.length > 0 && (
      <section>
        <h2>Private answers</h2>
        <p class="foot top">
          Someone who reads the PDF can learn or guess these: {nb(x.answers.join(', '))}. Check who will receive it.
        </p>
      </section>
    )}
    <p class="foot top">{OUTSIDE}</p>
  </>
);
/* The last look before a PDF leaves the app. It shows what is in the PDF, what is not, and what is still open. Only the button at the end makes a file, from the case exactly as it is shown here. Back, the cross, Escape and a tap beside the sheet make none. */
export function Export({ kind, onClose }) {
  const s = useStore(),
    [job, setJob] = useState(null),
    [busy, setBusy] = useState(false),
    [said, setSaid] = useState(null),
    [reading, setReading] = useState(false),
    note = useRef(null),
    turn = useRef(0),
    here = useRef(true);
  const stop = why => {
    window.__closeSheet?.();
    if (why) setTimeout(() => openWaiting(why), 240);
  };
  /* again: the case changed while its preview was open. */
  const make = async again => {
    const n = ++turn.current,
      on = () => here.current && n === turn.current;
    await fresh();
    if (!on()) return;
    const c = state.current,
      why = waitsFor(c);
    if (why) return stop(why);
    const v = caseView(c);
    if (!v.live.length) return stop();
    const one = { c, view: outputOf(kind, c, v) };
    setReading(false);
    setJob(one);
    setSaid(
      again
        ? { text: 'The case has just changed in another window. This is the new preview, so check it again.' }
        : null,
    );
    try {
      const doc = await buildReport(kind, c, v);
      if (on()) setJob({ ...one, doc });
    } catch (e) {
      log('the PDF was not made', e);
      if (on()) setSaid({ stop: true, text: e.say || BROKEN.build });
    }
  };
  useEffect(() => {
    make();
    return () => {
      here.current = false;
    };
  }, []);
  /* The button is pressed at the end of the preview, and a message stands at its start. */
  useLayoutEffect(() => {
    if (said) bring(note.current, 'start', 'instant');
  }, [said]);
  const changed = job && s.current !== job.c && !sameWork(s.current, job.c);
  useEffect(() => {
    if (changed) make(true);
  }, [changed]);
  const save = async download => {
    if (busy || !job?.doc) return;
    setBusy(true);
    setSaid(null);
    try {
      await fresh();
      const why = waitsFor(state.current);
      if (why) return stop(why);
      if (!sameWork(state.current, job.c)) return void (await make(true));
      const { how, left } = await sharePdf(job.doc, job.view.file, { download: download || onlySaved(kind) });
      if (how === 'saved' || how === 'shared') {
        window.__closeSheet();
        toast(`${job.view.label} made.${how === 'saved' ? ' Look in your downloads.' : ''}${left ? BROKEN.left : ''}`);
      } else setSaid({ stop: how !== 'closed', text: BROKEN[how] + (left ? BROKEN.left : ''), save: how === 'failed' });
    } catch (e) {
      log('the PDF was not saved', e);
      setSaid({ stop: true, text: e.say || BROKEN.build });
    } finally {
      setBusy(false);
    }
  };
  /* The page has the words of exactly this PDF. Back from it, the preview stands where it was left. */
  const back = () => {
    setReading(false);
    requestAnimationFrame(() => {
      const b = document.querySelector('.sheet [data-id=read]');
      bring(b, 'nearest', 'instant');
      b?.focus({ preventScroll: true });
    });
  };
  const x = job && job.view,
    share = sheetHere() && !onlySaved(kind),
    pages = job && job.doc ? job.doc.getNumberOfPages() : 0;
  if (reading && job && job.doc)
    return (
      <Sheet
        title={x.label}
        sub="The words of the PDF, in the same order, in one column."
        onClose={onClose}
        foot={
          <button type="button" class="btn quiet" onClick={back}>
            Back to the check
          </button>
        }
      >
        <Shown kind={kind} />
        <Reading nodes={job.doc.reading} />
      </Sheet>
    );
  return (
    <Sheet
      title="Check the PDF first"
      sub={x ? x.label : 'Reading the case…'}
      onClose={onClose}
      foot={
        <>
          <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
            Back
          </button>
          <button type="button" class="btn" disabled={busy || !pages} onClick={() => save(false)}>
            {!pages && !(said && said.stop) ? 'Making the PDF…' : share ? 'Share test PDF' : 'Save test PDF'}
          </button>
        </>
      }
    >
      {said && (
        <div class={'notice' + (said.stop ? ' stop' : '')} role="alert" ref={note}>
          <p>{said.text}</p>
          {said.save && !native && (
            <button type="button" class="link" onClick={() => save(true)}>
              Save it to downloads
            </button>
          )}
        </div>
      )}
      {x && <Preview x={x} pages={pages} read={() => setReading(true)} />}
    </Sheet>
  );
}

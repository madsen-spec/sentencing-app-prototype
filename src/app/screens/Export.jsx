import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fresh, openWaiting, sameWork, state, toast, useOpened, useStore, waitsFor } from '../store.js';
import { nb } from '../model.js';
import { reportOf } from '../report.js';
import { LOOK, NOT_FOR_CLIENTS, OUTSIDE, REPORTS, clientWaits } from '../output.js';
import { firstPage } from '../reading.js';
import { Dots, Fold, Sheet, ToPart } from '../ui.jsx';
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
const Points = ({ list }) => (
  <ul class="group pad open-points">
    {list.map(t => (
      <li>{nb(t)}</li>
    ))}
  </ul>
);
const named = l => nb(l.map(k => k.title).join('; '));
/* What the preview says, in the order it is needed: for whom and which side, what is still open, who may see an answer in it, and how its first page reads. The lists of charges and figures and the details of the file stand closed under their names.
   x: from outputOf(). pages: 0 until the PDF is made. nodes: its words. read: opens all of them as a page. */
export function Preview({ x, pages, nodes, read }) {
  const [open, setOpen] = useOpened('preview', state.current.id + '|' + x.kind),
    part = k => ({ open: !!open[k], onFlip: () => setOpen({ [k]: !open[k] }) }),
    later = x.risks.filter(t => !x.pressing.includes(t)),
    { counts } = x,
    page = nodes && firstPage(nodes),
    held = [
      `${counts.in.length} in the PDF`,
      /* What the figures do not hold is named at once. The whole list is further down. */
      counts.out.length > 0 && `${counts.out.length} left out of the figures (${named(counts.out)})`,
      counts.aside.length > 0 && `${counts.aside.length} not calculated (${named(counts.aside)})`,
    ].filter(Boolean);
  return (
    <>
      <Shown kind={x.kind} />
      <p class="foot top">{LOOK}</p>
      {/* On a phone both parts begin below the first screen. The links say how much there is, and not which answers are private. */}
      {x.risks.length + x.answers.length > 0 && (
        <nav class="to-parts" aria-label="Parts of this check">
          {x.risks.length > 0 && (
            <ToPart to="still-open">
              Still open: {x.risks.length} {x.risks.length === 1 ? 'point' : 'points'}
            </ToPart>
          )}
          {x.answers.length > 0 && <ToPart to="private-answers">Private answers: {x.answers.length}</ToPart>}
        </nav>
      )}
      <Sum
        rows={[
          ['Written for', x.reader],
          ['Side', x.side],
          ['Charges', held.join(', ')],
          ['Prior record score', x.score],
          ['Review', <Dots as="span" list={x.review} />],
        ]}
      />
      {x.scope && <p class="notice stop">{nb(x.scope)}</p>}
      {x.omitted && <p class="foot out">{x.omitted}</p>}
      <section>
        <h2 id="still-open">Still open</h2>
        <Points list={x.pressing} />
        {later.length > 0 && (
          <div class="folds pieces">
            <Fold
              label={`${later.length} more open ${later.length === 1 ? 'point' : 'points'}`}
              sub={x.about}
              id="more-open"
              {...part('open')}
            >
              <Points list={later} />
            </Fold>
          </div>
        )}
      </section>
      {x.answers.length > 0 && (
        <section>
          <h2 id="private-answers">Private answers</h2>
          <p class="foot top">
            Someone who reads the PDF can learn or guess these: {nb(x.answers.join(', '))}. Check who will receive it.
          </p>
        </section>
      )}
      {read && (
        <section>
          <h2>{pages ? `Page 1 of ${pages}` : 'Page 1'}</h2>
          <div class="page-one" aria-busy={!pages}>
            {page ? <Reading nodes={page.opening} inside /> : <p class="foot">Making the PDF…</p>}
          </div>
          {page?.rest.length > 0 && (
            <div class="folds pieces">
              <Fold label="The rest of page 1" sub={nb(page.heads.join('; '))} id="rest-of-page" {...part('page')}>
                <div class="page-one">
                  <Reading nodes={page.rest} inside />
                </div>
              </Fold>
            </div>
          )}
          <button type="button" class="btn quiet full" data-id="read" disabled={!pages} onClick={read}>
            {pages > 1 ? `Read all ${pages} pages here` : 'Read it here as a page'}
          </button>
        </section>
      )}
      <section>
        <h2>What is in it</h2>
        <div class="folds pieces">
          <div class="subject">
            <Fold label="Charges" sub={nb(counts.in.map(k => k.title).join('; '))} id="in-charges" {...part('charges')}>
              <div class="in">
                <Counts name="In the PDF" list={counts.in} />
                <Counts name="Left out of the figures" list={counts.out} />
                <Counts name="Not calculated" list={counts.aside} />
              </div>
            </Fold>
          </div>
          <div class="subject">
            <Fold label="Figures" sub="In short. The pages have the exact words." id="in-figures" {...part('figures')}>
              <Sum rows={x.figures.map(f => [f.name, f.value])} />
            </Fold>
          </div>
          <div class="subject">
            <Fold label="File details" sub="Name, contents and length" id="in-file" {...part('file')}>
              <Sum
                rows={[
                  ['File', <span class="file">{parted(x.file)}</span>],
                  ['Contents', x.holds],
                  ['Length', pages ? `${pages} ${pages === 1 ? 'page' : 'pages'}` : '…'],
                  x.shownLabel && ['Label', `“${x.shownLabel}” is printed in it`],
                ]}
              />
            </Fold>
          </div>
        </div>
      </section>
      <p class="foot top">{OUTSIDE}</p>
    </>
  );
}
/* The last look before a PDF leaves the app. It shows what is in the PDF, what is not, and what is still open. Only the button at the end makes a file, from the case exactly as it is shown here. Back, the cross, Escape and a tap beside the sheet make none.
   onDay: opens the form for the day of the offense, which the client's summary waits for. */
export function Export({ kind, onClose, onDay }) {
  const s = useStore(),
    [job, setJob] = useState(null),
    [busy, setBusy] = useState(false),
    [said, setSaid] = useState(null),
    [reading, setReading] = useState(false),
    note = useRef(null),
    turn = useRef(0),
    here = useRef(true),
    wait = kind === 'client' && clientWaits(s.current);
  const stop = why => {
    window.__closeSheet?.();
    if (why) setTimeout(() => openWaiting(why), 240);
  };
  /* was: the case of the preview before, when the case changed or another case or side was opened while its preview was open. */
  const make = async was => {
    const n = ++turn.current,
      on = () => here.current && n === turn.current;
    await fresh();
    if (!on()) return;
    const c = state.current,
      why = waitsFor(c);
    if (why) return stop(why);
    const made = reportOf(kind, c);
    if (!made) return stop();
    /* Neither the PDF nor its preview is made. */
    if (made.waits) return setJob(null);
    const one = { c, view: made.view };
    setReading(false);
    setJob(one);
    setSaid(
      was
        ? {
            text:
              was.id === c.id && was.side === c.side
                ? 'The case has just changed in another window. This is the new preview, so check it again.'
                : 'Another case or another side is open now. This is its preview, so check it again.',
          }
        : null,
    );
    try {
      const doc = await made.pdf();
      if (on()) setJob({ ...one, doc });
    } catch (e) {
      log('the PDF was not made', e);
      if (on()) setSaid({ stop: true, text: e.say || BROKEN.build });
    }
  };
  useEffect(
    () => () => {
      here.current = false;
    },
    [],
  );
  /* Again once another window has entered the day. */
  useEffect(() => {
    make();
  }, [!!wait]);
  /* The button is pressed at the end of the preview, and a message stands at its start. */
  useLayoutEffect(() => {
    if (said) bring(note.current, 'start', 'instant');
  }, [said]);
  const changed = job && s.current !== job.c && !sameWork(s.current, job.c);
  useEffect(() => {
    if (changed) make(job.c);
  }, [changed]);
  const save = async download => {
    if (busy || !job?.doc) return;
    setBusy(true);
    setSaid(null);
    try {
      await fresh();
      const why = waitsFor(state.current);
      if (why) return stop(why);
      if (!sameWork(state.current, job.c)) return void (await make(job.c));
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
  if (wait)
    return (
      <Sheet
        title={REPORTS[kind].label}
        onClose={onClose}
        foot={
          <>
            <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
              Back
            </button>
            <button type="button" class="btn" onClick={onDay}>
              Enter the date
            </button>
          </>
        }
      >
        <div class="notice stop" role="alert">
          <p>{nb(wait.text)}</p>
        </div>
      </Sheet>
    );
  if (reading && job && job.doc)
    return (
      <Sheet
        tables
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
      tables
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
      {x && <Preview x={x} pages={pages} nodes={job.doc?.reading} read={() => setReading(true)} />}
    </Sheet>
  );
}

/* Scan or Import Charges: the window over the app that takes a complaint from its pages to the counts of a case. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { supported } from '../../reader/client.js';
import { addReviewed, alreadyIn, intakeTarget, movedTarget, partlyIn, readBefore } from '../store.js';
import { buildBatch } from './decisions.mjs';
import { openJob } from './job.js';
import { TOO_OLD } from './old.js';
import { COMPLAINT, ended, markScan } from './open.js';
import { Pages, comes } from './Pages.jsx';
import { Check } from './Check.jsx';
import { begins, catalog } from './lines.js';
import { Match, stays } from './Match.jsx';
import { Busy, Frame, MOVED, openWindow } from './window.jsx';

const STEPS = [
  ['pages', 'Pages'],
  ['check', 'Check'],
  ['match', 'Charges'],
];
const DOING = {
  python: 'Starting the reader. The first time takes a little longer.',
  engines: 'Starting the reader. The first time takes a little longer.',
  reader: 'Starting the reader. The first time takes a little longer.',
};
function Reading({ job }) {
  const { what, step, page, total } = job.s.busy,
    { files } = job.s;
  return (
    <Busy
      say={
        what === 'verify'
          ? 'Comparing your check with the reading…'
          : what === 'again' && !page
          ? 'The reader starts again. Your check stays as it is…'
          : what === 'pages'
          ? page
            ? `Getting page ${page} of ${total}…`
            : 'Waiting for the pages…'
          : what === 'device' && !files && step === 'reader'
          ? 'Checking each part of the reader…'
          : page
          ? `Reading page ${page} of ${total}…`
          : files
          ? comes(files)
          : DOING[step] || 'Getting the pages ready…'
      }
      at={page ? page - 0.5 : files ? files.got : undefined}
      of={files && !page ? files.all : total}
      onStop={job.cancel}
    />
  );
}
function Intake({ job, begun, close, listen }) {
  const [, draw] = useState(0),
    [target, setTarget] = useState(begun),
    { phase, busy, error, reading } = job.s;
  listen(() => draw(n => n + 1));
  /* Pages that are still in the phone's own scanner count too. */
  const held = job.any() || busy?.what === 'pages';
  useEffect(() => void markScan(held && COMPLAINT), [held]);
  const inner = useRef(null);
  const commit = () => {
    try {
      const now = movedTarget(target);
      if (now) {
        setTarget(now);
        job.be({ person: false, counsel: false });
        return job.say(MOVED);
      }
      const batch = buildBatch({
        projection: job.s.mapped.projection,
        review: job.s.mapped.review,
        digest: reading.sha256,
        choices: job.s.choices,
        identity: job.s.sure.person,
        counsel: job.s.sure.counsel,
        catalog: catalog(),
        begins,
        runtime: reading.runtime,
        manifest: reading.manifest,
        ends: Object.fromEntries(job.s.mapped.projection.charges.map(r => [r.id, job.contrary(r.id)])),
        opened: Object.fromEntries(job.s.mapped.projection.charges.map(r => [r.id, job.openedBy(r.id)])),
        origins: Object.fromEntries(Object.entries(job.s.review.instead).map(([read, made]) => [made, read])),
        ...job.handed(),
        numbered: job.s.mapped.projection.charges.map(r => r.id).filter(job.numbered),
      });
      addReviewed(target, batch, job.leftOut().length);
      close({ added: true });
    } catch (e) {
      job.say(e.message);
    }
  };
  return (
    <Frame
      title="Scan or Import Charges"
      steps={STEPS}
      still="match"
      {...{ phase, busy, files: job.s.files, error, close, inner }}
      /* Close asks first when there is something to lose, and a photo that is just being taken counts. */
      holds={() => job.any() || inner.taking?.()}
      lose="Close without adding anything? The pages and your checks are given up."
      onStop={job.cancel}
      over={busy && <Reading job={job} />}
    >
      {!supported() ? (
        <div class="ci-body">
          <div class="ci-narrow">
            <p class="notice stop">{TOO_OLD} You can still find each charge by hand.</p>
          </div>
        </div>
      ) : phase === 'pages' ? (
        <Pages
          job={job}
          inner={inner}
          where={
            target.fresh
              ? 'The charges go into the empty case that is open, after you have checked each one.'
              : `The charges go into a new case, after you have checked each one. ${stays(target)}`
          }
        />
      ) : phase === 'check' ? (
        <Check job={job} />
      ) : (
        <Match
          job={job}
          target={target}
          earlier={readBefore([reading.sha256, ...reading.manifest.map(m => m.sha256)])}
          known={alreadyIn}
          partly={partlyIn}
          onCommit={commit}
        />
      )}
    </Frame>
  );
}
export const openIntake = () =>
  openWindow(({ paint, close, listen }) => {
    const job = openJob({ paint });
    return { job, view: <Intake {...{ job, begun: intakeTarget(), close, listen }} /> };
  }, ended);

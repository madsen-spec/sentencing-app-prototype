/* The intake form PA-01: the window that takes one interview from the page to a case. First the page or an empty set of answers, then the answers section by section beside the page, then the charges. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Camera, Download, FileText, Keyboard, Share } from 'lucide-preact';
import { supported } from '../../reader/client.js';
import { here } from '../../reader/files.mjs';
import { WEB } from '../../reader/web.mjs';
import { intakeTarget, movedTarget, openInterview } from '../store.js';
import { platform, sharePdf, sheetHere, tap } from '../platform.js';
import { CameraView } from '../intake/Camera.jsx';
import { comes } from '../intake/Pages.jsx';
import { TOO_OLD } from '../intake/old.js';
import { stays } from '../intake/Match.jsx';
import { catalog } from '../intake/lines.js';
import { land } from '../intake/land.js';
import { FORM, ended, markScan } from '../intake/open.js';
import { Busy, Frame, MOVED, openWindow } from '../intake/window.jsx';
import { NEEDS } from '../../reader/form/needs.mjs';
import { summary } from './answers.mjs';
import { caseOf } from './charges.mjs';
import { openFormJob } from './job.js';
import { Answers } from './Answers.jsx';
import { CasePage } from './CasePage.jsx';
import blank from './Colloquy-Intake-PA01.pdf?url';
import './form.css';

const STEPS = [
    ['page', 'Form'],
    ['answers', 'Answers'],
    ['case', 'Charges'],
  ],
  NAME = 'Colloquy-Intake-PA01.pdf';
/* The empty form goes out the way a report does: into the downloads, or through the share sheet of a phone. */
async function getBlank() {
  const r = await fetch(blank);
  if (!r.ok) return 'failed';
  const b = new Blob([await r.arrayBuffer()], { type: 'application/pdf' }),
    text = await new Promise((yes, no) => {
      const f = new FileReader();
      f.onload = () => yes(f.result);
      f.onerror = no;
      f.readAsDataURL(b);
    });
  return (await sharePdf({ output: kind => (kind === 'blob' ? b : text) }, NAME)).how;
}
const Way = ({ icon: Icon, name, detail, onClick, id }) => (
  <button type="button" class="ci-way" data-id={id} onClick={onClick}>
    <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
    <span>
      <b>{name}</b>
      <small>{detail}</small>
    </span>
  </button>
);
function Page({ job, inner, where }) {
  const file = useRef(),
    leaves = useRef(null),
    [camera, setCamera] = useState(false),
    [said, setSaid] = useState(''),
    [has, setHas] = useState(true),
    can = supported(),
    back = () => (setCamera(false), land('[data-id=form-photo]'));
  useEffect(() => void here(NEEDS).then(setHas), []);
  useEffect(() => {
    inner.current = camera ? () => leaves.current() : null;
    return () => (inner.current = null);
  }, [camera]);
  if (camera)
    return (
      <CameraView
        leaves={leaves}
        taken={0}
        once
        onClose={back}
        onShot={f => {
          back();
          job.read(f);
        }}
      />
    );
  const get = async () => {
    tap();
    setSaid('');
    const how = await getBlank().catch(() => 'failed');
    setSaid(
      how === 'saved'
        ? 'The empty form is in your downloads.'
        : ['failed', 'unwritten'].includes(how)
        ? 'The empty form could not be handed over. Try again, or type the answers here.'
        : '',
    );
  };
  return (
    <div class="ci-body">
      <div class="ci-narrow">
        <p class="ci-lead">
          <b>One page for one interview and one docket.</b> Fill it in on a screen, or print it and write in dark block
          letters.
        </p>
        <div class="ci-ways start">
          <Way
            id="form-blank"
            icon={sheetHere() ? Share : Download}
            name="Get the empty form"
            detail="A PDF to print or to fill in"
            onClick={get}
          />
        </div>
        <p class="foot" role="status">
          {said}
        </p>
        <h3>When it is filled in</h3>
        {!can && <p class="notice stop">{TOO_OLD} You can still type the answers.</p>}
        <div class="ci-ways start">
          {can && (
            <>
              <Way
                id="form-file"
                icon={FileText}
                name="Choose the form"
                detail="The filled PDF, or a photo or scan of the page"
                onClick={() => file.current.click()}
              />
              <Way
                id="form-photo"
                icon={Camera}
                name="Take a photo"
                detail="The whole page, with all four black squares"
                onClick={() => (tap(), setCamera(true))}
              />
            </>
          )}
          <Way
            id="form-type"
            icon={Keyboard}
            name="Type the answers"
            detail="The same questions, without a page"
            onClick={() => (tap(), job.byHand())}
          />
        </div>
        <input
          ref={file}
          type="file"
          hidden
          aria-label="The filled intake form"
          accept={platform === 'android' ? 'application/pdf,image/*' : 'application/pdf,.pdf,image/*'}
          onChange={e => {
            const [f] = e.currentTarget.files;
            e.currentTarget.value = '';
            if (f) job.read(f);
          }}
        />
        {can && !has && (
          <p class="notice ci-comes">
            The first time, the reader for the form comes over, about 23 MB. If this browser has room, it stays here and
            then works without a connection.
          </p>
        )}
        <p class="foot out">
          {where} It is read on this device and nothing is sent. This is a test version, so use a made-up person only.
        </p>
      </div>
    </div>
  );
}
function Form({ job, begun, close, listen }) {
  const [, draw] = useState(0),
    [target, setTarget] = useState(begun),
    { phase, busy, error, files } = job.s,
    held = job.any(),
    inner = useRef(null);
  listen(() => draw(n => n + 1));
  useEffect(() => void markScan(held && FORM), [held]);
  const commit = () => {
    try {
      const now = movedTarget(target);
      if (now) {
        setTarget(now);
        job.sure(false);
        return job.say(MOVED);
      }
      const { answers, picks, more } = job.s;
      openInterview(target, caseOf(answers, picks, catalog(), more), {
        sections: summary(answers),
        orders: !!answers.values.urgent.trim(),
      });
      close({ added: true });
    } catch (e) {
      job.say(e.message);
    }
  };
  return (
    <Frame
      title="Intake Form"
      steps={STEPS}
      still="case"
      {...{ phase, busy, files, error, close, inner }}
      holds={job.any}
      lose="Close without opening a case? The answers and your checks are given up."
      onStop={job.cancel}
      over={
        busy && (
          <Busy
            say={
              busy.total
                ? `Reading entry ${busy.page} of ${busy.total}…`
                : files
                ? comes(files)
                : 'Getting the page ready…'
            }
            at={busy.total ? busy.page - 0.5 : files ? files.got : undefined}
            of={busy.total || files?.all}
            onStop={job.cancel}
          />
        )
      }
    >
      {phase === 'page' ? (
        <Page
          {...{ job, inner }}
          where={
            target.fresh
              ? 'The answers go into the empty case that is open, after you have checked them.'
              : `The answers go into a new case, after you have checked them. ${stays(target)}`
          }
        />
      ) : phase === 'answers' ? (
        <Answers job={job} />
      ) : (
        <CasePage job={job} target={target} onCommit={commit} />
      )}
    </Frame>
  );
}
export const openForm = () =>
  openWindow(({ paint, close, listen }) => {
    const job = openFormJob({ paint });
    return { job, view: <Form {...{ job, begun: intakeTarget(), close, listen }} /> };
  }, ended);

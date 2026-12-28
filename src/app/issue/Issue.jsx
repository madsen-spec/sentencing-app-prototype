/* “Report an issue”, which every screen has: in the line at the top, in the head of every sheet, over the scan of a complaint and on the pages that open when something went wrong.
   It is a window of its own, so it opens over whatever is there and leaves it as it was. Nothing is sent from here. The person keeps the report on this device, and emails it from their own mail app or shares it by hand. */
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Flag, Mail, Share2, Trash2, X } from 'lucide-preact';
import { openIntake } from 'virtual:intake';
import { state } from '../store.js';
import { entry, gradeText, listOf } from '../model.js';
import { idOf } from '../../engine/unlisted.mjs';
import { version } from '../approval.js';
import { checked } from '../data.js';
import { LINK_MOST, canMail, native, openMail, platform, shareText, tap, textSheet } from '../platform.js';
import { ADDRESS } from './address.js';
import { KINDS, LONG, MOST, dayOf, fileName, mailOf, reportOf, systemOf, textOf, titleOf } from './issue.mjs';
import { dropReport, keepReport, reports, typed } from './kept.js';

const TABS = { charges: 'Charges', case: 'Case', matrix: 'Matrix', guide: 'Guide' };
/* The name of the screen, never what stands on it. The title of a sheet can hold the label of a case, so only the fact that one is open is named. */
const placeOf = () =>
  document.querySelector('.crash')
    ? 'The page after an error'
    : [
        state.court ? 'Court view' : TABS[state.tab] || 'Charges',
        !state.court && state.open && 'page of a charge',
        document.querySelector('.sheet') && 'with a sheet open',
      ]
        .filter(Boolean)
        .join(', ');
const chargeOf = () => {
  try {
    const o = state.open,
      spec = o && (o.uid ? listOf(state.current).find(c => c.uid === o.uid)?.spec : o.spec),
      id = spec && idOf(spec),
      e = id !== null && id !== undefined && entry(id);
    return e ? `${e.cite}, ${gradeText(e.cls)}` : '';
  } catch {
    return '';
  }
};
const factsOf = (where, more) => [
  `Colloquy ${__VERSION__}, rules ${version}, sources checked ${checked}`,
  `Screen: ${where || placeOf()}`,
  systemOf(navigator.userAgent, platform),
  `Window ${innerWidth} by ${innerHeight}, text ${Math.round(
    (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) * 100,
  )}%`,
  ...more,
];
/* A build without the reader never speaks of reading a complaint. */
const kinds = KINDS.filter(([k]) => k !== 'scan' || openIntake);
/* charge: the line that was ticked, not a yes, so the tick never passes to another charge that is opened later. */
const EMPTY = { kind: '', text: '', expected: '', charge: '' };
const LOST = 'This device did not keep the report. Share it now, or it is gone when the app closes.';
const NO_ROOM = 'There was no room for this report, so it was not kept. Delete one below and keep it then.';
const SHARE = native ? 'Share' : 'Share or save';
const shareIt = r => shareText(textOf(r), fileName(r));
/* → 'mail' when the link was handed to the device, which is all a page can know, or 'long' */
const mailIt = r => {
  const link = mailOf(r, ADDRESS, LINK_MOST);
  if (link) openMail(link);
  return link ? 'mail' : 'long';
};
/* The way that always works. Only a share sheet sends anything. A saved file still has to be attached. */
const byHand = () =>
  textSheet()
    ? `send it to ${ADDRESS} with “${SHARE}” below.`
    : `save it with “${SHARE}” below and attach the file to an email to ${ADDRESS}.`;
/* how: what became of the sharing. safe: whether the device has the report. listed: whether it stands in the list below. */
const saidOf = (how, safe, listed = true) =>
  how === 'mail' || how === 'long'
    ? [
        how === 'long'
          ? `This report is too long for an email link.${listed ? ` To send it, ${byHand()}` : ''}`
          : `Your mail app should open with the report. It is sent only when you press Send there.${
              listed ? ` If no email opens, ${byHand()}` : ''
            }`,
        listed && (safe ? 'The report is still on this device.' : 'This device itself did not keep the report.'),
      ]
        .filter(Boolean)
        .join(' ')
    : how === 'shared'
    ? `The report was handed over. ${safe ? 'It is still on this device.' : 'This device itself did not keep it.'}`
    : how === 'saved'
    ? `The report was saved as a file. To send it, attach the file to an email to ${ADDRESS}.${
        safe ? '' : ' The app itself did not keep it.'
      }`
    : !safe
    ? LOST
    : how === 'closed'
    ? 'The report was not shared. It is still on this device.'
    : 'The report could not be shared. Open it below and copy it by hand.';

function Kept({ r, onShare, onMail, onDrop }) {
  const [sure, setSure] = useState(false);
  return (
    <li>
      <details>
        <summary>
          <b>{titleOf(r)}</b>
          <small>{dayOf(r.at)}</small>
        </summary>
        <pre>{textOf(r)}</pre>
      </details>
      <div class="pair is-acts">
        <button type="button" class="btn quiet" onClick={() => (sure ? onDrop(r) : setSure(true))}>
          <Trash2 size={17} aria-hidden="true" /> {sure ? 'Delete for good' : 'Delete'}
        </button>
        <button type="button" class="btn quiet" onClick={() => onShare(r)}>
          <Share2 size={17} aria-hidden="true" /> {SHARE}
        </button>
        {canMail && (
          <button type="button" class="btn quiet" onClick={e => e.detail < 2 && onMail(r)}>
            <Mail size={17} aria-hidden="true" /> Email
          </button>
        )}
      </div>
    </li>
  );
}
function Issue({ close, where, more }) {
  const [d, setD] = useState(typed.now || EMPTY),
    [kept, setKept] = useState({ list: [], safe: true }),
    [said, setSaid] = useState(''),
    [charge] = useState(chargeOf),
    [facts] = useState(() => factsOf(where, more)),
    title = useRef(),
    note = useRef(),
    put = patch => {
      const next = { ...d, ...patch };
      typed.now = next;
      setD(next);
    };
  useEffect(() => {
    title.current?.focus();
    reports().then(setKept);
  }, []);
  const now = () =>
    reportOf(
      { ...d, charge: d.charge === charge && charge, facts },
      { id: crypto.randomUUID?.() || String(Date.now()), at: new Date().toISOString() },
    );
  /* What was done is said beside the buttons, and the focus goes there: the button that was pressed can be gone. */
  const tell = words => {
    setSaid(words);
    setTimeout(() => {
      note.current?.scrollIntoView({ block: 'nearest' });
      note.current?.focus({ preventScroll: true });
    });
  };
  const share = async r => tell(saidOf(await shareIt(r), kept.safe)),
    mail = r => (tap(), tell(saidOf(mailIt(r), kept.safe))),
    drop = async r => {
      setKept(await dropReport(r.id));
      tell('The report was deleted.');
    };
  /* out: shareIt or mailIt, or nothing for a report that only stays here. */
  const keep = async out => {
    const r = now();
    if (!r) return;
    tap();
    /* A browser opens the share sheet or a mail app only right after a tap, so nothing comes before it there. A phone may end this app while the mail app is open, so the report is kept first. */
    const last = native && out === mailIt,
      early = out && !last && out(r),
      k = await keepReport(r),
      gone = last ? out(r) : early;
    setKept(k);
    /* Another window filled the last place. What was typed stays. */
    if (k.full) return tell([gone && saidOf(await gone, false, false), NO_ROOM].filter(Boolean).join(' '));
    typed.now = null;
    setD(EMPTY);
    if (gone) tell(saidOf(await gone, k.safe));
    else tell(k.safe ? 'The report is kept on this device. Send it when you are ready.' : LOST);
  };
  const full = kept.list.length >= MOST,
    some = d.text.trim().length > 0 && !full;
  return (
    <>
      <header class="is-top">
        <h2 id="is-title" ref={title} tabIndex={-1}>
          Report an issue
        </h2>
        <button type="button" class="round" aria-label="Close" onClick={close}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div class="is-body">
        <p class="foot out">
          Nothing is sent by itself. A report stays on this device until you delete it. Leave out names, docket numbers
          and the facts of a real case.
        </p>
        <fieldset>
          <legend>What is it about?</legend>
          {kinds.map(([k, t]) => (
            <label key={k}>
              <input type="radio" name="is-kind" checked={d.kind === k} onChange={() => put({ kind: k })} />
              <span>{t}</span>
            </label>
          ))}
        </fieldset>
        <label class="is-text">
          <span>What happened?</span>
          <textarea rows={4} maxLength={LONG} value={d.text} onInput={e => put({ text: e.currentTarget.value })} />
        </label>
        <label class="is-text">
          <span>What did you expect? (optional)</span>
          <textarea
            rows={2}
            maxLength={LONG}
            value={d.expected}
            onInput={e => put({ expected: e.currentTarget.value })}
          />
        </label>
        {charge && (
          <label class="is-tick">
            <input
              type="checkbox"
              checked={d.charge === charge}
              onChange={e => put({ charge: e.currentTarget.checked ? charge : '' })}
            />
            <span>
              Add the line of the open charge <small>{charge}</small>
            </span>
          </label>
        )}
        <details class="is-facts">
          <summary>What else goes with it</summary>
          <ul>
            {facts.map(f => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
        {full && (
          <p class="notice stop">There are {MOST} reports here. Delete one that is no longer needed to make room.</p>
        )}
        <p class={said ? 'notice' : 'is-none'} role="status" tabIndex={-1} ref={note}>
          {said}
        </p>
        <div class="is-send">
          {canMail && (
            <>
              <button type="button" class="btn" disabled={!some} onClick={() => keep(mailIt)}>
                <Mail size={18} aria-hidden="true" /> Keep and email
              </button>
              <p class="foot out">
                Opens your own mail app. The email goes to <span class="is-to">{ADDRESS}</span> and shows your email
                address.
              </p>
            </>
          )}
          <div class="pair">
            <button type="button" class="btn quiet" disabled={!some} onClick={() => keep()}>
              Keep it here
            </button>
            <button type="button" class={canMail ? 'btn quiet' : 'btn'} disabled={!some} onClick={() => keep(shareIt)}>
              {native ? 'Keep and share' : 'Keep and save'}
            </button>
          </div>
        </div>
        {kept.list.length > 0 && (
          <section>
            <h3>{kept.safe ? 'Reports on this device' : 'Reports in this window'}</h3>
            <ul class="is-kept">
              {kept.list.map(r => (
                <Kept key={r.id} r={r} onShare={share} onMail={mail} onDrop={drop} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
/* where: the name of the screen, for a window that lies over the app. more: further lines about it. */
export function openIssue({ where = '', more = [] } = {}) {
  if (document.querySelector('dialog.issue')) return;
  const from = document.activeElement === document.body ? window.__pressed : document.activeElement,
    outer = window.__closeSheet,
    box = document.createElement('dialog'),
    close = () => {
      if (!box.isConnected) return;
      window.__closeSheet = outer;
      render(null, box);
      box.close();
      box.remove();
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  box.className = 'issue';
  box.setAttribute('aria-labelledby', 'is-title');
  box.addEventListener('cancel', e => {
    e.preventDefault();
    close();
  });
  box.addEventListener('click', e => e.target === box && close());
  document.body.append(box);
  window.__closeSheet = close;
  render(<Issue {...{ close, where, more }} />, box);
  box.showModal();
}
/* class: round in the head of a window. Without one it is the flag at the end of the line at the top. words: a full button. */
export const IssueButton = ({ where, more, words, class: c = 'round' }) => (
  <button
    type="button"
    class={words ? 'btn quiet' : c}
    aria-label={words ? undefined : 'Report an issue'}
    title={words ? undefined : 'Report an issue'}
    aria-haspopup="dialog"
    onClick={() => (tap(), openIssue({ where, more }))}
  >
    <Flag size={words ? 18 : c === 'round' ? 19 : 15} aria-hidden="true" />
    {words && ' Report an issue'}
  </button>
);

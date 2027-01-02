import { flushSync } from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { TriangleAlert } from 'lucide-preact';
import {
  clearCase,
  eraseAll,
  eraseRest,
  isEmpty,
  isStored,
  keepCase,
  saveAgain,
  toast,
  useHeld,
  useStore,
} from '../store.js';
import { ONLY_HERE, bring, native, tap } from '../platform.js';

const HERE = native ? 'device' : 'browser',
  /* The words for each key of the store that an erase can leave behind (disk.js). */
  LEFT = {
    current: 'the case open last',
    cases: 'the list of saved cases',
    recents: 'charges looked up in an earlier version',
    place: 'the screen open last',
    unread: 'a saved list that could not be read',
  };
const list = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
/* The store of the window did not let a case go, or cannot be read. Nobody can say then that it is gone. */
const UNSURE = `${
  native ? 'This app' : 'This window'
} may still contain the earlier case. Erasure is not confirmed. Do not share the device.`;
/* What an erase left on the device, in words. x: what eraseAll returned, or state.left. */
export const leftWords = x =>
  list(
    [
      ...(x.left || []).map(k => LEFT[k] || k),
      x.temporary && 'a temporary copy of a PDF',
      x.reports && 'a report of an issue',
    ].filter(Boolean),
  );

/* The number that an erase leaves behind keeps old cases closed. Without it they can open again. A case that the window did not let go stays closed once its ID is written down. */
const after = x =>
  x.told && (!x.here || x.shut) && !(x.left || []).some(k => ['recents', 'unread'].includes(k))
    ? 'The app does not open it any more.'
    : 'It may come back after a reload.';
/* What is still there, the window first: nobody can say that the case in it is gone. */
const LeftOver = ({ x, lead }) => {
  const there = leftWords(x);
  return (
    <>
      <b>{x.here ? UNSURE : there ? lead : 'Not finished.'}</b> {there && `Still on this device: ${there}. `}
      {(x.here || there) && after(x)}
    </>
  );
};
/* What to do where a second try does not help. It takes out everything, so what is still needed is kept elsewhere first. */
const LastResort = () => (
  <p class="foot">
    If that does not help, save other work, then{' '}
    {native ? 'delete the app from this phone' : 'clear this site’s data in the browser settings'}. Downloads, shared
    copies and backups are separate.
  </p>
);

/* Where the case on the screen is kept, right under its label, with the two things a person can do about it. */
export function KeptLine() {
  const s = useStore(),
    c = s.current,
    kept = isStored(c.id),
    [sure, setSure] = useHeld('clear', false),
    [busy, setBusy] = useState(false),
    box = useRef(),
    refused = s.refused && s.refused.id === c.id && s.refused;
  /* Each of these buttons goes when it is pressed, so the focus goes to what stands there instead. */
  const ask = on => {
      flushSync(() => setSure(on));
      const all = box.current?.querySelectorAll('.chips button');
      all?.[on ? 0 : all.length - 1]?.focus({ preventScroll: true });
    },
    clear = () => {
      flushSync(() => {
        setSure(false);
        clearCase();
      });
      document.querySelector('.case h1')?.focus({ preventScroll: true });
    };
  const keep = async () => {
    if (busy) return;
    tap();
    setBusy(true);
    await keepCase();
    setBusy(false);
  };
  if (!kept && isEmpty(c))
    return (
      <p class="foot keeps" data-kept="empty">
        {native
          ? 'Temporary workspace. New work ends when the app closes, unless you press Keep.'
          : 'Temporary workspace. New work stays in this window until you press Keep.'}
      </p>
    );
  return (
    <div class="keeps" data-kept={kept ? 'device' : 'window'} ref={box}>
      <p class="foot">
        {kept
          ? `Kept on this device until you erase it. No password protects it. ${
              native ? 'Anyone who can open this app' : 'Anyone with access to this browser profile'
            } may see it.`
          : native
          ? 'Temporary workspace. Not kept. It ends when the app closes, and the phone can close the app while you use another one.'
          : s.fragile
          ? 'Temporary workspace. Not kept. This browser holds it for this page only, so a reload loses it.'
          : 'Temporary workspace. Not kept. It is in this window only and ends when you close it.'}
      </p>
      {refused && (
        <p class="foot warn" role="alert">
          {`This ${HERE} ${refused.full ? 'has no room for the case' : 'did not take the case'}, so it is not kept. ${
            refused.full ? 'Free some space or erase older cases, then' : 'You can'
          } try again.`}
        </p>
      )}
      {sure ? (
        <>
          <p class="foot" id="sure-clear">
            Delete this case from this device?
          </p>
          <div class="chips" role="group" aria-labelledby="sure-clear">
            <button type="button" class="chip" onClick={() => ask(false)}>
              Leave it
            </button>
            <button type="button" class="chip red" onClick={clear}>
              Delete
            </button>
          </div>
        </>
      ) : (
        <div class="chips">
          {!kept && (
            <button type="button" class="chip on" onClick={keep}>
              {busy ? 'Keeping…' : refused ? 'Try again to keep it' : 'Keep on this device'}
            </button>
          )}
          <button type="button" class="chip" onClick={() => (kept ? ask(true) : clear())}>
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

/* What went wrong with the store and is still so. Each says what is not safe and gives a way to try again. */
export function StoreNotes() {
  const s = useStore(),
    [busy, setBusy] = useState(false);
  const run = fn => async () => {
    if (busy) return;
    setBusy(true);
    await fn();
    setBusy(false);
  };
  return (
    <>
      {s.left && (
        <div class="notice stop" role="status">
          <p>
            <TriangleAlert size={18} aria-hidden="true" /> <LeftOver x={s.left} lead="Erasing was not finished." />
          </p>
          {s.left.here && <LastResort />}
          <button
            type="button"
            class="link"
            onClick={run(async () => {
              const r = await eraseRest();
              if (!r.left.length && !r.temporary && !r.here && r.told)
                toast(
                  r.reports
                    ? 'The cases are erased. A report of an issue is still on this device'
                    : 'Erased. Nothing old is left on this device',
                );
            })}
          >
            {busy ? 'Erasing…' : 'Try again'}
          </button>
        </div>
      )}
      {s.trouble && (
        <div class="notice stop" role="status">
          <p>
            <TriangleAlert size={18} aria-hidden="true" />{' '}
            {s.trouble.off
              ? `This ${HERE} does not let the app read or write its storage. ${
                  native ? 'Nothing can be kept.' : 'Nothing can be kept, and what was kept before is not shown.'
                }`
              : `This ${HERE} ${s.trouble.full ? 'has no room for' : 'did not take'} the last change. ${
                  s.trouble.drop ? 'A case that you deleted is still on this device.' : ONLY_HERE
                }`}
          </p>
          <button
            type="button"
            class="link"
            onClick={run(async () => {
              if (await saveAgain()) toast('Saved on this device');
            })}
          >
            {busy ? 'Trying…' : 'Try again'}
          </button>
        </div>
      )}
      {s.damaged && (
        <p class="notice">
          A saved list on this device could not be read. It was set aside and nothing was thrown away. “Erase saved
          data” in the Guide takes it out.
        </p>
      )}
    </>
  );
}

/* Erasing, step by step: asked, at work, and then what a second look at the store found. Nothing is called done before that. */
export function Erase() {
  const [step, setStep] = useState(''),
    [r, setR] = useState(null),
    box = useRef(null),
    was = useRef(''),
    clean = r && !r.left.length && !r.temporary && !r.here && !r.reports && r.told;
  const go = async again => {
    setStep('busy');
    const x = await eraseAll(again);
    setR(x);
    setStep('done');
  };
  /* The button that was pressed goes with its step, so the keyboard and a screen reader move on to the next one. It is brought up, because it stands at the end of a long sheet. */
  useLayoutEffect(() => {
    if (step !== was.current) {
      box.current?.focus({ preventScroll: true });
      bring(box.current, 'start', 'instant');
    }
    was.current = step;
  }, [step]);
  if (step === 'busy')
    return (
      <div class="group pad" role="status" tabIndex={-1} ref={box}>
        <p>Erasing the data on this device…</p>
      </div>
    );
  if (step === 'done' && clean)
    return (
      <div class="group pad" role="status" tabIndex={-1} ref={box} data-erased="yes">
        <p>
          <b>Your cases are erased.</b> The app read its storage again and found none of them. How the app looks is
          still kept.
        </p>
        {r.windows > 0 && (
          <p class="foot warn">
            {r.windows === 1 ? 'Another window still holds' : `${r.windows} other windows still hold`} a case that was
            never kept. Press Clear there, or close {r.windows === 1 ? 'it' : 'them'}.
          </p>
        )}
        <p class="foot">
          Downloads, copies you shared, device backups and print-outs are outside the app. Delete those yourself.
        </p>
        <button type="button" class="btn quiet full" onClick={() => window.__closeSheet()}>
          Done
        </button>
      </div>
    );
  if (step === 'done')
    return (
      <div class="group pad" role="alert" tabIndex={-1} ref={box} data-erased="no">
        <p>
          <LeftOver x={r} lead="Some saved data could not be removed." />{' '}
          {!r.told && 'Close other windows of the app, or they can write old cases back.'}
        </p>
        <button type="button" class="btn red full" onClick={() => go(true)}>
          Try again
        </button>
        <LastResort />
      </div>
    );
  return step === 'sure' ? (
    <div class="group pad" tabIndex={-1} ref={box}>
      <p>
        Erase every saved case, every {native ? 'open case' : 'case in this window'}, the recent charges and the reports
        of issues? This cannot be undone.
      </p>
      <div class="pair">
        <button type="button" class="btn quiet" onClick={() => setStep('')}>
          Leave them
        </button>
        <button type="button" class="btn red" onClick={() => go(false)}>
          Erase
        </button>
      </div>
    </div>
  ) : (
    <button type="button" class="btn quiet full" ref={box} onClick={() => setStep('sure')}>
      Erase saved data
    </button>
  );
}

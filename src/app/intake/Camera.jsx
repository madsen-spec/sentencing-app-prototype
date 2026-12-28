/* The camera inside the app: one page after another, with the light of the phone and a word when it is too dark. It opens only after a tap, asks for the picture alone and never for sound, keeps no film, and is let go as soon as it closes, the app goes to the background or the import ends. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Check, Flashlight, FlashlightOff, X } from 'lucide-preact';
import { tap, thud } from '../platform.js';

const WANT = {
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
  },
  /* Why there is no picture, in words that say what to do. */
  WHY = {
    NotAllowedError:
      'Colloquy may not use the camera. Allow it in the settings of this device, or choose a photo or a PDF.',
    NotFoundError: 'No camera was found. Choose a photo or a PDF.',
    NotReadableError: 'Another app is using the camera. Close it and try again, or choose a photo.',
    away: 'The camera was turned off while the app was in the background. The pages taken so far are still here.',
    other: 'The camera could not start. Choose a photo or a PDF.',
    shot: 'That photo was not taken. Try again.',
  };
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
/* The sharpest picture there is: a real photo where the browser can take one, or the frame that is on the screen. */
async function shoot(video, track) {
  if (globalThis.ImageCapture)
    try {
      const b = await within(new ImageCapture(track).takePhoto(), 4000);
      if (b?.size && /jpe?g/.test(b.type)) return b;
    } catch {
      /* the frame does */
    }
  const c = document.createElement('canvas');
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  if (!c.width || !c.height) return null;
  c.getContext('2d').drawImage(video, 0, 0);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95));
  c.width = c.height = 1;
  return b;
}
/* How bright the picture is, from 0 to 255, measured on a very small copy. */
const small = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
function brightness(video) {
  const g = small.getContext('2d', { willReadFrequently: true });
  g.drawImage(video, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  return n / 1024;
}

/* onShot(file) is called for each page. once: one page takes the place of another, so the camera closes after it. leaves.current: what Back and Escape do here, the same as Done. */
export function CameraView({ taken, once, onShot, onClose, leaves }) {
  const video = useRef(),
    /* The photo that was asked for and is not here yet. */
    held = useRef(null),
    dropped = useRef(false),
    shutter = useRef(),
    live = useRef(null),
    [state, setState] = useState('wait'),
    [torch, setTorch] = useState(null),
    [dark, setDark] = useState(false),
    [shot, setShot] = useState(''),
    [shape, setShape] = useState(3 / 4),
    [round, setRound] = useState(0);
  useEffect(() => {
    let gone = false,
      timer = 0;
    const screen = video.current,
      off = () => {
        clearInterval(timer);
        live.current?.getTracks().forEach(t => t.stop());
        live.current = null;
        if (screen) screen.srcObject = null;
      },
      away = () => {
        if (!document.hidden || gone) return;
        off();
        setTorch(null);
        setState('away');
      };
    document.addEventListener('visibilitychange', away);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
        const stream = await navigator.mediaDevices.getUserMedia(WANT);
        if (gone || document.hidden) {
          stream.getTracks().forEach(t => t.stop());
          return gone || setState('away');
        }
        live.current = stream;
        const track = stream.getVideoTracks()[0];
        track.addEventListener('ended', () => live.current === stream && (off(), setState('away')));
        screen.srcObject = stream;
        await screen.play();
        if (gone) return;
        setState('on');
        setTorch(track.getCapabilities?.().torch ? false : null);
        timer = setInterval(() => {
          if (screen.videoWidth) setDark(brightness(screen) < 55);
        }, 900);
      } catch (e) {
        off();
        if (!gone) setState(WHY[e?.name] ? e.name : 'other');
      }
    })();
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', away);
      off();
    };
  }, [round]);
  useEffect(() => {
    if (state === 'on') shutter.current?.focus({ preventScroll: true });
  }, [state]);
  const light = async () => {
    tap();
    try {
      await live.current.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: !torch }] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };
  const take = async () => {
    if (state !== 'on' || held.current) return;
    setShot('busy');
    thud();
    held.current = shoot(video.current, live.current.getVideoTracks()[0]).catch(() => null);
    const b = await held.current;
    held.current = null;
    if (dropped.current) return;
    setShot(b?.size ? '' : 'failed');
    if (b?.size) onShot(new File([b], 'page.jpg', { type: 'image/jpeg' }));
  };
  /* A page that was just photographed is not lost with the camera: Done waits for it. If it did not come, the camera stays and says so. Where a page is taken again, Close means that the old one stays. */
  const close = async () => {
    if (once) dropped.current = true;
    else if (held.current) {
      setShot('last');
      if (!(await held.current)?.size) return;
    }
    onClose();
  };
  useLayoutEffect(() => {
    leaves.current = close;
    leaves.taking = () => !!held.current;
  });
  const on = state === 'on',
    /* It changes when the phone is turned. */
    fits = e => {
      const v = e.currentTarget;
      if (v.videoWidth) setShape(v.videoWidth / v.videoHeight);
    };
  return (
    <section class="cam" aria-label="Camera">
      <div class="cam-room" hidden={!on && state !== 'wait'}>
        {/* As large as fits, in the shape of the picture, so the frame lies on what the photo will hold. */}
        <div class="cam-fit" style={{ '--shape': shape }}>
          <video
            ref={video}
            muted
            playsInline
            aria-label="What the camera sees"
            onLoadedMetadata={fits}
            onResize={fits}
          />
          {on && <i class="cam-frame" aria-hidden="true" />}
        </div>
      </div>
      <p class="cam-say" role="status">
        {state === 'wait'
          ? 'Starting the camera…'
          : shot === 'last'
          ? 'Taking the photo…'
          : !on
          ? WHY[state] + (shot === 'failed' ? ' The last photo was not taken.' : '')
          : shot === 'failed'
          ? WHY.shot
          : dark
          ? torch === false
            ? 'Too dark. Turn on the light.'
            : 'Too dark. Add light.'
          : taken
          ? `${taken === 1 ? 'One page' : taken + ' pages'} so far. Next page, or Done.`
          : 'One whole page, all four corners in view.'}
      </p>
      <div class="cam-acts">
        <button type="button" class="cam-side" onClick={close}>
          {taken && !once ? <Check size={24} aria-hidden="true" /> : <X size={24} aria-hidden="true" />}
          {taken && !once ? 'Done' : 'Close'}
        </button>
        {on || state === 'wait' ? (
          <button
            type="button"
            class="cam-shot"
            ref={shutter}
            aria-label="Take the photo"
            disabled={!on}
            aria-disabled={shot === 'busy' || shot === 'last'}
            onClick={take}
          />
        ) : (
          <button
            type="button"
            class="btn"
            onClick={() => {
              setState('wait');
              setShot('');
              setRound(round + 1);
            }}
          >
            Open the camera
          </button>
        )}
        {torch !== null && on ? (
          <button type="button" class="cam-side" aria-pressed={torch} onClick={light}>
            {torch ? <FlashlightOff size={24} aria-hidden="true" /> : <Flashlight size={24} aria-hidden="true" />}
            Light
          </button>
        ) : (
          <span class="cam-side" />
        )}
      </div>
    </section>
  );
}

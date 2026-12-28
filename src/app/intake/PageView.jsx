/* One page of the document as the reader saw it, with the place that is being checked marked on it. Two fingers or the buttons make it larger. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Minus, Plus, RotateCw } from 'lucide-preact';
import { calm } from '../platform.js';

/* A box of the page [left, top, right, bottom] after quarter turns to the right. */
export const turned = (box, turn) => {
  let [l, t, r, b] = box;
  for (let n = 0; n < turn; n += 90) [l, t, r, b] = [1 - b, l, 1 - t, r];
  return [l, t, r, b];
};
/* of: what kind of paper it is. */
export function PageView({ job, n, total, base, marks, of = 'complaint' }) {
  const [pic, setPic] = useState(null),
    [zoom, setZoom] = useState(1),
    [turn, setTurn] = useState(base),
    [size, setSize] = useState(null),
    room = useRef(),
    pinch = useRef(null);
  useEffect(() => {
    let gone = false;
    setPic(null);
    setTurn(base);
    setZoom(1);
    job.picture(n).then(
      u => gone || setPic(u),
      () => gone || setPic('failed'),
    );
    return () => {
      gone = true;
    };
  }, [n]);
  const main = marks.find(m => m.main),
    at = main && turned(main.box, turn),
    key = main ? main.box.join() : '';
  /* What is being checked comes into view, a third of the way down. */
  useLayoutEffect(() => {
    const el = room.current;
    if (!el || !at || !size) return;
    const page = el.firstElementChild;
    if (!page) return;
    const w = page.offsetWidth,
      h = page.offsetHeight,
      y = at[1] * h,
      x = at[0] * w,
      seen = y > el.scrollTop + 8 && at[3] * h < el.scrollTop + el.clientHeight - 8;
    el.scrollTo({
      top: seen ? el.scrollTop : Math.max(0, y - el.clientHeight * 0.3),
      left: x > el.scrollLeft && at[2] * w < el.scrollLeft + el.clientWidth ? el.scrollLeft : Math.max(0, x - 16),
      behavior: calm() ? 'instant' : 'smooth',
    });
  }, [key, size, turn, zoom]);
  const to = z => setZoom(Math.max(1, Math.min(4, z)));
  const apart = e =>
    Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  const side = turn % 180 !== 0;
  return (
    <div class="pv">
      <div
        class="pv-room"
        ref={room}
        tabIndex={0}
        role="group"
        aria-label={`Page ${n} of ${total}. Scroll to see all of it.`}
        onTouchStart={e => {
          pinch.current = e.touches.length === 2 ? { d: apart(e), z: zoom } : null;
        }}
        onTouchMove={e => {
          if (!pinch.current || e.touches.length !== 2) return;
          e.preventDefault();
          to((pinch.current.z * apart(e)) / pinch.current.d);
        }}
        onTouchEnd={() => (pinch.current = null)}
      >
        {pic === 'failed' ? (
          <p class="pv-none">This page cannot be shown. Check it on the paper itself.</p>
        ) : !pic ? (
          <p class="pv-none" role="status">
            Drawing page {n}…
          </p>
        ) : (
          <div
            class="pv-page"
            style={{
              width: zoom * 100 + '%',
              aspectRatio: size ? (side ? `${size[1]} / ${size[0]}` : `${size[0]} / ${size[1]}`) : undefined,
            }}
          >
            <img
              src={pic}
              alt={`Page ${n} of the ${of}`}
              onLoad={e => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
              style={
                size && turn
                  ? {
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: side ? (size[0] / size[1]) * 100 + '%' : '100%',
                      transform: `translate(-50%, -50%) rotate(${turn}deg)`,
                    }
                  : undefined
              }
            />
            {size &&
              marks.map(m => {
                const [l, t, r, b] = turned(m.box, turn);
                return (
                  <i
                    key={m.box.join() + m.kind}
                    class={'pv-mark pv-' + m.kind + (m.main ? ' pv-main' : '')}
                    style={{
                      left: l * 100 + '%',
                      top: t * 100 + '%',
                      width: (r - l) * 100 + '%',
                      height: (b - t) * 100 + '%',
                    }}
                  />
                );
              })}
          </div>
        )}
      </div>
      <div class="pv-acts">
        <button type="button" aria-label="Smaller" disabled={zoom <= 1} onClick={() => to(zoom - 0.5)}>
          <Minus size={20} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Larger" disabled={zoom >= 4} onClick={() => to(zoom + 0.5)}>
          <Plus size={20} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Turn this view" onClick={() => setTurn((turn + 90) % 360)}>
          <RotateCw size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

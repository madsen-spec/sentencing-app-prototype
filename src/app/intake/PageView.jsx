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
/* On a view that was turned, a line runs from the top to the bottom, and nothing can be scrolled clear of it. Then some of the buttons go to the left side. → the first button that stays on the right, 0 for all of them. from, to: where the line stands across the view. left, right: the edges for the buttons. */
const besideLine = (from, to, left, right, size, gap) =>
  [0, 2, 1, 3].find(k =>
    [0, 1, 2].every(i => {
      const x = i < k ? left + i * (size + gap) : right - (3 - i) * size - (2 - i) * gap;
      return x >= to || x + size <= from;
    }),
  ) || 0;
/* In a view of less than this height the buttons are lower, or no charge with its allegations would fit above them. */
const LOW = 135;
/* of: what kind of paper it is. job.drawn(n) hears that the page can be seen. A page that cannot be shown is checked on the paper, so it is said for that one too. */
export function PageView({ job, n, total, base, marks, of = 'complaint' }) {
  const [pic, setPic] = useState(null),
    [zoom, setZoom] = useState(1),
    [turn, setTurn] = useState(base),
    [size, setSize] = useState(null),
    [space, setSpace] = useState([]),
    [split, setSplit] = useState(0),
    room = useRef(),
    acts = useRef(),
    pinch = useRef(null);
  const none = n => (setPic({ n }), job.drawn?.(n));
  useEffect(() => {
    let gone = false;
    setPic(null);
    setTurn(base);
    setZoom(1);
    job.picture(n).then(
      url => gone || setPic({ n, url }),
      () => gone || none(n),
    );
    return () => {
      gone = true;
    };
  }, [n]);
  /* When the phone is turned or its keyboard opens, the line stands somewhere else. */
  useEffect(() => {
    const el = room.current,
      see = new ResizeObserver(() => setSpace([el.clientWidth, el.clientHeight]));
    see.observe(el);
    return () => see.disconnect();
  }, []);
  const main = marks.find(m => m.main),
    at = main && turned(main.box, turn),
    key = main ? main.box.join() : '';
  /* What is being checked comes into view, a third of the way down, and with its frame clear of the buttons below. */
  useLayoutEffect(() => {
    const el = room.current;
    if (!el || !at || !size) return;
    const page = el.firstElementChild;
    if (!page) return;
    const w = page.offsetWidth,
      h = page.offsetHeight,
      FRAME = 4,
      GAP = 2,
      top = page.offsetTop + at[1] * h - FRAME,
      low = page.offsetTop + at[3] * h + FRAME,
      { offsetTop, offsetLeft, offsetWidth, firstElementChild: one } = acts.current,
      free = offsetTop - GAP,
      x = at[0] * w,
      seen = top >= el.scrollTop + GAP && low <= el.scrollTop + free,
      left = x > el.scrollLeft && at[2] * w < el.scrollLeft + el.clientWidth ? el.scrollLeft : Math.max(0, x - 16),
      across = page.offsetLeft - Math.min(left, el.scrollWidth - el.clientWidth);
    el.scrollTo({
      top: seen ? el.scrollTop : Math.max(0, top - Math.max(GAP, Math.min(el.clientHeight * 0.3, free - (low - top)))),
      left,
      behavior: calm() ? 'instant' : 'smooth',
    });
    setSplit(
      low - top + GAP <= free
        ? 0
        : besideLine(
            across + x - FRAME,
            across + at[2] * w + FRAME,
            offsetLeft,
            offsetLeft + offsetWidth,
            one.offsetWidth,
            6,
          ),
    );
  }, [key, size, turn, zoom, space]);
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
        {!pic ? (
          <p class="pv-none" role="status">
            Drawing page {n}…
          </p>
        ) : !pic.url ? (
          <p class="pv-none">This page cannot be shown. Check it on the paper itself.</p>
        ) : (
          <div
            class="pv-page"
            style={{
              width: zoom * 100 + '%',
              aspectRatio: size ? (side ? `${size[1]} / ${size[0]}` : `${size[0]} / ${size[1]}`) : undefined,
            }}
          >
            <img
              src={pic.url}
              alt={`Page ${n} of the ${of}`}
              onLoad={e => {
                setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight]);
                job.drawn?.(pic.n);
              }}
              onError={() => none(pic.n)}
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
      <div class={'pv-acts' + (space[1] < LOW ? ' low' : '')} ref={acts}>
        <button
          type="button"
          aria-label="Smaller"
          class={split === 0 ? 'right' : undefined}
          disabled={zoom <= 1}
          onClick={() => to(zoom - 0.5)}
        >
          <Minus size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Larger"
          class={split === 1 ? 'right' : undefined}
          disabled={zoom >= 4}
          onClick={() => to(zoom + 0.5)}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Turn this view"
          class={split === 2 ? 'right' : undefined}
          onClick={() => setTurn((turn + 90) % 360)}
        >
          <RotateCw size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

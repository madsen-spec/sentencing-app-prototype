/* The four corners of a page on its photo, to be moved by hand. The photo stays as it is. */
import { useEffect, useRef, useState } from 'preact/hooks';

const WHOLE = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const inside = n => Math.max(0, Math.min(1, n));
/* The corners must stay in their order around the page, or the picture would fold over itself. */
const convex = q => {
  const turns = q.map((p, i) => {
    const a = q[(i + 1) % 4],
      b = q[(i + 2) % 4];
    return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]);
  });
  return turns.every(t => t > 0.002);
};
export function Edges({ item, onDone, onClose }) {
  const [url, setUrl] = useState(''),
    [q, setQ] = useState(item.corners || WHOLE),
    box = useRef(),
    head = useRef(),
    held = useRef(-1);
  useEffect(() => head.current.focus({ preventScroll: true }), []);
  useEffect(() => {
    const u = URL.createObjectURL(new Blob([item.bytes], { type: item.type === 'png' ? 'image/png' : 'image/jpeg' }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, []);
  const put = (i, p) => {
    const next = q.map((x, k) => (k === i ? p.map(inside) : x));
    if (convex(next)) setQ(next);
  };
  const drag = e => {
    if (held.current < 0) return;
    const r = box.current.getBoundingClientRect();
    put(held.current, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
  };
  const same = JSON.stringify(q) === JSON.stringify(WHOLE);
  return (
    <section class="edges">
      <h3 tabIndex={-1} ref={head}>
        Edges of the page
      </h3>
      <p class="foot out">
        Move the four corners onto the corners of the paper. The page is then cut out and laid flat.
      </p>
      <div class="edges-room">
        <div
          class="edges-box"
          ref={box}
          onPointerMove={drag}
          onPointerUp={() => (held.current = -1)}
          onPointerCancel={() => (held.current = -1)}
        >
          {url && <img src={url} alt="The photo of this page" draggable={false} />}
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            <path d={`M0 0H1V1H0Z M${q.map(p => p.join(' ')).join('L')}Z`} fill-rule="evenodd" class="out" />
            <path d={`M${q.map(p => p.join(' ')).join('L')}Z`} class="line" />
          </svg>
          {q.map((p, i) => (
            <button
              type="button"
              class="corner"
              key={i}
              aria-label={`${NAMES[i]} corner. Arrow keys move it.`}
              style={{ left: p[0] * 100 + '%', top: p[1] * 100 + '%' }}
              onPointerDown={e => {
                held.current = i;
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onKeyDown={e => {
                const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
                if (!d) return;
                e.preventDefault();
                const n = e.shiftKey ? 0.03 : 0.005;
                put(i, [p[0] + d[0] * n, p[1] + d[1] * n]);
              }}
            />
          ))}
        </div>
      </div>
      <div class="pair">
        <button type="button" class="btn quiet" onClick={() => setQ(WHOLE)} disabled={same}>
          Whole photo
        </button>
        {item.look?.corners && (
          <button type="button" class="btn quiet" onClick={() => setQ(item.look.corners)}>
            Edges found
          </button>
        )}
        <button type="button" class="btn quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="button" class="btn" onClick={() => onDone(same ? null : q)}>
          Use these edges
        </button>
      </div>
    </section>
  );
}

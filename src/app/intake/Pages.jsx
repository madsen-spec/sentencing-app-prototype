/* The first step: the pages of one complaint, photographed, chosen or as a PDF, in order. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Crop,
  FileText,
  Images,
  RotateCw,
  ScanLine,
  Sun,
  Trash2,
  RefreshCw,
} from 'lucide-preact';
import { platform, tap } from '../platform.js';
import { scanPages, canScanPages } from './scanner.js';
import { MOST, TROUBLE, troubles } from './queue.js';
import { SIZE, here } from '../../reader/files.mjs';
import { WEB } from '../../reader/web.mjs';
import { land } from './land.js';
import { CameraView } from './Camera.jsx';
import { Edges } from './Edges.jsx';

const mb = n => Math.round(n / 1e6);
/* The web version gets the reader from its address the first time. */
export const comes = f => `Getting the reader: ${mb(f.got)} of ${mb(f.all)} MB…`;
const Icon = ({ i: I }) => <I size={20} strokeWidth={1.8} aria-hidden="true" />;
function Tile({ x, i, n, job, onCut, onRetake }) {
  const name = `page ${i + 1}`,
    pdf = x.type === 'pdf',
    bad = pdf || x.state !== 'ready' ? [] : troubles(x.quality);
  const act = fn => () => {
      tap();
      fn();
    },
    /* The focus goes along with the page, so it can be moved on. At the end of the list it turns to the other way. */
    move = by => {
      job.move(x.id, by);
      const at = `.tile:nth-child(${i + 1 + by}) `;
      land(`${at}[title=${by < 0 ? 'Up' : 'Down'}]:not(:disabled)`, `${at}[title=${by < 0 ? 'Down' : 'Up'}]`);
    },
    /* What the app or the person did to the photo stands beside every remark, so a page that was cut never goes in unseen. */
    done = [x.corners && 'cut to its edges', x.even && 'shadows evened out', x.turn % 4 && 'turned']
      .filter(Boolean)
      .join(', ')
      .replace(/^./, c => c.toUpperCase());
  return (
    <li class={'tile' + (bad.length || x.state === 'bad' || x.state === 'long' ? ' warn' : '')}>
      <span class="tile-pic">
        {x.thumb ? <img src={x.thumb} alt={pdf ? 'First page of the PDF' : `Page ${i + 1}`} /> : <Icon i={FileText} />}
      </span>
      <div class="tile-text">
        <b>{pdf ? `PDF${x.thumb ? `, ${x.pages} ${x.pages === 1 ? 'page' : 'pages'}` : ''}` : `Page ${i + 1}`}</b>
        <small role="status">
          {x.state === 'bad'
            ? x.why
            : x.state === 'long'
            ? `Up to ${MOST} pages can be read at once. Choose a PDF with only the pages that list the charges.`
            : x.state !== 'ready'
            ? job.s.files
              ? 'Waiting for the reader…'
              : 'Checking this page…'
            : bad.length
            ? [...bad.map(k => TROUBLE[k]), done && done + '.'].filter(Boolean).join(' ')
            : done || 'Ready'}
        </small>
        <div class="tile-acts">
          {x.state === 'bad' && x.retry && (
            <button type="button" class="tile-word" onClick={act(() => job.retry(x.id))}>
              Try again
            </button>
          )}
          {!pdf && x.look && (
            <>
              <button type="button" aria-label={`Turn ${name}`} title="Turn" onClick={act(() => job.turn(x.id))}>
                <Icon i={RotateCw} />
              </button>
              <button type="button" aria-label={`Edges of ${name}`} title="Edges" onClick={act(() => onCut(x.id))}>
                <Icon i={Crop} />
              </button>
              <button
                type="button"
                aria-label={`Even out the light on ${name}`}
                title="Even light"
                aria-pressed={x.even}
                onClick={act(() => job.light(x.id, !x.even))}
              >
                <Icon i={Sun} />
              </button>
              <button
                type="button"
                aria-label={`Take ${name} again`}
                title="Take again"
                onClick={act(() => onRetake(x.id))}
              >
                <Icon i={RefreshCw} />
              </button>
            </>
          )}
          {n > 1 && (
            <>
              <button
                type="button"
                aria-label={`Move ${name} up`}
                title="Up"
                disabled={!i}
                onClick={act(() => move(-1))}
              >
                <Icon i={ArrowUp} />
              </button>
              <button
                type="button"
                aria-label={`Move ${name} down`}
                title="Down"
                disabled={i === n - 1}
                onClick={act(() => move(1))}
              >
                <Icon i={ArrowDown} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={`Remove ${name}`}
            title="Remove"
            onClick={act(() => {
              job.remove(x.id);
              land(`.tile:nth-child(${Math.min(i + 1, n - 1)}) [title=Remove]`, '.ci-way:not(:disabled)');
            })}
          >
            <Icon i={Trash2} />
          </button>
        </div>
      </div>
    </li>
  );
}
/* One of the three sources. Before the first page each says in a line what it is for. After that they only add pages. */
const Way = ({ icon: I, name, detail, brief, ...on }) => (
  <button type="button" class="ci-way" {...on}>
    <I size={26} strokeWidth={1.7} aria-hidden="true" />
    {brief ? (
      name
    ) : (
      <span>
        <b>{name}</b>
        <small>{detail}</small>
      </span>
    )}
  </button>
);
/* inner.current: what Back and Escape do while the camera or the edges of a photo are open. inner.taking(): a photo is on its way. */
export function Pages({ job, where, inner }) {
  const { items, busy, device, files } = job.s,
    photos = useRef(),
    file = useRef(),
    leaves = useRef(),
    [view, setView] = useState(null),
    /* Until the look into the browser has ended nothing is said about it. */
    [has, setHas] = useState(true),
    same = job.same(),
    pdf = items[0]?.type === 'pdf',
    full = items.length >= MOST;
  useEffect(() => {
    if (WEB && !files) here().then(setHas);
  }, [!!files, items.length]);
  const chosen = from => e => {
    const l = [...e.currentTarget.files];
    e.currentTarget.value = '';
    if (l.length) job.add(l, from);
  };
  const shoot = async instead => {
    if (busy) return;
    /* The phone's own page scanner. Where it cannot start, the camera in the app takes its place. */
    const most = MOST - items.length + (instead ? 1 : 0);
    if (!canScanPages || !(await job.take((step, signal) => scanPages(most, step, signal), instead)))
      setView({ camera: true, instead });
  };
  const back = () => {
    const at = view?.cut ? items.findIndex(x => x.id === view.cut) + 1 : 0;
    setView(null);
    land(at ? `.tile:nth-child(${at}) [title=Edges]` : '.tiles', '.ci-way:not(:disabled)');
  };
  useLayoutEffect(() => {
    inner.current = view?.camera ? () => leaves.current() : view ? back : null;
    inner.taking = () => !!view?.camera && leaves.taking();
    return () => (inner.current = inner.taking = null);
  });
  if (view?.camera)
    return (
      <CameraView
        leaves={leaves}
        taken={items.length}
        once={!!view.instead}
        onClose={back}
        onShot={f => {
          job.add([f], 'camera', view.instead);
          if (view.instead || items.length + 1 >= MOST) back();
        }}
      />
    );
  const cut = view?.cut && items.find(x => x.id === view.cut);
  if (cut)
    return (
      <Edges
        item={cut}
        onClose={back}
        onDone={q => {
          job.cut(cut.id, q);
          back();
        }}
      />
    );
  return (
    <>
      <div class="ci-body">
        <div class="ci-narrow">
          {/* What is needed and where it goes come before the first picture. */}
          <p class="ci-lead">
            <b>The criminal complaint of one case.</b> A hearing notice or a docket sheet can come with it: a charge
            that several papers print is listed once. A docket sheet can also be read by itself. Add every page, in
            order, up to {MOST} pages, with both margins and anything written by hand.
          </p>
          <p class="notice ci-where">{where}</p>
          {files ? (
            <div class="notice ci-comes">
              <p role="status">{comes(files)}</p>
              <progress max={files.all} value={files.got} />
            </div>
          ) : (
            !has && (
              <p class="notice ci-comes">
                {job.s.unkept
                  ? 'This browser had no room to keep all of the reader. It works now, but the next time it comes over again and needs a connection.'
                  : `The first time, the reader itself comes over, about ${mb(
                      SIZE,
                    )} MB. Use Wi-Fi and keep the app open. If this browser has room, it stays here and then works without a connection.`}
              </p>
            )
          )}
          {job.s.reading && !same && (
            <p class="notice">
              The pages are no longer the ones that were read. Reading them again starts the check over.
            </p>
          )}
          <div class={'ci-ways' + (items.length ? '' : ' start')}>
            <Way
              icon={Camera}
              name="Take photos"
              detail="With the camera, one page after the other"
              brief={items.length > 0}
              disabled={pdf || full}
              onClick={() => (tap(), shoot())}
            />
            <Way
              icon={Images}
              name="Choose photos"
              detail="Pictures of the pages on this device"
              brief={items.length > 0}
              disabled={pdf || full}
              onClick={() => photos.current.click()}
            />
            <Way
              icon={FileText}
              name="Choose a PDF"
              detail="One file with the papers of one case"
              brief={items.length > 0}
              disabled={items.length > 0}
              onClick={() => file.current.click()}
            />
          </div>
          <input
            ref={photos}
            type="file"
            hidden
            multiple
            aria-label="Photos of the complaint"
            accept="image/jpeg,image/png"
            onChange={chosen('photo')}
          />
          {/* Android's file picker shows nothing for an ending alone, so both the kind and the ending are named. */}
          <input
            ref={file}
            type="file"
            hidden
            aria-label="PDF of the complaint"
            accept={platform === 'android' ? 'application/pdf' : 'application/pdf,.pdf'}
            onChange={chosen('file')}
          />
          {items.length > 0 && (
            <ol class="tiles" aria-label="Pages in order" tabIndex={-1}>
              {items.map((x, i) => (
                <Tile
                  key={x.id}
                  {...{ x, i, job }}
                  n={items.length}
                  onCut={id => setView({ cut: id })}
                  onRetake={id => shoot(id)}
                />
              ))}
            </ol>
          )}
          <p class="foot out">
            It is read on this device. Nothing is sent. This is a test version, so use made-up documents only.
          </p>
          {!items.length &&
            (device ? (
              <p class={'notice' + (device.good ? '' : ' stop')} role="status">
                {device.good
                  ? `The reader works on this device: ${device.right} of ${
                      device.total
                    } checks in ${device.seconds.toFixed(1)} seconds, with ${device.memory} MB of memory.`
                  : `The reader does not work in full on this device: ${device.right} of ${device.total} checks passed. Add the charges by hand.`}
              </p>
            ) : (
              <button type="button" class="link" onClick={() => (tap(), job.device())}>
                Check the reader on this device
              </button>
            ))}
        </div>
      </div>
      {items.length > 0 && (
        <footer class="ci-foot">
          {same ? (
            <button type="button" class="btn full" disabled={!!busy} onClick={() => (tap(), job.on())}>
              Go on with the check
            </button>
          ) : (
            <button
              type="button"
              class="btn full"
              disabled={!!busy || items.some(x => x.state !== 'ready')}
              onClick={() => (tap(), job.read())}
            >
              <ScanLine size={19} aria-hidden="true" /> Read the charges
            </button>
          )}
        </footer>
      )}
    </>
  );
}

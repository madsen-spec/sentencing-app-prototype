import { APART_HEAD, STAYS_HEAD, compareView, nb } from '../model.js';
import { AreaIcon, Pill, Sheet, Stamp, Years } from '../ui.jsx';
import { leftAside } from '../settle.js';
import { dropOffer } from '../store.js';
import { bring } from '../platform.js';
import { notice } from '../approval.js';

/* What a client asks about an offer: what changes if I take it? Only what moves is listed; the rest is one line. */
const Side = ({ name, v }) => (
  <div>
    <i>{name}</i>
    {v.one !== undefined ? (
      <b>
        <Years t={v.one} />
      </b>
    ) : (
      <>
        <b>
          <Years t={v.concurrent} how="concurrent" />
        </b>
        <b>
          <Years t={v.consecutive} how="consecutive" />
        </b>
      </>
    )}
  </div>
);
/* The numbers stand beside each other. What qualifies them stands below, over the whole width, with the name of its side where it is not true of both. */
const Notes = ({ a, b }) => {
  const [x, y] = [a.gaps || [], b.gaps || []];
  return [
    ...x.filter(g => y.includes(g)).map(g => ['', g]),
    ...x.filter(g => !y.includes(g)).map(g => ['As charged.', g]),
    ...y.filter(g => !x.includes(g)).map(g => ['Offer.', g]),
  ].map(([side, g]) => (
    <p class="note-of">
      {side && <b>{side} </b>}
      {nb(g)}
    </p>
  ));
};
const Area = ({ name, v }) => (
  <div>
    <i>{name}</i>
    <Pill status={v.status} />
    {v.status !== 'none' && <p>{nb(v.headline)}</p>}
  </div>
);
const list = l => l.slice(0, 4).join('; ') + (l.length > 4 ? `; and ${l.length - 4} more` : '');
const Lines = ({ head, list }) =>
  list.length > 0 && (
    <section>
      <h3 class="over">{head}</h3>
      <ul class="stays">
        {list.map(t => (
          <li>
            <b>{t.title}</b>
            <p>
              {nb(t.text)}
              {t.cite && (
                <>
                  {' '}
                  <cite>{nb(t.cite)}</cite>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
export function Compare({ c, onClose }) {
  const x = compareView(c),
    lacks = leftAside(c, 'charged'),
    foot = t => t && <p class="foot">{nb(t)}</p>;
  return (
    <Sheet title="What the offer changes" sub={c.label.trim() || 'As charged, beside the offer'} onClose={onClose} wide>
      {foot(x.empty)}
      {lacks && <p class="notice stop">{nb(lacks)}</p>}
      {x.figures.length > 0 && (
        <section class="cmp">
          {x.figures.map(f => (
            <div class={'cmp-row ' + f.key}>
              <h3>{f.label}</h3>
              <div class="two-up">
                <Side name="As charged" v={f.a} />
                <Side name="Offer" v={f.b} />
              </div>
              <Notes a={f.a} b={f.b} />
            </div>
          ))}
          <Stamp />
        </section>
      )}
      <Lines head={APART_HEAD} list={x.apart} />
      {foot(x.blind)}
      {!x.moved.length && x.limits.map(foot)}
      {x.moved.length > 0 && (
        <section>
          <h3 class="over">Consequences that change</h3>
          {x.limits.map(t => (
            <p class="foot top">{nb(t)}</p>
          ))}
          {x.moved.map(m => (
            <article class="moved">
              <h4>
                <AreaIcon name={m.icon} />
                {m.label}
              </h4>
              <div class="two-up">
                <Area name={x.heads[0]} v={m.a} />
                <Area name={x.heads[1]} v={m.b} />
              </div>
              {m.gone.length > 0 && (
                <p class="gone">
                  <b>Not listed with the offer:</b> {nb(list(m.gone))}.
                </p>
              )}
              {m.still.length > 0 && (
                <p class="gone">
                  <b>Still applies with the offer:</b> {nb(m.still.join('; '))}.
                </p>
              )}
              {m.may.length > 0 && (
                <p class="gone">
                  <b>Can still apply with the offer:</b> {nb(m.may.join('; '))}.
                </p>
              )}
              {m.added.length > 0 && (
                <p class="gone">
                  <b>Listed only with the offer:</b> {nb(list(m.added))}.
                </p>
              )}
              {m.turned.length > 0 && (
                <p class="gone">
                  <b>Label changes:</b> {nb(list(m.turned))}.
                </p>
              )}
              {m.counted.length > 0 && (
                <p class="gone">
                  <b>Number changes:</b> {nb(m.counted.join('; '))}.
                </p>
              )}
            </article>
          ))}
        </section>
      )}
      <Lines head={STAYS_HEAD} list={x.stays} />
      {foot(x.close && `${notice()} ${x.close}`)}
      <button
        type="button"
        class="btn quiet full danger"
        onClick={() => {
          window.__closeSheet();
          setTimeout(() => {
            dropOffer();
            /* The list as filed has another length, so the row with the focus comes back into view. */
            setTimeout(() => bring(document.activeElement));
          }, 230);
        }}
      >
        Remove the offer
      </button>
    </Sheet>
  );
}

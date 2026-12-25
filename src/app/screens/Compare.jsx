import { STAYS_HEAD, compareView, nb } from '../model.js';
import { AreaIcon, Pill, Sheet, Years } from '../ui.jsx';
import { dropOffer } from '../store.js';
import { DRAFT } from '../data.js';

/* What a client asks about an offer: what changes if I take it? Only what moves is listed; the rest is one line. */
const Side = ({ name, v, not = [] }) => (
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
    {(v.gaps || [])
      .filter(g => !not.includes(g))
      .map(g => (
        <small>{nb(g)}</small>
      ))}
  </div>
);
const Area = ({ name, v }) => (
  <div>
    <i>{name}</i>
    <Pill status={v.status} />
    {v.status !== 'none' && <p>{nb(v.headline)}</p>}
  </div>
);
const list = l => l.slice(0, 4).join('; ') + (l.length > 4 ? `; and ${l.length - 4} more` : '');
export function Compare({ c, onClose }) {
  const x = compareView(c),
    foot = t => t && <p class="foot">{nb(t)}</p>;
  return (
    <Sheet title="What the offer changes" sub={c.label.trim() || 'As charged, beside the offer'} onClose={onClose} wide>
      {foot(x.empty)}
      {x.figures.length > 0 && (
        <section class="cmp">
          {x.figures.map(f => {
            const both = (f.a.gaps || []).filter(g => (f.b.gaps || []).includes(g));
            return (
              <div class={'cmp-row ' + f.key}>
                <h3>{f.label}</h3>
                <div class="two-up">
                  <Side name="As charged" v={f.a} not={both} />
                  <Side name="Offer" v={f.b} not={both} />
                </div>
                {both.map(g => (
                  <p class="gone">{nb(g)}</p>
                ))}
              </div>
            );
          })}
        </section>
      )}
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
      {x.stays.length > 0 && (
        <section>
          <h3 class="over">{STAYS_HEAD}</h3>
          <ul class="stays">
            {x.stays.map(t => (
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
      )}
      {foot(x.close && `${DRAFT} ${x.close}`)}
      <button
        type="button"
        class="btn quiet full danger"
        onClick={() => {
          window.__closeSheet();
          setTimeout(dropOffer, 230);
        }}
      >
        Remove the offer
      </button>
    </Sheet>
  );
}

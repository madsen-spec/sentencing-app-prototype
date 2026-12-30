import { ArrowRight } from 'lucide-preact';
import { APART_HEAD, STAYS_HEAD, cap, chargesOf, compareView, nb } from '../model.js';
import { STATUS } from '../areas.js';
import { isOut, outcomeOf, stateOf } from '../counts.js';
import { AreaIcon, Cite, Fold, Pill, Sheet, Stamp, Years } from '../ui.jsx';
import { leftAside } from '../settle.js';
import { dayLines } from '../paper.js';
import { dropOffer, useOpened } from '../store.js';
import { ORDER } from '../spoken.js';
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
/* What an area says under its two results. The rules that still apply, or can, are all named. */
const MORE = [
  ['gone', 'Not listed with the offer'],
  ['still', 'Still applies with the offer', true],
  ['may', 'Can still apply with the offer', true],
  ['added', 'Listed only with the offer'],
  ['turned', 'Label changes'],
  ['counted', 'Number changes', true],
];
/* The closed row: both labels, and whether something of the area stays. */
const briefly = m =>
  nb(
    [
      m.a.status === m.b.status
        ? `${STATUS[m.a.status]} on both sides, with other rules`
        : `${STATUS[m.a.status]} as charged, ${STATUS[m.b.status].toLowerCase()} with the offer`,
      m.still.length > 0 ? 'some rules still apply' : m.may.length > 0 && 'some rules can still apply',
    ]
      .filter(Boolean)
      .join('; '),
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
/* What happened to the charges themselves, by the numbers they were filed under. */
export function changedCharges({ a, b }, c) {
  const filed = c.charges || [],
    offer = c.offer || [],
    of = (v, id) => v.views.find(x => x.id === id),
    named = (v, id) => `${chargesOf([id])}, ${of(v, id).title[0]}`,
    ids = v => v.views.map(x => x.id),
    raw = (v, list, id) => list.find(x => x.uid === of(v, id).uid) || {},
    both = ids(a).filter(id => of(b, id)),
    list = l => (l.length > 1 ? l.slice(0, -1).join('; ') + '; and ' + l.at(-1) : l[0]),
    out = ids(a).filter(id => !of(b, id)),
    added = ids(b).filter(id => !of(a, id)),
    ended = both.filter(id => outcomeOf(raw(a, filed, id)) !== outcomeOf(raw(b, offer, id))),
    facts = both.filter(
      id =>
        !ended.includes(id) &&
        ['spec', 'facts', 'own'].some(
          k => JSON.stringify(raw(a, filed, id)[k] || null) !== JSON.stringify(raw(b, offer, id)[k] || null),
        ),
    );
  return [
    out.length && `The offer leaves out ${list(out.map(id => named(a, id)))}.`,
    added.length && `The offer adds ${list(added.map(id => named(b, id)))}.`,
    ...ended.map(id => {
      const o = raw(b, offer, id);
      return `${cap(named(b, id))}: ${stateOf(outcomeOf(o)) || 'a conviction or still open'} in the offer${
        isOut(o) ? ', so it brings no sentence there' : ''
      }.`;
    }),
    facts.length && `${cap(chargesOf(facts))} ${facts.length > 1 ? 'have' : 'has'} other answers in the offer.`,
  ].filter(Boolean);
}
const HOW = ['concurrent', 'consecutive'];
/* Each figure of the two sides, one line for each way of serving the sentences. A side with one result has it both ways. */
export function changedFigures(figures) {
  const lines = figures.flatMap(({ key, label, a, b }) => {
    const once = a.one !== undefined && b.one !== undefined,
      at = (v, k) => (v.one !== undefined ? v.one : v[k]),
      other = [...(a.gaps || []), ...(b.gaps || [])].some(
        g => !(a.gaps || []).includes(g) || !(b.gaps || []).includes(g),
      );
    return (once ? ['one'] : HOW).map((k, i) => ({
      key,
      label,
      how: once ? '' : k,
      a: at(a, k),
      b: at(b, k),
      /* What stands beside the figure on one side only. */
      other: !i && other,
    }));
  });
  return { changed: lines.filter(l => l.a !== l.b), same: lines.filter(l => l.a === l.b), lines };
}
const small = t => t.charAt(0).toLowerCase() + t.slice(1);
/* “maximum (2 years concurrent)”, with both ways of one figure in one pair of brackets */
const sayFigures = lines =>
  [...new Set(lines.map(l => l.label))].map(
    label =>
      `${small(label)} (${lines
        .filter(l => l.label === label)
        .map(l => [small(l.a), l.how].filter(Boolean).join(' '))
        .join(', ')})`,
  );
/* The first thing the page says: what moves, from what to what, and what does not. No difference is worked out, because a lower maximum is not a shorter sentence. */
function Lead({ x, c }) {
  const charges = changedCharges(x, c),
    { changed, same, lines } = changedFigures(x.figures),
    beside = [...new Set(lines.filter(l => l.other).map(l => l.label))],
    name = l => l.label + (l.how ? `, ${l.how}` : '');
  return (
    <section class="cmp-lead">
      <div class="cmp">
        <p class="who">{nb(charges.join(' ') || 'The offer has the same charges, with the same answers.')}</p>
        {changed.length > 0 && (
          <dl>
            {changed.map(l => (
              <div>
                <dt>{name(l)}</dt>
                <dd>
                  <span>
                    <span class="sr">As charged </span>
                    <Years t={l.a} />
                  </span>
                  <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
                  <b>
                    <span class="sr">, with the offer </span>
                    <Years t={l.b} />
                  </b>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {x.counts.length > 0 && <p class="same">{nb(x.counts.join(' '))}</p>}
        {same.length > 0 && (
          <p class="same">
            <b>{changed.length ? 'Does not change:' : 'No main figure changes:'}</b> {nb(sayFigures(same).join('; '))}.
          </p>
        )}
        {beside.length > 0 && (
          <p class="same">
            <b>Conditions or alternatives also differ:</b> {beside.map(small).join('; ')}.
          </p>
        )}
        <Stamp />
      </div>
    </section>
  );
}
export function Compare({ c, onClose }) {
  const view = compareView(c),
    /* In the order of the totals on the page behind this sheet. */
    x = { ...view, figures: ORDER.flatMap(k => view.figures.filter(f => f.key === k)) },
    lacks = leftAside(c, 'charged'),
    foot = t => t && <p class="foot">{nb(t)}</p>,
    [open, setOpen] = useOpened('compare', c.id),
    part = k => ({ open: !!open[k], onFlip: () => setOpen({ [k]: !open[k] }) });
  return (
    <Sheet title="What the offer changes" sub={c.label.trim() || 'As charged, beside the offer'} onClose={onClose} wide>
      {foot(x.empty)}
      {lacks && <p class="notice stop">{nb(lacks)}</p>}
      {x.figures.length > 0 &&
        x.merged.map(n => (
          <p class="notice stop">
            {n.side && <b>{n.side} </b>}
            {nb(n.text)} <Cite cite={n.cite} url={n.url} />
          </p>
        ))}
      {x.figures.length > 0 && dayLines(x.a, x.b).map(t => <p class="notice stop">{nb(t)}</p>)}
      {x.figures.length > 0 && (
        <>
          <Lead x={x} c={c} />
          <section class="folds">
            <Fold
              label="All figures side by side"
              sub="With every condition and alternative result"
              id="side-by-side"
              {...part('figures')}
            >
              <div class="cmp">
                {x.figures.map(f => (
                  <div class={'cmp-row ' + f.key}>
                    <h4>{f.label}</h4>
                    <div class="two-up">
                      <Side name="As charged" v={f.a} />
                      <Side name="Offer" v={f.b} />
                    </div>
                    <Notes a={f.a} b={f.b} />
                  </div>
                ))}
              </div>
            </Fold>
          </section>
        </>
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
          <div class="folds areas">
            {x.moved.map(m => (
              <article class="moved subject">
                <Fold
                  level="h4"
                  id={'moved-' + m.label}
                  label={m.label}
                  icon={<AreaIcon name={m.icon} />}
                  sub={briefly(m)}
                  {...part(m.label)}
                >
                  <div class="in">
                    <div class="two-up">
                      <Area name={x.heads[0]} v={m.a} />
                      <Area name={x.heads[1]} v={m.b} />
                    </div>
                    {MORE.map(
                      ([k, words, whole]) =>
                        m[k].length > 0 && (
                          <p class="gone">
                            <b>{words}:</b> {nb(whole ? m[k].join('; ') : list(m[k]))}.
                          </p>
                        ),
                    )}
                  </div>
                </Fold>
              </article>
            ))}
          </div>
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

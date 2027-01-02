import { useState } from 'preact/hooks';
import { useStore } from '../store.js';
import { cap, caseView, chargesOf, nb } from '../model.js';
import { checked } from '../data.js';
import { notice, version } from '../approval.js';
import { STANDS, currencyOf, dayOfEvent, known, noticesFor, startOf, todayOf } from '../currency.js';
import { ageLine, caseLines, dayLines, lagLine } from '../paper.js';
import { LOOKS, look, updateNotice, updateWords, useUpdate } from '../update.js';
import { dayWords } from '../../engine/calendar.mjs';
import { Cite, Fold, Sheet } from '../ui.jsx';
import { IssueButton } from '../issue/Issue.jsx';
import { ReviewHistory } from './Answers.jsx';
import { useMinute } from './DoFirst.jsx';

/* The line that stands at the top of every screen: how old this copy is, or the gravest thing wrong with that. On a narrow screen two of its parts stand only under Details (styles.css): that this copy never looks for a newer one, and the number of days where the day itself is named. On the smallest phone in double type, under the line of the test version, the day of the check goes there too (spare).
   joined: in Court view the test version has no line of its own, so this one begins with its words. */
const PARTS = /(^Sources | since the check on [^,]+, \d{4}|, \d+ days ago| No update check\.)/,
  place = (t, before = '') =>
    t.startsWith('Sources')
      ? 'spare'
      : t.startsWith(' since')
      ? 'spare since'
      : t[0] === ',' && !before.startsWith(' since')
      ? ''
      : 'roomy';
export function AgeLine({ joined, onOpen }) {
  const { current } = useStore(),
    { stop, text } = ageLine(current, useUpdate());
  useMinute(); // a change in the law can take effect while the app is open
  return (
    <aside
      class={'ages' + (joined ? ' joined' : '') + (stop ? ' stop' : '')}
      aria-label={joined ? 'Test version and age of this copy' : 'Age of this copy'}
    >
      <p>
        {joined && 'Test version. Not approved by an attorney. '}
        <span>
          {text.split(PARTS).map((t, i, all) => (i % 2 ? <span class={place(t, all[i - 2])}>{nb(t)}</span> : nb(t)))}{' '}
          <button type="button" class="link" onClick={onOpen}>
            Details
          </button>
        </span>
      </p>
      <IssueButton class="to-issue" />
    </aside>
  );
}

/* What a change in the law leaves open in the figures of a charge, said once more beside the totals. stop: the figures may not be relied on as they stand. */
export const openFigures = v =>
  v.live.flatMap(x =>
    x.changes.map(k => ({
      ...k,
      text: v.views.length > 1 ? `${cap(chargesOf([x.id]))}: ${k.text}` : k.text,
      stop: k.state !== 'soon' && k.state !== 'date',
    })),
  );
/* Ahead of the totals: the counts that the day of the offense closes, and the figures that a change in the law leaves open. */
export const Shut = ({ v }) =>
  [...v.notes.filter(n => n.closed), ...openFigures(v).filter(n => n.stop)].map(n => (
    <p class="notice stop">
      {nb(n.text)} <Cite cite={n.cite} url={n.url} /> <ReviewHistory n={n} />
    </p>
  ));

const Law = ({ c }) => (
  <li>
    <b>{nb(c.title)}</b>
    <small>
      {nb(`${startOf(c)}, by ${dayOfEvent(c.event)}${c.place ? ', only in ' + c.place : ''}`)}
      {c.until && !c.or && nb(`. The start is in doubt through ${dayWords(c.until)}`)}
    </small>
    <p>
      {nb(c.what)} {c.why && nb(c.why)}
    </p>
    <p class="cites">
      {c.authority.map(a => (
        <Cite cite={a.cite} url={a.url} />
      ))}
    </p>
  </li>
);
/* Everything the app knows about its own age and about changes in the law. It opens from the line at the top and from the Guide. */
export function Currency({ onClose }) {
  const c = useStore().current,
    update = useUpdate(),
    [open, setOpen] = useState(''),
    flip = k => setOpen(open === k ? '' : k);
  /* If the case cannot be drawn, the rest still can. */
  let v = null;
  try {
    v = caseView(c);
  } catch {
    /* the page behind says so */
  }
  const T = known(),
    today = todayOf(c),
    notices = noticesFor(c, updateNotice(update)),
    /* What reaches the case can turn on a choice that is still open, as between two days (choice.js). */
    waits = v && v.waits,
    mine = v && v.live.length && !waits ? currencyOf(c, v) : null,
    lines = mine ? [...dayLines(v), ...caseLines(c, v)] : [],
    ahead = T.changes.filter(x => x.date > today),
    since = T.changes.filter(x => x.date > checked && x.date <= today),
    past = T.changes.filter(x => x.date <= checked && x.date <= today).reverse(),
    fold = (id, label, children) => (
      <section class="subject">
        <Fold label={label} open={open === id} onFlip={() => flip(id)}>
          {children}
        </Fold>
      </section>
    );
  return (
    <Sheet title="Dates and changes in the law" sub={nb(`Sources checked ${dayWords(checked)}`)} onClose={onClose} wide>
      {notices.map(n => (
        <p class="notice stop">{nb(n.text)}</p>
      ))}
      {update.state === 'newer' && (
        <button type="button" class="btn full" onClick={() => location.reload()}>
          Load the newer copy
        </button>
      )}
      <div class="prose">
        <h3>This copy</h3>
        <p>
          {nb(
            `Colloquy ${__VERSION__}, version ${version}. ${notice()} The rules were compared with their sources on ${dayWords(
              checked,
            )}. The list of changes was last read on ${dayWords(T.read)}.`,
          )}{' '}
          {updateWords(update)}
        </p>
        <p>
          The app does not say that the law is current. A change that is not listed here can still have happened, and no
          page here is approved by an attorney because of a date.
        </p>
        {__WEB_TEST__ && top === self && (
          <p>
            <a class="link" href="../">
              About this test
            </a>
          </p>
        )}
      </div>
      {LOOKS && update.state !== 'newer' && (
        <button type="button" class="btn quiet full" onClick={look}>
          Look for a newer copy
        </button>
      )}
      <div class="prose">
        <h3>The open case</h3>
        {mine ? (
          <>
            {lines.length ? (
              lines.map(t => <p>{nb(t)}</p>)
            ) : (
              <p>Every known change that reaches this case was compared with the days entered. None is open.</p>
            )}
            {lagLine(v) && <p>{nb(lagLine(v))}</p>}
          </>
        ) : (
          <p>
            {waits ? waits('which changes in the law reach this case') : 'There is no charge in the open case yet.'}
          </p>
        )}
      </div>
      <div class="folds">
        {mine &&
          fold(
            'mine',
            'Compared with this case',
            <ul class="laws">
              {mine.touching.map(t => (
                <li>
                  <b>{nb(t.change.title)}</b>
                  <small>{nb(`${startOf(t.change)}, by ${dayOfEvent(t.change.event)}`)}</small>
                  {[...new Set(t.at.map(a => a.state))].map(s => {
                    const ids = v.views.length < 2 ? [] : t.at.filter(a => a.state === s && a.id).map(a => a.id);
                    return <p>{nb(`${ids.length ? cap(chargesOf(ids)) + ': ' : ''}${STANDS[s]}`)}</p>;
                  })}
                </li>
              ))}
            </ul>,
          )}
        {since.length > 0 &&
          fold(
            'since',
            'In force since the check',
            <ul class="laws">
              {since.map(x => (
                <Law c={x} />
              ))}
            </ul>,
          )}
        {fold(
          'ahead',
          'Changes still ahead',
          <ul class="laws">
            {ahead.map(x => (
              <Law c={x} />
            ))}
          </ul>,
        )}
        {fold(
          'past',
          'Changes since January 1, 2024',
          <ul class="laws">
            {past.map(x => (
              <Law c={x} />
            ))}
          </ul>,
        )}
        {fold(
          'cases',
          'Decisions and drafts to watch',
          <ul class="laws">
            {T.authorities.map(a => (
              <li>
                <b>{nb(a.cite)}</b>
                <small>{nb(`${cap(a.status)}, ${dayWords(a.on)}`)}</small>
                <p>{nb(a.note)}</p>
              </li>
            ))}
          </ul>,
        )}
        {fold(
          'sources',
          'How far each source had been published',
          <ul class="laws">
            {T.sources.map(s => (
              <li>
                <b>{nb(s.name)}</b>
                <small>{nb('Through ' + s.through)}</small>
                <p>{nb(s.note)}</p>
              </li>
            ))}
          </ul>,
        )}
        {fold(
          'pages',
          'Pages that print another day than the law',
          <>
            <ul class="laws">
              <li>
                <p>A later posting is not a change in the law. The dates in the acts and orders decide.</p>
              </li>
              {T.postings.map(p => (
                <li>
                  <b>{nb(p.page)}</b>
                  <p>{nb(`On ${dayWords(T.read)} it showed ${p.shows}.`)}</p>
                </li>
              ))}
            </ul>
          </>,
        )}
      </div>
    </Sheet>
  );
}

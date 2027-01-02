import { flushSync } from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useStore, useHeld, set } from '../store.js';
import { matrix } from '../data.js';
import { laterSample } from '../../engine/dui-after.mjs';
import {
  blankFactsOf,
  caseView,
  cellText,
  cellWords,
  charge,
  chargesOf,
  hoursOf,
  HOURS,
  CODE,
  NEITHER,
  isSource,
  nb,
  assumes,
  noOffenseDay,
  openWords,
  plainText,
  rangeAltName,
  rangeAltText,
  sourceOf,
  twoScores,
} from '../model.js';
import { COUNTS_BAN } from '../../engine/prior.mjs';
import { LEVELS, AGGMIT, LEVEL_CITE } from '../../data/text.js';
import { AggMit, Cite, Dots, PrsStrip, Segmented, Sheet, Stamp, Whole } from '../ui.jsx';
import { waitingFor, withoutOpen } from '../choice.js';
import { openSplits } from '../merge.js';
import { Choose } from './Settle.jsx';
import { UnlistedScores } from './Unlisted.jsx';
import { bring, tap } from '../platform.js';
import { tight, useRoom, useTall } from '../room.js';
import { nameCell, sayCell, whose } from '../spoken.js';

const SCORES = [0, 1, 2, 3, 4],
  low = t => t.charAt(0).toLowerCase() + t.slice(1);
/* How the matrix is shown, and the cell chosen last with the case it was chosen in. by: the charge whose cell was chosen last. A change of the case starts again at its first charge. */
const kept = { of: '', at: null, by: '', form: null };
/* Second-degree murder by an adult: the row still prints life without parole, and Commonwealth v. Lee ended it as an automatic sentence. */
const REVIEW = {
  row: 'Second-degree murder: not automatic. Individual review required.',
  says: 'Second-degree murder requires individual review. The printed life-without-parole entry cannot be applied automatically. Check culpability, procedural posture and current authority.',
  cite: 'Commonwealth v. Lee, 357 A.3d 356, 395–97 (Pa. 2026); Commonwealth v. Collado, 2026 PA Super 269, slip op. 13–16',
};
/* Brings the chosen cell under the headers of its row and its column. */
export function showCell() {
  const el = document.querySelector('.mx [aria-current]'),
    box = el?.closest('.mx-wrap');
  if (box && box.scrollHeight > box.clientHeight + 1) bring(box, 'start', 'instant');
  bring(el, 'start', 'instant');
}

export function Matrix() {
  useRoom();
  const s = useStore(),
    v = caseView(s.current),
    [cell, setCell] = useHeld('cell', null),
    [, again] = useState(0),
    /* A score that waits for a choice marks nothing, not even the place where the matrix opens (choice.js). */
    score0 = withoutOpen(s.current).prs,
    of = [s.current.id, s.current.updated, openSplits(s.current).length].join();
  if (kept.of !== of) Object.assign(kept, { of, at: null, by: '' });
  /* Every charge with the row it stands in. A line for which two official sources print a different score stands in two rows, each under the name of its source (engine/sources.mjs). */
  /* A charge that waits for a choice about another figure has the same place in every way (choice.js). */
  const views = v.views.map(x => (x.stands && x.stands.cell ? { ...x.stands.of, waits: x.wait } : x)),
    mine = views
      .filter(x => x.prs !== null)
      .flatMap(x => [
        { x, ogs: x.row.ogs, from: sourceOf(x), range: x.range },
        ...(twoScores(x)
          ? [{ x, ogs: x.row.codeOgs, from: ', ' + CODE, range: (x.ranges.find(isSource) || x).range }]
          : []),
      ])
      .filter(m => matrix.rows.some(r => r.ogs === m.ogs)),
    held = views.filter(x => x.wait).map(x => x.id),
    marks = {};
  mine.forEach(m => (marks[m.ogs + '|' + m.x.prs] ||= []).push(m.x.id + m.from.replace(/^, (.*)$/, ' ($1)')));
  const [ogs, prs] = kept.at || (mine[0] ? [mine[0].ogs, +mine[0].x.prs] : ['', +(score0 || 0)]),
    /* In large type on a phone five columns do not fit, so there the matrix opens with one of them, as a list. */
    form = kept.form || (tight() ? 'one' : 'all'),
    shown = form === 'one' ? [prs] : SCORES,
    none = !matrix.rows.some(r => r.ogs === ogs),
    here = mine.find(m => m.ogs === ogs && +m.x.prs === prs),
    /* The way back from another cell: to the charge in the same row, because its scores are being compared, or to the one chosen last. */
    back = !here && (mine.find(m => m.ogs === ogs) || mine.find(m => m.x.uid === kept.by) || mine[0]);
  if (here) kept.by = here.x.uid;
  const go = (r, p) => {
    kept.at = [r, p];
    flushSync(() => again(n => n + 1));
  };
  /* Another score changes the words of every row, so the chosen row is put back to where it was. */
  const score = p => {
    const top = () => document.querySelector('.mx [aria-current]')?.getBoundingClientRect().top || 0,
      was = top();
    go(ogs, p);
    const el = document.querySelector('.mx');
    (el.closest('.pane') || document.scrollingElement).scrollBy({ top: top() - was, behavior: 'instant' });
  };
  const key = ev => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key],
      b = ev.target.closest('[data-r]');
    if (!d || !b) return;
    ev.preventDefault();
    const r = +b.dataset.r + d[0],
      p = +b.dataset.c + d[1];
    if (!matrix.rows[r] || !SCORES.includes(p)) return;
    go(matrix.rows[r].ogs, p);
    document.querySelector(`.mx [data-r="${r}"][data-c="${p}"]`).focus({ preventScroll: true });
    bring(document.activeElement, 'nearest', 'instant');
  };
  const drawn = useRef(form);
  useLayoutEffect(() => {
    if (drawn.current !== form) showCell();
    drawn.current = form;
  }, [form]);
  const one = (r, i, p) => {
    const c = r.cells[p],
      m = marks[r.ogs + '|' + p],
      on = r.ogs === ogs && p === prs;
    return (
      <button
        type="button"
        data-id={'m' + r.ogs + '-' + p}
        data-r={i}
        data-c={p}
        tabIndex={on || (none && i === 0 && p === shown[0]) ? 0 : -1}
        class={'lv' + c.level + (m ? ' marked' : '')}
        aria-current={on ? 'true' : undefined}
        onClick={() => {
          tap();
          kept.at = [r.ogs, p];
          setCell({ ...c, ogs: r.ogs, prs: p, ids: m });
        }}
        aria-label={`OGS ${r.ogs}, PRS ${p}: ${nameCell(r.ogs, c.text)}, level ${c.level}${
          m ? ', charge ' + m.join(', ') : ''
        }`}
      >
        <i class="lvl" aria-hidden="true">
          {c.level}
        </i>
        {form === 'one' ? (
          <span>
            {long(c.text)}
            {r.ogs === 'H5' && <small>{nb(REVIEW.row)}</small>}
          </span>
        ) : (
          printed(c.text)
        )}
        {m && (
          <em>
            {form === 'one' && 'Charge '}
            {/* A narrow cell has room for the number alone. Its spoken name and the line above the table have the source too. */}
            {(form === 'one' ? m : m.map(t => t.replace(/ .*$/, ''))).join(', ')}
          </em>
        )}
      </button>
    );
  };
  return (
    <div class="screen matrix-screen">
      <header class="large">
        <h1 tabIndex={-1}>Matrix</h1>
        <p>
          {nb('8th Edition. Offenses on or after January 1, 2024. Minimum term in months. ')}
          <button type="button" class="link key-link" onClick={() => bring(document.querySelector('.legend'), 'end')}>
            What the letters mean
          </button>
        </p>
        <Stamp />
      </header>
      <div class="mx-form">
        <Segmented
          label="Prior record scores shown"
          value={form}
          options={[
            ['all', 'All five scores'],
            ['one', 'One score'],
          ]}
          onChange={x => {
            kept.form = x;
            again(n => n + 1);
          }}
        />
        {mine.length > 0 && (
          <div class="chips" role="group" aria-label="Go to a charge">
            {mine.map(({ x, ogs: at, from }) => (
              <button
                type="button"
                class="chip"
                aria-pressed={ogs === at && String(prs) === x.prs}
                aria-label={`Charge ${x.id}, ${x.title[0]}, gravity score ${at}${from}, prior record score ${x.prs}`}
                onClick={() => {
                  tap();
                  go(at, +x.prs);
                  showCell();
                }}
              >
                Charge {x.id}
                {from}
              </button>
            ))}
          </div>
        )}
        {mine.some(m => m.from) && <p class="foot">{NEITHER}</p>}
        {held.length > 0 && (
          <p class="foot">
            {nb(v.waits(`where ${chargesOf(held)} stand${held.length > 1 ? '' : 's'}`))} <Choose />
          </p>
        )}
      </div>
      {!none && (
        <Chosen
          list={[
            whose(marks[ogs + '|' + prs], s.current),
            nb('OGS ' + ogs),
            nb('PRS ' + prs),
            nb(brief(matrix.rows.find(r => r.ogs === ogs).cells[prs].text) + (ogs === 'H5' ? ' as printed' : '')),
            ogs === 'H5'
              ? 'not automatic, individual review required'
              : /RC/.test(matrix.rows.find(r => r.ogs === ogs).cells[prs].text) && 'check RC eligibility',
            /* A cell knows nothing of the charge that stands in it: what is still open about it, and where its own limit ends. */
            ...mine
              .filter(m => m.ogs === ogs && +m.x.prs === prs)
              .flatMap(({ x, range }, i, all) => {
                if (x.waits) return [nb(`charge ${x.id}: ${x.waits}`)];
                const open = [
                  !x.uncounted.length && openWords(x).toLowerCase(),
                  x.passed
                    ? `the day of the offense is after ${x.passed.what.join(' and ')}`
                    : noOffenseDay(x) && 'offense date not entered',
                  /* It holds for every range of the charge in this line. */
                  assumes(x),
                  laterSample(x.row) && 'later sample, check § 3802(g)',
                  x.outcome === 'unknown' && 'outcome not known',
                ].filter(Boolean);
                return [
                  /* The cell is the one at the score as entered. A firearm charge can have another range because of the convictions in that score (engine/prior.mjs). */
                  x.lead && nb(`charge ${x.id} ${low(rangeAltName(x.lead, x))}: ${rangeAltText(x.lead, x)}`),
                  ...x.ranges
                    .filter(b => b.id === COUNTS_BAN)
                    .map(b => nb(`charge ${x.id} ${low(rangeAltName(b, x))}: ${rangeAltText(b, x)}`)),
                  x.uncounted.length > 0 &&
                    nb(`not counted on charge ${x.id}: ${x.uncounted.join(', ').toLowerCase()}`),
                  /* The line begins with the charge, so it is named again only beside another one. */
                  open.length > 0 && nb((all.length > 1 ? `charge ${x.id}: ` : '') + open.join(', ')),
                  range && range.held && nb(`charge ${x.id} stops at its own limit: ${range.words}`),
                  x.range && x.range.rest && !x.range.held && nb(`charge ${x.id} has this range only ${x.range.rest}`),
                ];
              }),
          ]}
        >
          {!here && !waitingFor(s.current, 'prs') && (back || score0 !== null) && (
            <p class="mx-back">
              {nb(score0 === null ? 'The case has no score yet' : `The case uses PRS ${score0}`)}
              {back && back.x.prs !== score0 && nb(`, and charge ${back.x.id} has PRS ${back.x.prs}`)}.{' '}
              {back && (
                <button
                  type="button"
                  class="link"
                  onClick={() => {
                    tap();
                    go(back.ogs, +back.x.prs);
                    showCell();
                    document.querySelector('.mx [aria-current]').focus({ preventScroll: true });
                  }}
                >
                  Back to charge {back.x.id}
                </button>
              )}
            </p>
          )}
        </Chosen>
      )}
      {form === 'one' ? (
        <>
          <div class="mx-score">
            <span aria-hidden="true">OGS</span>
            <span aria-hidden="true">PRS</span>
            <PrsStrip value={String(prs)} onChange={p => score(+p)} />
          </div>
          <ul class="mx" onKeyDown={key}>
            {matrix.rows.map((r, i) => (
              <li>
                <b class={r.ogs === ogs ? 'on' : ''} aria-hidden="true">
                  <span>{r.ogs}</span>
                </b>
                {one(r, i, prs)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Pan>
          <table class="mx" onKeyDown={key}>
            <thead>
              <tr>
                <th scope="col">OGS</th>
                {shown.map(p => (
                  <th scope="col" class={!none && p === prs ? 'on' : ''} data-p={p}>
                    <small>PRS</small>
                    <span>{p}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((r, i) => (
                <>
                  <tr>
                    <th scope="row" class={r.ogs === ogs ? 'on' : ''}>
                      <span>{r.ogs}</span>
                    </th>
                    {shown.map(p => (
                      <td>{one(r, i, p)}</td>
                    ))}
                  </tr>
                  {r.ogs === 'H5' && (
                    <tr class="mx-note">
                      <td colSpan={1 + shown.length}>
                        <small>{nb(REVIEW.row)}</small>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </Pan>
      )}
      <ul class="legend">
        {Object.entries(matrix.levelLabels)
          .reverse()
          .map(([l, w]) => (
            <li>
              <i class={'lv' + l}>{l}</i>
              <span>
                {nb(w[0])}
                <small>
                  {nb(
                    w[1]
                      .replace('Agg/Mit: +/-', 'Aggravated or mitigated: ±')
                      .replace('Agg:', 'Aggravated:')
                      .replace('Mit:', 'Mitigated:')
                      .replace(/ - 12/, ' −12'),
                  )}
                </small>
              </span>
            </li>
          ))}
      </ul>
      <p class="foot out">
        OGS: offense gravity score. PRS: prior record score. RS: restorative sanctions. P: months of probation. RC:
        months of restrictive conditions. &lt;: less than the figure that follows. SL: statutory limit, the longest
        minimum sentence the law allows, which is half the maximum. LWOP: life without parole. #2 in a cell: charge 2 of
        the case stands there. <cite>{nb('204 Pa. Code §§ 303a.5(c)(2)(iii), 303a.14')}</cite>
      </p>
      <UnlistedScores />
      {/* The charges in it are the ones that the matrix marks now. */}
      {cell && <Cell c={{ ...cell, ids: marks[cell.ogs + '|' + cell.prs] }} onClose={() => setCell(null)} />}
    </div>
  );
}
/* The chosen cell in words, above the table for as long as it is read: whose it is, its two scores, what the rule prints there, and what that does not settle [C08]. A cell is a place in a table and no finding that someone is eligible. */
const Chosen = ({ list, children }) => (
  <div class="mx-at" ref={useTall('--at')}>
    <Dots as="p" list={list} />
    {children}
  </div>
);
/* “4 to 7 months”: the printed range alone, in whole words. */
const brief = text => sayCell(text).replace(/, (?:or probation with|such as) .*$/, '');
/* Where the five columns are wider than the screen, the table moves under its two headers, and a button names the scores that are out of view and brings them in. */
function Pan({ children }) {
  const box = useRef(),
    [out, setOut] = useState('');
  useLayoutEffect(() => {
    const el = box.current,
      look = () => {
        const { right } = el.getBoundingClientRect(),
          from = el.querySelector('th')?.getBoundingClientRect().right,
          cut = side => [...el.querySelectorAll('[data-p]')].filter(side).map(h => h.dataset.p),
          after = cut(h => h.getBoundingClientRect().right > right + 2),
          before = cut(h => h.getBoundingClientRect().left < from - 2);
        setOut((after.length ? after : before).join(''));
      },
      o = new ResizeObserver(look);
    look();
    o.observe(el);
    o.observe(el.firstElementChild);
    el.addEventListener('scroll', look, { passive: true });
    return () => {
      o.disconnect();
      el.removeEventListener('scroll', look);
    };
  }, []);
  return (
    <>
      {out && (
        <button
          type="button"
          class="btn quiet mx-more"
          onClick={() =>
            box.current.scrollTo({ left: out.endsWith('4') ? box.current.scrollWidth : 0, behavior: 'instant' })
          }
        >
          Show PRS {out[0]}
          {out.length > 1 && (out.length > 2 ? ' to ' : ' and ') + out.at(-1)}
        </button>
      )}
      <div class="mx-wrap" ref={box}>
        {children}
      </div>
    </>
  );
}
/* On a phone “(RC)” takes the second line of every cell that has it. */
function printed(text) {
  const t = cellText(text),
    at = t.indexOf(' (RC)');
  return at < 0 ? (
    t
  ) : (
    <>
      {t.slice(0, at)} <span class="rc">(RC)</span>
    </>
  );
}
/* The same cell where there is room for its words: “4 to 7 months (RC)”. In large type a range may take two lines, but a figure never leaves its unit. */
const long = text =>
  nb(
    cellWords(text)
      .replace(/; RC: probation with restrictive conditions is an alternative$/, ' (RC)')
      .replace(/ \((?!RC|RS|P\b|SL)[^()]*\)/g, '')
      .replace(/, such as .*$/, '')
      .replace(' / ', ' with ')
      .replace(/(\d)-(?=\d)/g, '$1 to '),
  ).replace(/(\d)[ \u00a0]to\u00a0/g, '$1 to ');
/* One cell: its range, what aggravated and mitigated mean for it, and the rule for its level. */
function Cell({ c, onClose }) {
  const words = cellWords(c.text),
    lee = c.ogs === 'H5',
    /* Nothing is added to an entry that is no number of months, or taken from it. */
    fixed = /LWOP/.test(c.text),
    v = charge({ uid: 'cell', spec: { ogs: c.ogs }, facts: blankFactsOf(), own: String(c.prs) }, null);
  return (
    <Sheet
      title={cellText(c.text) + (lee ? ', as printed' : '')}
      sub={
        <Dots
          as="span"
          list={[
            nb(`Gravity score ${c.ogs}, prior record score ${c.prs}`),
            c.ids && nb((c.ids.length > 1 ? 'charges ' : 'charge ') + c.ids.join(' and ')),
          ]}
        />
      }
      onClose={onClose}
    >
      {lee && (
        <p class="lee-first">
          {nb(REVIEW.says)} <cite class="cite">{nb(REVIEW.cite)}</cite>
        </p>
      )}
      {words && (
        <p class="lede">
          <Whole t={words} />
        </p>
      )}
      {hoursOf(c) && (
        <p class="foot top">
          {nb(hoursOf(c))} <Cite cite={HOURS} />
        </p>
      )}
      {/RC/.test(c.text) && (
        <p class="foot top">
          {nb(
            'Probation with restrictive conditions (RC) is open only to an eligible person. The place in the table does not show who is.',
          )}{' '}
          <Cite cite="42 Pa.C.S. § 9763(c), (d)" />
        </p>
      )}
      <Stamp />
      <AggMit v={v} />
      <dl class="def">
        <dt>Level {c.level}</dt>
        <dd>{nb(plainText(LEVELS[c.level]))}</dd>
        {fixed ? (
          <>
            <dt>Aggravated or mitigated</dt>
            <dd>Not worked out. The printed entry is not a number of months.</dd>
          </>
        ) : (
          <>
            <dt>Aggravated</dt>
            <dd>{nb(plainText(AGGMIT[c.level][0]))}</dd>
            <dt>Mitigated</dt>
            <dd>{nb(plainText(AGGMIT[c.level][1]))}</dd>
          </>
        )}
      </dl>
      <p class="cites">
        <cite class="cite">{nb(`204 Pa. Code §§ 303a.5(c)(3)${LEVEL_CITE[c.level]}, 303a.14`)}</cite>
      </p>
      {/^\d+$/.test(c.ogs) && (
        <button
          type="button"
          class="btn full"
          onClick={() => {
            onClose();
            set({ open: { spec: { ogs: c.ogs }, facts: {}, prs: String(c.prs) }, tab: 'charges' });
          }}
        >
          Open this score
        </button>
      )}
    </Sheet>
  );
}

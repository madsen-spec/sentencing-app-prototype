import { useStore, useHeld, set } from '../store.js';
import { matrix } from '../data.js';
import { blankFactsOf, caseView, cellText, charge, hoursOf, HOURS, nb, plainText, Logic } from '../model.js';
import { LEVELS, AGGMIT, LEVEL_CITE } from '../../data/text.js';
import { AggMit, Cite, Sheet } from '../ui.jsx';
import { bring, tap } from '../platform.js';

export function Matrix() {
  const s = useStore(),
    v = caseView(s.current),
    [cell, setCell] = useHeld('cell', null);
  const marks = {};
  v.views.forEach(x => {
    if (x.prs !== null) (marks[x.row.ogs + '|' + x.prs] ||= []).push(x.id);
  });
  const key = ev => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[ev.key],
      b = ev.target.closest('[data-r]');
    if (!d || !b) return;
    ev.preventDefault();
    const n = document.querySelector(`[data-r="${+b.dataset.r + d[0]}"][data-c="${+b.dataset.c + d[1]}"]`);
    if (n) n.focus();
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
      </header>
      <div class="mx-wrap">
        <table class="mx" onKeyDown={key}>
          <thead>
            <tr>
              <th scope="col">OGS</th>
              {[0, 1, 2, 3, 4].map(p => (
                <th scope="col" class={s.current.prs === String(p) ? 'on' : ''}>
                  <small>PRS</small>
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map((r, i) => (
              <tr>
                <th scope="row">{r.ogs}</th>
                {[0, 1, 2, 3, 4].map(p => {
                  const c = r.cells[p],
                    m = marks[r.ogs + '|' + p];
                  return (
                    <td>
                      <button
                        type="button"
                        data-id={'m' + r.ogs + '-' + p}
                        data-r={i}
                        data-c={p}
                        tabIndex={i === 0 && p === 0 ? 0 : -1}
                        class={'lv' + c.level + (m ? ' marked' : '')}
                        onClick={() => {
                          tap();
                          setCell({ ...c, ogs: r.ogs, prs: p, ids: m });
                        }}
                        aria-label={`OGS ${r.ogs}, PRS ${p}: ${c.text}, level ${c.level}${
                          m ? ', charge ' + m.join(', ') : ''
                        }`}
                      >
                        <i class="lvl" aria-hidden="true">
                          {c.level}
                        </i>
                        {shown(c.text)}
                        {m && <em>{m.join(', ')}</em>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
        RS: restorative sanctions. P: months of probation. RC: months of restrictive conditions. SL: statutory limit.
        LWOP: life without parole. <cite>{nb('204 Pa. Code § 303a.14')}</cite>
      </p>
      {cell && <Cell c={cell} onClose={() => setCell(null)} />}
    </div>
  );
}
/* On a phone “(RC)” takes the second line of every cell that has it. */
function shown(text) {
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
/* One cell: its range, what aggravated and mitigated mean for it, and the rule for its level. */
function Cell({ c, onClose }) {
  const d = Logic.describeCell(c.text),
    v = charge({ uid: 'cell', spec: { ogs: c.ogs }, facts: blankFactsOf(), own: String(c.prs) }, null);
  return (
    <Sheet title={cellText(c.text)} sub={`Gravity score ${c.ogs}, prior record score ${c.prs}`} onClose={onClose}>
      {d.plain && <p class="lede">{nb(d.plain)}</p>}
      {hoursOf(c) && (
        <p class="foot top">
          {nb(hoursOf(c))} <Cite cite={HOURS} />
        </p>
      )}
      <AggMit v={v} />
      <dl class="def">
        <dt>Level {c.level}</dt>
        <dd>{nb(plainText(LEVELS[c.level]))}</dd>
        <dt>Aggravated</dt>
        <dd>{nb(plainText(AGGMIT[c.level][0]))}</dd>
        <dt>Mitigated</dt>
        <dd>{nb(plainText(AGGMIT[c.level][1]))}</dd>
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

/* The scores for offenses that the Commission does not list, 204 Pa. Code § 303a.11: on the matrix, and as the warning before one is chosen. The figures and the law behind them are in engine/omnibus.mjs and the calculator. */
import { useState } from 'preact/hooks';
import { Logic, nb } from '../model.js';
import { AMENDED, CLASSES, DEFAULT_GROUP, INFLUENCE, NO_SCORE, ONLY_UNLISTED, STEPS } from '../../engine/omnibus.mjs';
import { Cite, Fold } from '../ui.jsx';

const NAMES = {
  'F-1 + (max > 20 years)': 'F-1, maximum over 20 years',
  'F-1': 'Other F-1',
  'Felony Not Classified': 'unclassified felony',
  'Misdemeanor Not Classified': 'unclassified misdemeanor',
};
/* Two classes that share a score and a group share a row. */
const general = () =>
  Logic.OMNIBUS.reduce((rows, o) => {
    const last = rows[rows.length - 1],
      name = NAMES[o.cls] || o.cls;
    if (last && last.ogs === o.ogs && last.pog === o.pog) last.name += ' or ' + name;
    else rows.push({ name, ogs: o.ogs, pog: o.pog });
    return rows;
  }, []);
const groupOf = pog => 'Prior offense group ' + pog.replace(/^POG/, '').replace('/POG', ' or ');
const byClass = title =>
  Object.entries(CLASSES[title])
    .map(([c, n]) => `${c === 'M' ? 'ungraded misdemeanor' : c} ${n}`)
    .join(', ');
const Said = ({ n }) => (
  <p>
    {nb(n.text)} <Cite cite={n.cite} url={n.url} />
  </p>
);
/* rows: [name, score, a second line under the name] */
const Scores = ({ head, rows }) => (
  <table>
    <thead>
      <tr>
        <th scope="col">{head}</th>
        <th scope="col">OGS</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(([name, ogs, more]) => (
        <tr>
          <th scope="row">
            {nb(name)}
            {more && <small>{nb(more)}</small>}
          </th>
          <td>{ogs}</td>
        </tr>
      ))}
    </tbody>
  </table>
);
export function UnlistedScores() {
  const [open, setOpen] = useState(false);
  return (
    <div class="folds omni">
      <Fold label="Scores for unlisted offenses" level="h2" open={open} onFlip={() => setOpen(!open)}>
        <div class="prose small">
          <Said n={ONLY_UNLISTED} />
          <Scores head="Grade" rows={general().map(r => [r.name, r.ogs, groupOf(r.pog)])} />
          <Said n={DEFAULT_GROUP} />
          <Said n={AMENDED} />
          <h3>DUI and boating under the influence</h3>
          <Said n={{ text: 'Unlisted lines are scored by their mandatory minimum.', ...INFLUENCE }} />
          <Scores head="Mandatory minimum" rows={STEPS.map(s => [s.least, s.ogs, s.later])} />
          <p>
            {nb(
              `If the class has a higher score, that score controls: ${byClass(
                75,
              )}. The table for boating has no felony.`,
            )}
          </p>
        </div>
      </Fold>
    </div>
  );
}
/* Above and under the grades to choose from. Both scroll with them: at large text sizes a long heading would leave no room for the grades. */
export const WhenUnlisted = () => (
  <div class="foot top">
    <Said n={ONLY_UNLISTED} />
    <Said n={NO_SCORE} />
  </div>
);
export const UnlistedNotes = () => (
  <div class="foot omni-notes">
    <Said n={DEFAULT_GROUP} />
    <Said n={AMENDED} />
    <p>
      {nb(
        'DUI and boating under the influence have their own tables, by mandatory minimum. They are under the matrix.',
      )}{' '}
      <Cite cite={INFLUENCE.cite} url={INFLUENCE.url} />
    </p>
  </div>
);

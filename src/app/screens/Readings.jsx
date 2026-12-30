import { filedText, gradeText, nb, rangeLine } from '../model.js';
import { isHeld, readingName } from '../misfit.js';

/* A DUI count whose line and entered history do not fit (misfit.js): what each reading would bring, each one whole and under its own name. Neither is the answer until the lawyer has settled which one is wrong.
   onUse(id): works the count out for that line and keeps its facts and the line it was filed under. onFix: opens the entries. */
export function Readings({ v, onUse, onFix }) {
  if (!isHeld(v)) return null;
  const all = v.readings;
  if (all.length < 2)
    /* The button opens the earlier DUI matters. The alcohol level and the question about it stand on the charge page itself. */
    return !v.row.none.history ? null : (
      <p class="foot">
        <button type="button" class="link" onClick={onFix}>
          Correct the entries
        </button>
      </p>
    );
  return (
    <section class="readings">
      <h2>What each reading would bring</h2>
      {all.map(r => {
        const x = r.view,
          name = readingName(r, all);
        return (
          <div class="group pad after">
            <h3>{name}</h3>
            <dl class="stats">
              {[
                ['Grade', gradeText(x.row.grade) || '–'],
                ['Gravity score', x.row.ogs],
                [x.prs === null ? 'Guideline range' : `Guideline range at score ${x.prs}`, rangeLine(x)],
                ['Mandatory minimum', x.min.text],
                ['Maximum', x.maxFull],
                ['Fine', x.fine],
              ].map(([label, value]) => (
                <div>
                  <dt>{label}</dt>
                  <dd>{nb(value)}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              class="btn quiet full"
              aria-label={(r.by === 'line' ? 'Correct the entries: ' : 'Use this line: ') + name}
              onClick={r.by === 'line' ? onFix : () => onUse(x.row.entry.id)}
            >
              {r.by === 'line' ? 'Correct the entries' : 'Use this line'}
            </button>
          </div>
        );
      })}
      <p class="foot">
        Using the other line changes what is worked out here and in the reports. The page keeps saying how the charge
        was filed.
      </p>
    </section>
  );
}
/* What stays in sight after the other line was taken, with the way back. */
export const Filed = ({ v, onUse }) =>
  v.filed && (
    <p class="notice filed">
      {nb(filedText(v))}{' '}
      {onUse && (
        <button type="button" class="link" onClick={() => onUse(v.filed.id)}>
          Use the line as filed
        </button>
      )}
    </p>
  );

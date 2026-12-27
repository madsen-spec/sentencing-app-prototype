import { useState } from 'preact/hooks';
import { bySubject, boardName, cap, whose } from '../model.js';
import { notice } from '../approval.js';
import { LEADS, subjectOf } from '../areas.js';
import { Fold, Sheet, RuleText, Pill } from '../ui.jsx';

export function AreaSheet({ a, title, onClose, boards = [] }) {
  const subjects = bySubject(a.list),
    many = subjects.length > 6 || a.id === 'licensing',
    chosen = new Set((boards || []).map(subjectOf));
  const [open, setOpen] = useState(
    () =>
      new Set(many ? subjects.filter(s => chosen.has(s.subject)).map(s => s.subject) : subjects.map(s => s.subject)),
  );
  const flip = k => {
    const n = new Set(open);
    n.has(k) ? n.delete(k) : n.add(k);
    setOpen(n);
  };
  /* The state's own names nearly all begin “State Board of,” so the list goes by the word that differs. The full name is in each rule. */
  const name = s => (s.subject.startsWith('lic:') ? cap(boardName(s.subject.slice(4))) : s.label),
    rules = s => s.items.map(m => <RuleText m={m} charges={whose(m)} />);
  subjects.sort(
    (x, y) =>
      chosen.has(y.subject) - chosen.has(x.subject) ||
      (a.id === 'licensing'
        ? y.subject.startsWith('lic:') - x.subject.startsWith('lic:') || name(x).localeCompare(name(y))
        : 0),
  );
  return (
    <Sheet title={a.label} sub={title} onClose={onClose} wide>
      {LEADS[a.id] && a.list.length > 0 && <p class="foot top area-lead">{LEADS[a.id]}</p>}
      {many ? (
        <div class="folds">
          {subjects.map(s => (
            <section class="subject" key={s.subject}>
              <Fold
                label={name(s)}
                right={<Pill status={s.status} />}
                open={open.has(s.subject)}
                onFlip={() => flip(s.subject)}
              >
                {rules(s)}
              </Fold>
            </section>
          ))}
        </div>
      ) : (
        subjects.map(s => (
          <section class="subject" key={s.subject}>
            <h3>{s.label}</h3>
            {rules(s)}
          </section>
        ))
      )}
      <p class="foot">{notice()} Confirm current law before relying on it.</p>
    </Sheet>
  );
}

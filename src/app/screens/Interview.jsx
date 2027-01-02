/* The checked answers of the intake form that a case was opened from. They are read here and changed nowhere: a later change belongs to the case. */
import { Sheet } from '../ui.jsx';

export const Interview = ({ x, onClose }) => (
  <Sheet
    title="Interview answers"
    sub="As they were confirmed when the case was opened. This page is not saved or put in a report, and it is gone when this window closes or reloads. The dates, the charges, the score and each yes or no that went into the case are kept with the case and can show in a report. The dates that went in as reminders are kept too and are in no report."
    onClose={onClose}
    wide
  >
    <div class="answers">
      {x.sections.map(s => {
        const told = s.answers.filter(a => a.value || a.read),
          blank = s.answers.filter(a => !a.value && !a.read);
        return (
          <section key={s.section}>
            <h3>{s.name}</h3>
            {told.length > 0 && (
              <dl>
                {told.map(a => (
                  <div key={a.key}>
                    <dt>{a.label}</dt>
                    <dd>
                      {a.value || 'Blank'}
                      {a.read !== undefined && <small>First read as {a.read ? `“${a.read}”` : 'blank'}</small>}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {blank.length > 0 && <p class="foot">Blank: {blank.map(a => a.label.toLowerCase()).join(', ')}.</p>}
          </section>
        );
      })}
    </div>
  </Sheet>
);

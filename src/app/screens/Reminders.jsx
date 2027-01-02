/* The dates that came from the intake interview (reminders.js), each beside the question whether it is right. Nothing changes until Save. */
import { saveReminders, state as live, useDraft } from '../store.js';
import { SAID, isSure, lacks, remindersIn, whenWords } from '../reminders.js';
import { UNKNOWN, YESNO } from '../questions.js';
import { whenOfEvent } from '../duties.js';
import { isTime } from '../../engine/calendar.mjs';
import { interviewOf } from '../form/record.js';
import { nb } from '../model.js';
import { DraftSheet } from '../ui.jsx';
import { Question } from './Answers.jsx';
import { When } from './When.jsx';

/* Not known is an answer here. Until one is given, none is marked. */
const ANSWERS = [...YESNO.slice(0, 2), ['unknown', UNKNOWN[1]]],
  PAPER = 'Compare it with the order, the notice or the docket.';
const asked = r =>
  r.from === 'arrest'
    ? [
        isTime(r.at) ? 'Is this the day and the hour of the arrest?' : 'Is this the day of the arrest?',
        'Once confirmed, it goes into the case and starts the notice deadlines.',
      ]
    : r.at
    ? ['Is this date right?', PAPER]
    : ['Does the paper name a date?', PAPER];

export function Reminders({ onClose }) {
  const c = live.current,
    [list, change] = useDraft('reminders-draft', remindersIn(c)),
    answers = (interviewOf(c.id)?.sections || []).flatMap(s => s.answers),
    /* The words of the form, while this window still has them. */
    words = ['urgent', 'next'].flatMap(from => {
      const said = list.some(r => r.from === from) && answers.find(a => a.key === from)?.value;
      return said ? [[SAID[from], said]] : [];
    }),
    put = (id, fn) => change(l => fn(l.find(r => r.id === id)));
  return (
    <DraftSheet
      title="Dates from the interview"
      sub="The app sets no alarm. Only an arrest starts deadlines, once you confirm it."
      draft="reminders-draft"
      onClose={onClose}
      onSave={() => saveReminders(list)}
    >
      {words.length > 0 && (
        <>
          <div class="head">
            <h2>On the form</h2>
          </div>
          <div class="group pad law">
            {words.map(([name, said]) => (
              <p key={name}>
                {name}: “{nb(said)}”
              </p>
            ))}
          </div>
        </>
      )}
      {list.map(r => {
        const [label, why] = asked(r),
          name = r.at ? whenWords(r.at) : 'No full date';
        return (
          <section key={r.id}>
            <div class="head">
              <h2>{name}</h2>
              <button
                type="button"
                class="link"
                aria-label={`${r.off ? 'Put back' : 'Remove'} ${name}, ${SAID[r.from].toLowerCase()}`}
                onClick={() =>
                  put(r.id, x => {
                    x.off = !x.off;
                  })
                }
              >
                {r.off ? 'Put back' : 'Remove'}
              </button>
            </div>
            <p class={'stand ' + (r.off || isSure(r) ? '' : 'depends')}>
              {SAID[r.from]}.{' '}
              {r.off ? 'It leaves the list when you save.' : isSure(r) || r.right ? 'Confirmed.' : 'Not confirmed.'}
            </p>
            {!r.off && (
              <div class="group pad">
                <Question
                  q={{ kind: 'choice', label, why, options: ANSWERS }}
                  value={r.answer || null}
                  onChange={t =>
                    put(r.id, x => {
                      x.answer = t;
                      delete x.right;
                    })
                  }
                />
                {lacks(r) && (
                  <When
                    label={r.from === 'arrest' ? whenOfEvent('arrest') : 'The date on the paper'}
                    value={r.right || ''}
                    onChange={t =>
                      put(r.id, x => {
                        x.right = t;
                      })
                    }
                  />
                )}
              </div>
            )}
          </section>
        );
      })}
    </DraftSheet>
  );
}

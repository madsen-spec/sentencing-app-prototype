import { dayOf, dayWords, hourWords, isGap, isTime } from '../../engine/calendar.mjs';
import { nb } from '../model.js';
import { useNoDay } from '../ui.jsx';
import { OddDay } from './Answers.jsx';

/* A day, and an hour where it is known. The hour can stay blank; the day alone is still a date. An hour that was skipped when the clocks went forward is sent back at the field where it was entered. */
export function When({ label, why, cite, value, onChange }) {
  const day = dayOf(value),
    hour = isTime(value) ? value.slice(11, 16) : '',
    { look, said } = useNoDay(),
    clock = useNoDay('What was typed is not a full hour, so no hour is entered.');
  return (
    <div class="switch-row ask-row when" role="group" aria-label={label}>
      <span>
        <b>{label}</b>
        {(why || cite) && (
          <small>
            {why && nb(why)} {cite && <cite>{nb(cite)}</cite>}
          </small>
        )}
      </span>
      <span class="when-in">
        <input
          type="date"
          aria-label={label + ': day'}
          value={day}
          {...look}
          onChange={e => {
            const d = e.currentTarget.value;
            onChange(d ? d + (hour ? 'T' + hour : '') : '');
          }}
        />
        <input
          type="time"
          aria-label={label + ': hour'}
          value={hour}
          disabled={!day}
          {...clock.look}
          onChange={e => {
            const h = e.currentTarget.value;
            onChange(day + (h ? 'T' + h : ''));
          }}
        />
      </span>
      {said}
      {day && clock.said}
      <OddDay value={value} onClear={() => onChange('')} />
      {isGap(value) && (
        <p class="when-odd" role="status">
          {nb(
            `There was no ${hourWords(value)} on ${dayWords(
              day,
            )}. The clocks went from 2:00 to 3:00 a.m. Enter another hour, or leave it blank.`,
          )}
        </p>
      )}
    </div>
  );
}

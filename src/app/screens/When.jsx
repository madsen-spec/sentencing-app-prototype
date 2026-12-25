import { dayOf, isTime } from '../../engine/calendar.mjs';
import { nb } from '../model.js';

/* A day, and an hour where it is known. The hour can stay blank; the day alone is still a date. */
export function When({ label, why, cite, value, onChange }) {
  const day = dayOf(value),
    hour = isTime(value) ? value.slice(11, 16) : '';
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
          onChange={e => {
            const h = e.currentTarget.value;
            onChange(day + (h ? 'T' + h : ''));
          }}
        />
      </span>
    </div>
  );
}

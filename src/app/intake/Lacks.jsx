/* What keeps the charges out of the case, on the last step of an import and of the intake form. The line at the bottom says it where one charge is open, and counts them where there are more. The list above the last box names every one. Each button goes to the very control that is waited for.
   open: [{ key, name, lack, at }], at: the places that the focus can go to (land.js). kinds: { lack: [what the list says, what the line at the bottom says] }. what: a charge or a count. */
import { tap } from '../platform.js';
import { show } from './land.js';

/* Without a place to go to, only a screen reader says it. */
export const FootLine = ({ children, onGo, go }) => (
  <p class={go ? 'foot' : 'sr'} role="status" id="ci-lack">
    {children}{' '}
    {go && (
      <button type="button" class="link" onClick={() => (tap(), onGo())}>
        {go}
      </button>
    )}
  </p>
);
export const LacksLine = ({ open, kinds, what }) => (
  <FootLine onGo={() => show(...open[0].at)} go={open.length === 1 ? 'Show it' : 'Show the next'}>
    {open.length === 1 ? kinds[open[0].lack][1] : `${open.length} ${what}s to finish.`}
  </FootLine>
);
export const LacksList = ({ open, kinds, what }) =>
  open.length > 1 && (
    <div class="ci-lacks">
      <p>The next step for each {what}:</p>
      <dl>
        {Object.entries(kinds)
          .map(([k, [task]]) => [task, open.filter(o => o.lack === k)])
          .filter(([, l]) => l.length)
          .map(([task, l]) => (
            <div key={task}>
              <dt>{task}</dt>
              <dd>
                {l.map(o => (
                  <button
                    type="button"
                    class="link"
                    key={o.key}
                    aria-label={`${o.name}: ${task[0].toLowerCase()}${task.slice(1)}`}
                    onClick={() => (tap(), show(...o.at))}
                  >
                    {o.name}
                  </button>
                ))}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
/* The last thing before the button: the boxes that a person ticks for all charges together. ready: what is said once none is left. */
export const BoxesLine = ({ left, at, ready }) => (
  <FootLine onGo={() => show(at)} go={['', 'Show it', 'Show them'][left]}>
    {[ready, 'One box is left to tick.', 'Two boxes are left to tick.'][left]}
  </FootLine>
);

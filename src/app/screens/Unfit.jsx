import { native } from '../platform.js';
import { IssueButton } from '../issue/Issue.jsx';
/* What opens in place of the app when its rules and its calculator come from different versions (fit.js). It shows no figure, and it opens no case. */
export const Unfit = ({ files }) => (
  <main class="screen crash">
    <div class="empty" role="alert">
      <h1>Nothing is calculated in this copy</h1>
      <p>
        Its rules and its calculator come from different versions, so a result could be wrong. Your saved cases are
        still on this device.
      </p>
      <p>
        {native
          ? 'Install the newest version of the app.'
          : 'Load the app again while there is a connection. If this page comes back, use another copy.'}
      </p>
      {!native && (
        <button type="button" class="btn" onClick={again}>
          Load the app again
        </button>
      )}
      <p class="foot">
        {files.length === 1 ? 'The file that does not fit: ' : 'The files that do not fit: '}
        {files.join(', ')}.
      </p>
      <IssueButton words where="Nothing is calculated in this copy" more={files.map(f => 'Does not fit: ' + f)} />
    </div>
  </main>
);
/* The kept files are the ones that do not fit, so they go first. Without a connection they stay, or nothing would open at all. The saved cases are kept elsewhere. */
async function again() {
  try {
    if (navigator.onLine !== false)
      for (const k of await caches.keys()) if (k.startsWith('colloquy2-')) await caches.delete(k);
  } catch {
    /* a page opened from a folder keeps no files */
  }
  location.reload();
}

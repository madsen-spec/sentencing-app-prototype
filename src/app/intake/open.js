/* The way into Scan or Import Charges and into the intake form. Only a build that holds the reader has this file (tools/reader-plugin.mjs). The window and the reader load when they are first asked for. */
import { device, native } from '../platform.js';
import { clearPicks } from './scanner.js';

export const openIntake = async () => (await import('./Intake.jsx')).openIntake();
export const openForm = async () => (await import('../form/Form.jsx')).openForm();
/* While a reader holds pages, the phone keeps one note that says which reader and nothing about them. It goes when the reader closes. So a phone that ended the app in the middle of one can say it at the next start, and takes out the copies of what was chosen. */
const KEY = 'scan',
  quiet = p => p.catch(() => {});
export const COMPLAINT = '1',
  FORM = 'form';
export const markScan = what => native && quiet(what ? device.set(KEY, what) : device.del(KEY));
/* How a reader's window ends. hidden: the phone put the app away. Then the note stays, so the next start can say what happened. */
export const ended = hidden => {
  if (!hidden) markScan('');
  clearPicks();
};
/* → what was cut off, or nothing. */
export async function scanWasCut() {
  const what = native && (await device.get(KEY).catch(() => null));
  /* Without the note nothing was open, and the phone is asked for nothing else. */
  if (!what) return '';
  quiet(device.del(KEY));
  clearPicks();
  return what === FORM ? 'form' : 'complaint';
}
/* The licenses of the parts that others wrote, as one text. */
export const readParts = async () => (await import('virtual:parts')).default;

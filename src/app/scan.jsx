/* The ways into Scan or Import Charges and into the intake form. They stand on the first screen, on an empty case and at the end of a case. A build without the readers (tools/reader-plugin.mjs) shows none of these. */
import { useEffect, useState } from 'preact/hooks';
import { openForm, openIntake, readParts, scanWasCut } from 'virtual:intake';
import { ClipboardList, ScanText } from 'lucide-preact';
import { Row, Sheet } from './ui.jsx';
import { toast } from './store.js';
import { log, tap } from './platform.js';

export const canScan = !!openIntake;
let opening = false;
const enter = (open, words) => async () => {
  if (opening) return;
  opening = true;
  tap();
  try {
    await open();
  } catch (e) {
    log('a reader did not open', e);
    toast(words + ' could not be opened. You can still find each charge by hand.');
  } finally {
    opening = false;
  }
};
export const scan = enter(openIntake, 'The scan'),
  interview = enter(openForm, 'The intake form');
/* At the start of the app. */
export const afterCut = async () => {
  const what = await scanWasCut?.();
  if (what)
    toast(
      what === 'form'
        ? 'The phone closed the app during an intake form. No case was opened. Start the form again.'
        : 'The phone closed the app during a scan. Nothing was added. Take the pages again.',
    );
};
/* The name of the feature is the same everywhere. */
const NAME = 'Scan or Import Charges';
export const ScanRow = ({ detail = 'Photos or a PDF of a criminal complaint, read on this device' }) =>
  canScan && (
    <div class="group scan-row">
      <Row icon={<ScanText size={22} strokeWidth={1.75} />} label={NAME} detail={detail} id="scan" onClick={scan} />
    </div>
  );
/* The intake form: one more way to start, below the others. */
export const FormRow = ({ detail = 'One page to print or fill in, then read on this device' }) =>
  canScan && (
    <Row
      icon={<ClipboardList size={20} strokeWidth={1.75} />}
      label="Start from an intake form"
      detail={detail}
      id="form"
      onClick={interview}
    />
  );
export const ScanButton = () =>
  canScan && (
    <button type="button" class="btn quiet" data-id="scan" onClick={scan}>
      <ScanText size={18} aria-hidden="true" /> {NAME}
    </button>
  );
/* What others wrote in this app, with the license of each part (reader/NOTICES.txt and tools/notices.mjs). */
export function Parts({ onClose }) {
  const [text, setText] = useState('');
  useEffect(() => {
    readParts().then(setText, () => setText('The list could not be opened.'));
  }, []);
  return (
    <Sheet title="Software by others" onClose={onClose} wide>
      <pre class="parts">{text}</pre>
    </Sheet>
  );
}

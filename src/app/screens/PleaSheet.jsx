import { state as live, useDraft, savePlea } from '../store.js';
import { PLEA } from '../questions.js';
import { blankPlea, blankSide, isDay, versionOf, NO_DATE, NOT_HERE, VERSIONS } from '../hearing.js';
import { cap, lineName, nb } from '../model.js';
import { entriesOf } from '../choice.js';
import { DraftSheet } from '../ui.jsx';
import { useResult } from '../voice.jsx';
import { Question, dayText } from './Answers.jsx';

/* The hearing and the agreement of the side on the screen. Nothing changes until Save, and a saved change takes the checks off that rested on the old answers. */
export function PleaSheet({ onClose }) {
  const c = live.current,
    side = c.side === 'offer' && c.offer ? 'offer' : 'charged',
    p = { ...blankPlea(), ...c.plea },
    from = {
      hearing: (c.dates || {}).hearing || '',
      forum: p.forum,
      counsel: p.counsel,
      written: p.written,
      ...blankSide(),
      ...p[side],
    },
    [d, change] = useDraft('plea-draft', from),
    murder = (side === 'offer' ? c.offer : c.charges).some(x => isMurder(x)),
    ask = k => (
      <Question
        q={PLEA[k]}
        value={d[k]}
        onChange={t =>
          change(x => {
            x[k] = t;
          })
        }
      />
    ),
    version = versionOf(d.hearing),
    list =
      NOT_HERE[d.forum] ||
      (version
        ? `The list follows ${VERSIONS[version].name}.`
        : d.hearing && !isDay(d.hearing)
        ? 'That is not a day.'
        : NO_DATE);
  useResult('.sheet')('plea', list);
  return (
    <DraftSheet
      title="Plea hearing and agreement"
      sub={side === 'offer' ? 'For the offer. The hearing is the same for both sides.' : 'For the charges as filed.'}
      draft="plea-draft"
      onClose={onClose}
      onSave={() => {
        const { rev, ...rest } = d;
        savePlea(side, rest);
      }}
    >
      <div class="group pad">
        {ask('hearing')}
        {ask('forum')}
        <p class="foot">{nb(list)}</p>
      </div>
      <div class="group pad after">
        {ask('kind')}
        {murder && ask('murder')}
        {ask('counsel')}
        {ask('written')}
      </div>
      <div class="group pad after">
        {ask('agreement')}
        {d.agreement !== 'no' && (
          <>
            <label class="switch-row stack ask-row">
              <span>
                <b>Terms of the agreement</b>
                <small>
                  As counsel will state them in open court. Made-up terms only, and never a sealed condition.
                </small>
              </span>
              <textarea
                rows={4}
                maxLength={1200}
                value={d.terms}
                onChange={e => {
                  const t = e.currentTarget.value;
                  change(x => {
                    x.terms = t;
                  });
                }}
              />
            </label>
            {ask('sealed')}
          </>
        )}
      </div>
    </DraftSheet>
  );
}
const isMurder = x => x.spec.offense !== undefined && /^18 Pa\.C\.S\. § 2502/.test(lineName(x.spec.offense) || '');
/* The row that opens the sheet. */
export const pleaLine = c => {
  /* Two entries wait for a choice (choice.js), so neither is named as the one. */
  const l = entriesOf(c, 'plea', pleaIn).filter(([, words]) => words);
  return l.some(([, , waits]) => waits)
    ? l.map(([name, words, waits]) => (waits ? `${name}: ${words}` : cap(words))).join('. ')
    : l.map(([, words]) => words).join(', ');
};
const pleaIn = c => {
  const h = (c.dates || {}).hearing,
    p = { ...blankSide(), ...((c.plea || {})[c.side === 'offer' && c.offer ? 'offer' : 'charged'] || {}) };
  return [
    ['Hearing', isDay(h) ? 'Hearing ' + dayText(h) : 'No hearing date', 'dates/hearing'],
    [
      'Agreement',
      p.agreement === 'yes'
        ? p.terms.trim()
          ? 'terms entered'
          : 'terms not entered'
        : p.agreement === 'no'
        ? 'no agreement'
        : '',
      'plea',
    ],
  ];
};

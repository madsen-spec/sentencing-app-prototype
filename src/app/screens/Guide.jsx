import { useRef, useState } from 'preact/hooks';
import { Minus, Plus, Calculator, CalendarClock, Flag, ShieldCheck, Info, Package, SunMoon } from 'lucide-preact';
import { useStore, useHeld, useDraft, dropDraft, askScore, isTouched, settings } from '../store.js';
import { guide, checked, longDate, maker, makerSite, privacyPolicy, ruleFiles, rules } from '../data.js';
import { releaseStatus } from '../approval.js';
import { basisOf, cap, nb, prsOf, prsWithout, sameCounts, seenOf } from '../model.js';
import { waitingFor } from '../choice.js';
import { PRS_SEEN } from '../questions.js';
import { AREAS } from '../areas.js';
import { correctedLines, twoScoreLines } from '../../engine/notes.mjs';
import { GROUPS } from '../../data/text.js';
import { Sheet, Row, Cite, Fold, Segmented, Switch, saved } from '../ui.jsx';
import { Erase } from './Kept.jsx';
import { OUTSIDE } from '../output.js';
import { backup, canMail, native, tap } from '../platform.js';
import { tell } from '../voice.jsx';
import { Currency } from './Currency.jsx';
import { openIssue } from '../issue/Issue.jsx';
import { ADDRESS } from '../issue/address.js';
import { Parts, canScan } from '../scan.jsx';

export function Guide() {
  const [open, setOpen] = useHeld('guide', null),
    groups = [...new Set(guide.map(g => g.group))],
    article = guide.find(g => g.title === open),
    close = () => setOpen(null);
  return (
    <div class="screen">
      <header class="large">
        <h1 tabIndex={-1}>Guide</h1>
      </header>
      <section>
        <div class="group">
          <Row
            icon={<Calculator size={20} strokeWidth={1.75} />}
            label="Work out the prior record score"
            detail="Count prior convictions by group"
            onClick={() => setOpen('prs')}
          />
        </div>
      </section>
      {groups.map(g => (
        <section>
          <h2>{g}</h2>
          <div class="group">
            {guide
              .filter(x => x.group === g)
              .map(x => (
                <Row label={x.title} onClick={() => setOpen(x.title)} />
              ))}
          </div>
        </section>
      ))}
      <section>
        <h2>This app</h2>
        <div class="group">
          <Row icon={<SunMoon size={20} strokeWidth={1.75} />} label="Appearance" onClick={() => setOpen('look')} />
          <Row
            icon={<ShieldCheck size={20} strokeWidth={1.75} />}
            label="Privacy and saved data"
            onClick={() => setOpen('data')}
          />
          <Row
            icon={<Info size={20} strokeWidth={1.75} />}
            label="Sources and limits"
            onClick={() => setOpen('about')}
          />
          <Row
            icon={<CalendarClock size={20} strokeWidth={1.75} />}
            label="Dates and changes in the law"
            onClick={() => setOpen('law')}
          />
          <Row
            icon={<Flag size={20} strokeWidth={1.75} />}
            label="Report an issue"
            detail={canMail ? 'Send it by email, or keep it on this device' : 'Kept on this device until you share it'}
            id="issue"
            onClick={() => openIssue()}
          />
          {canScan && (
            <Row
              icon={<Package size={20} strokeWidth={1.75} />}
              label="Software by others"
              detail="The parts of this app that others wrote, with their licenses"
              onClick={() => setOpen('parts')}
            />
          )}
        </div>
      </section>
      {open === 'prs' ? (
        <PrsHelper onClose={close} />
      ) : open === 'look' ? (
        <Look onClose={close} />
      ) : open === 'data' ? (
        <Data onClose={close} />
      ) : open === 'about' ? (
        <About onClose={close} />
      ) : open === 'law' ? (
        <Currency onClose={close} />
      ) : open === 'parts' ? (
        <Parts onClose={close} />
      ) : article ? (
        <Article g={article} onClose={close} />
      ) : null}
    </div>
  );
}
const Article = ({ g, onClose }) => (
  <Sheet title={g.title} onClose={onClose} wide>
    <div class="prose">
      {g.body.map(p => (
        <p>{nb(p)}</p>
      ))}
      {g.bullets && (
        <ul>
          {g.bullets.map(b => (
            <li>{nb(b)}</li>
          ))}
        </ul>
      )}
      <p class="cites">
        {(g.authority || []).map(a => (
          <Cite cite={a.cite} url={a.url} />
        ))}
      </p>
    </div>
  </Sheet>
);
const NONE = { pog4: 0, pog3: 0, pog2: 0, pog1: 0, dui3: 0, dui2: 0, dui1: 0 };
const NOT_COUNTED = [
  [
    'Summary offenses, contempt, protection-order violations, ARD, probation without verdict and disposition in lieu of trial.',
    '(e)(7)(i)',
  ],
  ['Charges nolle prossed or dismissed.', '(e)(7)(ii)'],
  [
    'Juvenile adjudications that do not qualify. One counts only with an express finding by the juvenile court. For an offense at age 14 or 15, only group 4 counts. At age 16 or older, groups 2 to 4 count. Of the adjudications at one hearing, only the most serious counts.',
    '(b)(2)',
  ],
  [
    'Nonjudicial military punishment, such as an Article 15. A court-martial for a criminal offense counts as a federal conviction. An out-of-state, federal or foreign conviction takes the class of its current Pennsylvania equivalent. If there is none, its authorized maximum decides. If that is not known, the class is open for the attorney.',
    '(e)(6)',
  ],
  [
    'A prior that raised the grade or maximum of a later conviction is not scored on that conviction. Whether that holds for a repeat drug offense under 35 P.S. § 780-115 is an open question. So is whether such a prior also drops out of the other charges.',
    '(b)(4)(i)',
  ],
  ['Prior DUI convictions are not scored on a DUI charge. They can still count on the other charges.', '(b)(4)(ii)'],
  [
    'Lapsed offenses. An adult conviction lapses 10 years after the conviction date (group 1), after 15 crime-free years from release (groups 2 and 3) or after 25 (group 4). The periods for juvenile adjudications are in the Guide, under Prior record score and lapse.',
    '(c)',
  ],
];
const hasDui = n => n.dui1 + n.dui2 + n.dui3 > 0;
/* “Group 1, 2 convictions. Prior record score 1. On a DUI charge 0.” */
const sayCounts = (name, x, n) =>
  `${name.split(':')[0]}, ${x} ${x === 1 ? 'conviction' : 'convictions'}. Prior record score ${prsOf(n)}.` +
  (hasDui(n) ? ` On a DUI charge ${prsWithout(n)}.` : '');
/* One of the two marks on the convictions behind a score. Blank reads “Not verified”. */
export const SeenMark = ({ of, value, onChange }) => (
  <label class="basis tall">
    <span>{PRS_SEEN[of].label}</span>
    <select data-id={'seen-' + of} value={value} onChange={e => onChange(e.currentTarget.value)}>
      {PRS_SEEN[of].options.map(([k, words]) => (
        <option value={k}>{words}</option>
      ))}
    </select>
  </label>
);
/* The counts stay with the case once their score is used, so the sheet can be opened again and corrected. Until then they are only a draft. The two marks go with them: once a count is changed, nobody has looked the new ones up.
 * onUse(ask) gets { to, duiTo, counts, seen, basis }: the score, and the score of a DUI charge, which leaves the earlier DUI convictions out.
 * start: the convictions to begin with, where they are not those of the case. marks: what was looked up about those. now: which score is in use, where it is not the one of the case.
 * With nothing entered there is no result, only a way to say that there is nothing to enter. That is somebody’s word and no working out, so such a 0 stays assumed. */
export function PrsHelper({ onClose, onUse = askScore, start, marks, now }) {
  const s = useStore(),
    cur = s.current,
    waiting = waitingFor(cur, 'prs'),
    [n, change] = useDraft('counts', { ...NONE, ...(start || cur.counts) }),
    [seen, setSeen] = useDraft(
      'counts-seen',
      seenOf(start && marks ? { prsSeen: marks } : start && !sameCounts(start, cur.counts) ? null : cur),
    ),
    to = prsOf(n),
    none = !Object.values(n).some(Boolean),
    basis = !none ? 'worked' : cur.prs === to && cur.prsBasis !== 'worked' ? cur.prsBasis : '',
    words = none ? 'No earlier convictions: use 0' : 'Use this score',
    duis = hasDui(n),
    duiTo = duis ? prsWithout(n) : null,
    used = useRef(false),
    use = () => {
      used.current = true;
      saved();
    },
    [not, setNot] = useState(false),
    step = (k, d, name) => {
      const x = n[k] + d,
        g = k.slice(-1),
        most = /^dui/.test(k) ? n['pog' + g] : 9,
        next = { ...n },
        put = c => {
          c[k] = x;
          if (/^pog[123]/.test(k)) c['dui' + g] = Math.min(c['dui' + g], x);
        };
      if (x < 0 || x > most) return;
      tap();
      change(put);
      put(next);
      const marked = !!(seen.juvenile || seen.lapse);
      if (marked) setSeen(m => Object.assign(m, { juvenile: '', lapse: '' }));
      tell(sayCounts(name, x, next) + (marked ? ' What was verified has to be entered again.' : ''));
    },
    stepper = (k, name, what, most) => (
      <div class={'stepper' + (/^dui/.test(k) ? ' of' : '')}>
        <span>
          <b>{name}</b>
          {what && <small>{nb(what)}</small>}
        </span>
        <span class="st">
          <button
            type="button"
            class="round"
            aria-label={'One fewer, ' + name}
            aria-disabled={!n[k]}
            onClick={() => step(k, -1, name)}
          >
            <Minus size={18} />
          </button>
          <output aria-live="off">{n[k]}</output>
          <button
            type="button"
            class="round"
            aria-label={'One more, ' + name}
            aria-disabled={n[k] === most}
            onClick={() => step(k, 1, name)}
          >
            <Plus size={18} />
          </button>
        </span>
      </div>
    );
  return (
    <Sheet
      title="Prior record score"
      sub="Count convictions, and qualifying juvenile adjudications, decided before this offense."
      onClose={() => {
        const ask = used.current && { to, duiTo, counts: n, seen, basis, sheet: true };
        dropDraft('counts');
        dropDraft('counts-seen');
        onClose();
        if (ask) onUse(ask);
      }}
      guard={{ holds: () => isTouched('counts') || isTouched('counts-seen'), save: use, words }}
      foot={
        <>
          <button type="button" class="btn quiet" onClick={() => window.__closeSheet()}>
            Cancel
          </button>
          <button type="button" class="btn" onClick={use}>
            {words}
          </button>
        </>
      }
    >
      <p class="in-use">
        {now ||
          (waiting
            ? `The scores ${waiting.map(p => p ?? 'none').join(' and ')} wait for a choice in this case.`
            : cur.prs === null
            ? 'The case has no score yet.'
            : `The case uses ${cur.prs}, ${basisOf(cur)}.`)}
        {none && ' No earlier convictions are entered here.'}
      </p>
      <div class="group pad">
        {GROUPS.map(([k, title, what]) => [k, title.replace('POG', 'Group '), what]).map(([k, name, what]) => (
          <>
            {stepper(k, name, cap(what), 9)}
            {k !== 'pog4' &&
              n[k] > 0 &&
              stepper('dui' + k.slice(3), 'DUI convictions in group ' + k.slice(3), '', n[k])}
          </>
        ))}
      </div>
      {/* With no conviction entered there is nothing to look up. */}
      {to !== '0' && (
        <div class="group pad">
          {Object.keys(PRS_SEEN).map(k => (
            <SeenMark of={k} value={seen[k]} onChange={v => setSeen(m => Object.assign(m, { [k]: v }))} />
          ))}
        </div>
      )}
      <div class="folds not">
        <Fold label="What not to count" open={not} onFlip={() => setNot(!not)}>
          <div class="prose small">
            <ul>
              {NOT_COUNTED.map(([t, at]) => (
                <li>
                  {t} <cite>{nb('204 Pa. Code § 303a.4' + at)}</cite>
                </li>
              ))}
            </ul>
          </div>
        </Fold>
      </div>
      {!none && (
        <div class="answer">
          <span>Prior record score</span>
          <strong>{to}</strong>
        </div>
      )}
      {duis && (
        <div class="answer">
          <span>On a DUI charge, without the earlier DUI convictions</span>
          <strong>{duiTo}</strong>
        </div>
      )}
    </Sheet>
  );
}
function Look({ onClose }) {
  const s = useStore();
  return (
    <Sheet title="Appearance" onClose={onClose}>
      <div class="group pad">
        <div class="switch-row stack">
          <span>
            <b>Color</b>
          </span>
          <Segmented
            label="Color"
            value={s.settings.theme}
            options={[
              ['auto', 'Automatic'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            onChange={theme => settings({ theme })}
          />
        </div>
        <Switch
          label="Larger text"
          why="Raises the size of everything in the app."
          checked={s.settings.big}
          onChange={big => settings({ big })}
        />
      </div>
    </Sheet>
  );
}
/* What is kept where, in plain words, and the way to take it out. */
function Data({ onClose }) {
  return (
    <Sheet title="Privacy and saved data" onClose={onClose}>
      <div class="prose">
        <p>
          {native
            ? 'Lookups run on this device. The app has no account, no analytics and no server, and on its own it sends nothing you type or choose.'
            : 'Lookups run in this browser. The app has no account and no analytics, and on its own it sends nothing you type or choose.'}
        </p>
        <p>
          <b>Fictional cases only.</b> Use made-up facts: no real name, initials, docket number or other identifying
          fact.{' '}
          {native
            ? 'Anyone who can open this app may see what is kept.'
            : 'This browser can restore a session. Anyone with access to this browser profile may see what is kept.'}{' '}
          Saving a PDF makes a separate copy that erasing here cannot remove.
        </p>
        <h3>What is kept, and where</h3>
        <ul>
          <li>
            <b>New work, recent charges and the last search</b>{' '}
            {native
              ? 'stay in the app and end when the app closes. The phone can close the app while you use another one.'
              : 'stay in this window. A reload keeps them, and closing the window ends them. A browser that opens its last windows again can bring them back.'}
          </li>
          <li>
            <b>Cases you keep</b> stay on this device until you erase them, without a password or encryption of their
            own. {backup}
          </li>
          <li>
            <b>Also on this device:</b> how the app looks, and the screen you were on while a kept case was open.
          </li>
          <li>
            <b>Reports of an issue</b> stay on this device until you delete them. Each holds what you wrote and the
            facts about this copy that it shows. Nothing is sent by itself. {backup}
            {canMail && (
              <>
                {' '}
                An email with a report is sent from your own mail app to <span class="is-to">{ADDRESS}</span>. It shows
                your email address, and deleting the report here does not take the email back.
              </>
            )}
          </li>
          {canScan && (
            <li>
              <b>Photos and PDFs of a complaint</b> are read on this device. They are let go when the scan closes. The
              case keeps the charges, each place where one stood, what was first read where you corrected it, and a
              fingerprint of the file, by which the app knows the same document again. Where a page says that a charge
              ended and you answered that it is still open, the case also keeps that page number, its words for the
              outcome and the day of your answer. Where you said that charges of two cases stay together, it keeps that
              answer and its day. A photo you chose stays where it was.
            </li>
          )}
          {canScan && (
            <li>
              <b>An intake form</b> is read on this device too. The charges, the days, the score and each yes or no
              about the person go into the case. They are kept the way the case is and can show in a report. The name,
              contacts, earlier matters and notes do not. They stay in {native ? 'the app' : 'this window'} under
              “Interview answers” beside the case, and are gone when {native ? 'the app' : 'the window'} closes
              {native ? '' : ' or reloads'}. The dates you chose to carry stay in the case.
            </li>
          )}
          {canScan && __WEB_TEST__ && (
            <li>
              <b>The two readers</b> are files that come from the address of this page when you first use one: about 119
              MB for a complaint, 23 MB for the intake form. They hold nothing about a case. This browser keeps them, so
              the next time works without a connection. Clearing the data of this site in the browser takes them out,
              and with them every case that you kept here.
            </li>
          )}
        </ul>
        <h3>What is outside the app</h3>
        <p>{OUTSIDE}</p>
        {__WEB_TEST__ && (
          <p>
            This test version is a web page, so GitHub, which hosts it, records the internet address of each visitor. It
            does not receive what you type or choose. The app asks there whether a newer copy is out, and it keeps the
            day of the last answer in this browser. A browser may clear kept cases after a week without a visit. What
            you typed on the start page is apart from the app. “Start over” there erases it.
          </p>
        )}
        {privacyPolicy && (
          <p>
            <a href={privacyPolicy} target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </p>
        )}
      </div>
      <Erase />
    </Sheet>
  );
}
/* Counted from the rules, so the sentence goes away once every decision has been opened. */
const notOpened = new Set(
    rules
      .flatMap(r => r.authority)
      .filter(a => a.read === false)
      .map(a => a.cite),
  ).size,
  unopened =
    ['', ' One cited decision was not opened.', ' Two cited decisions were not opened.'][notOpened] ??
    ` ${notOpened} cited decisions were not opened.`;
function About({ onClose }) {
  return (
    <Sheet title="Sources and limits" onClose={onClose} wide>
      <div class="prose">
        <p>
          {nb(
            'Colloquy covers Pennsylvania misdemeanors and felonies scored under the 8th Edition Sentencing Guidelines, for offenses on or after January 1, 2024.',
          )}
        </p>
        <p>
          Ranges, maximums, mandatory minimums and fines come from the Pennsylvania Commission on Sentencing’s published
          lists and the statutes named with each charge. The Commission has corrected {correctedLines} lines that the
          Pennsylvania Code still prints the old way. On {twoScoreLines()} of them only the gravity score differs. The
          app shows both ranges there, labeled “printed Code” and “Commission correction,” and adopts neither. On the
          other {correctedLines - twoScoreLines()} the statute sets the grade. Each of those lines says so. The app
          leaves out two lines for the retail sale of ephedrine products, which the corrections take off the list.
        </p>
        <p>
          Consequence rules were compared with the cited sources on{' '}
          {checked ? nb(longDate(checked)) : 'the date in the release notes'}. No citator was run on the decisions.
          {unopened}
        </p>
        <p>
          {releaseStatus().state === 'current' ? (
            nb(releaseStatus().text)
          ) : (
            <>
              <b>This is a draft.</b> The consequence rules have not been approved by an attorney.
            </>
          )}{' '}
          The law changes, and a rule can be missing. “None found” means the app has no rule for that charge. It does
          not mean there is no consequence.
        </p>
        <h3>What each label means</h3>
        <ul>
          <li>
            <b>Applies:</b> a conviction on that line triggers the rule with no further fact.
          </li>
          <li>
            <b>Depends:</b> it turns on a fact the line does not state, such as the victim’s age, the sentence or the
            record.
          </li>
          <li>
            <b>Review:</b> the law is unsettled, or the charge alone cannot answer the question.
          </li>
          <li>
            <b>None found:</b> the app has no rule for this charge.
          </li>
        </ul>
        <h3>What each area covers</h3>
        <ul>
          {ruleFiles
            .filter(f => f.coverage)
            .map(f => (
              <li>
                <b>{AREAS.find(a => a.id === f.area).label}.</b> {nb(f.coverage)}
              </li>
            ))}
        </ul>
        <p>
          General information about Pennsylvania law, not legal advice. Using the app does not create an attorney-client
          relationship. Colloquy is not affiliated with or endorsed by the Pennsylvania Commission on Sentencing or any
          other government body.
        </p>
        {maker && (
          <p class="made">
            {maker}.{' '}
            <a href={makerSite} target="_blank" rel="noopener noreferrer">
              {makerSite.replace('https://', '')}
            </a>
          </p>
        )}
        {__WEB_TEST__ && <p class="made">Test version {__VERSION__}</p>}
      </div>
    </Sheet>
  );
}

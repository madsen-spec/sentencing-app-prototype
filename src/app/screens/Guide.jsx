import { useState } from 'preact/hooks';
import { Minus, Plus, Calculator, ShieldCheck, Info, SunMoon } from 'lucide-preact';
import { useStore, useHeld, edit, setPrs, settings, eraseAll } from '../store.js';
import { guide, checked, longDate, maker, makerSite, privacyPolicy, reviewed, ruleFiles, rules } from '../data.js';
import { Logic, cap, nb } from '../model.js';
import { AREAS } from '../areas.js';
import { correctedLines } from '../../engine/notes.mjs';
import { GROUPS } from '../../data/text.js';
import { Sheet, Row, Cite, Fold, Segmented, Switch } from '../ui.jsx';
import { backup, tap } from '../platform.js';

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
const NONE = { pog4: 0, pog3: 0, pog2: 0, pog1: 0 };
const NOT_COUNTED = [
  [
    'Summary offenses, contempt, protection-order violations, ARD, probation without verdict and disposition in lieu of trial.',
    '(e)(7)(i)',
  ],
  ['Charges nolle prossed or dismissed.', '(e)(7)(ii)'],
  ['A prior offense that raised the grade or maximum of a later conviction.', '(b)(4)(i)'],
  ['Prior DUI convictions, when the current sentence is for DUI.', '(b)(4)(ii)'],
  [
    'Lapsed offenses. An adult conviction lapses 10 years after the conviction date (group 1), after 15 crime-free years from release (groups 2 and 3) or after 25 (group 4). The periods for juvenile adjudications are in the Guide, under Prior record score and lapse.',
    '(c)',
  ],
];
/* The counts stay with the case, so the sheet can be opened again and corrected. */
export function PrsHelper({ onClose, onUse = setPrs }) {
  const s = useStore(),
    n = { ...NONE, ...s.current.counts },
    r = Logic.prsFromCounts(n),
    [not, setNot] = useState(false),
    step = (k, d) => {
      const to = n[k] + d;
      if (to < 0 || to > 3) return;
      tap();
      edit(c => {
        c.counts = { ...n, [k]: to };
      });
    };
  return (
    <Sheet
      title="Prior record score"
      sub="Count convictions, and qualifying juvenile adjudications, decided before this offense."
      onClose={onClose}
    >
      <div class="group pad">
        {GROUPS.map(([k, title, what]) => [k, title.replace('POG', 'Group '), what]).map(([k, name, what]) => (
          <div class="stepper">
            <span>
              <b>{name}</b>
              <small>{nb(cap(what))}</small>
            </span>
            <span class="st">
              <button
                type="button"
                class="round"
                aria-label={'One fewer, ' + name}
                aria-disabled={!n[k]}
                onClick={() => step(k, -1)}
              >
                <Minus size={18} />
              </button>
              <output aria-live="polite">{n[k] === 3 ? '3+' : n[k]}</output>
              <button
                type="button"
                class="round"
                aria-label={'One more, ' + name}
                aria-disabled={n[k] === 3}
                onClick={() => step(k, 1)}
              >
                <Plus size={18} />
              </button>
            </span>
          </div>
        ))}
      </div>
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
      <div class="answer" aria-live="polite">
        <span>Prior record score</span>
        <strong>{r.prs}</strong>
      </div>
      <button
        type="button"
        class="btn full"
        onClick={() => {
          onUse(String(r.prs));
          window.__closeSheet();
        }}
      >
        Use this score
      </button>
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
function Data({ onClose }) {
  const [sure, setSure] = useState(false);
  return (
    <Sheet title="Privacy and saved data" onClose={onClose}>
      <div class="prose">
        <p>
          Lookups run on this device. The app has no account, no analytics and no server. Nothing you type or choose is
          sent anywhere.
        </p>
        <p>
          The open case, saved cases, recent charges, your settings and the screen you were on are kept on this device
          without a password or encryption of their own. {backup} Use initials or a short label instead of a client’s
          name.
        </p>
        <p>A PDF leaves the app only when you share it.</p>
        {__WEB_TEST__ && (
          <p>
            This test version is a web page, so GitHub, which hosts it, records the internet address of each visitor. It
            does not receive what you type or choose. A browser may clear saved cases after a week without a visit.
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
      {sure ? (
        <div class="group pad">
          <p>Erase every saved case, recent charge and the open case? This cannot be undone.</p>
          <div class="pair">
            <button type="button" class="btn quiet" onClick={() => setSure(false)}>
              Keep
            </button>
            <button
              type="button"
              class="btn red"
              onClick={() => {
                eraseAll();
                window.__closeSheet();
              }}
            >
              Erase
            </button>
          </div>
        </div>
      ) : (
        <button type="button" class="btn quiet full" onClick={() => setSure(true)}>
          Erase saved data
        </button>
      )}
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
          Pennsylvania Code still prints the old way. The app follows the corrections, and each of those lines says so.
          It leaves out two lines for the retail sale of ephedrine products, which the corrections take off the list.
        </p>
        <p>
          Consequence rules were compared with the cited sources on{' '}
          {checked ? longDate(checked) : 'the date in the release notes'}. No citator was run on the decisions.
          {unopened}
        </p>
        <p>
          {reviewed ? (
            <>An attorney reviewed the consequence rules on {reviewed}.</>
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

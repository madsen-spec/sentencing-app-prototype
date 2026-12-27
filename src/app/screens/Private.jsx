import { useHeld } from '../store.js';
import { cap, chargesOf, nb, whose } from '../model.js';
import { REMINDER, REVIEW, asksOn } from '../immigration.js';
import { notice } from '../approval.js';
import { Cite, Fold, RuleText, Sheet } from '../ui.jsx';

/* The private talk before a plea or a program. The row that opens it says the same in every case, so a screen that somebody else can see gives nothing away. What it is about, and what it means on these charges, comes only here. */
export function PrivateSheet({ v, onClose }) {
  const [open, setOpen] = useHeld('private-rules', false),
    list = v.consequences.filter(m => m.area === 'immigration'),
    asks = asksOn(v),
    several = v.views.length > 1;
  return (
    <Sheet
      title="Private review before a plea or program"
      sub="The same for every client, whatever is known about them. Never in open court."
      onClose={onClose}
      wide
    >
      <h2>Say to every client</h2>
      <div class="group pad">
        <p>{nb(`“${REMINDER}”`)}</p>
      </div>
      <h2>Verify before the plea or the program</h2>
      <div class="group pad">
        <dl class="def">
          {REVIEW.map(([name, why]) => (
            <>
              <dt>{name}</dt>
              <dd>{nb(why)}</dd>
            </>
          ))}
        </dl>
        <p class="foot">
          The judge’s immigration warning in court is separate and does not replace this advice.{' '}
          <Cite
            cite="Padilla v. Kentucky, 559 U.S. 356 (2010)"
            url="https://www.law.cornell.edu/supct/html/08-651.ZO.html"
          />{' '}
          <Cite cite="8 U.S.C. § 1101(a)(48)(B)" url="https://www.law.cornell.edu/uscode/text/8/1101" />{' '}
          <Cite cite="8 U.S.C. § 1226(c)(1)(E)" url="https://www.law.cornell.edu/uscode/text/8/1226" />
        </p>
      </div>
      {asks.length > 0 && (
        <>
          <h2>Ask about these charges</h2>
          <p class="foot top">These follow from the charges. They say nothing about this person.</p>
          {['Detention', 'Removal'].map(kind => {
            const l = asks.filter(q => q.kind === kind);
            return (
              l.length > 0 && (
                <div class="group pad asks-on" role="group" aria-label={kind}>
                  <h3>{kind}</h3>
                  <dl class="def">
                    {l.map(q => (
                      <>
                        <dt>
                          {q.name}
                          {several && <small> {nb(cap(chargesOf(q.ids)))}</small>}
                        </dt>
                        <dd>
                          {nb(q.text)}{' '}
                          {q.cites.map(a => (
                            <>
                              <Cite cite={a.cite} url={a.url} />{' '}
                            </>
                          ))}
                        </dd>
                      </>
                    ))}
                  </dl>
                </div>
              )
            );
          })}
        </>
      )}
      {list.length > 0 && (
        <Fold level="h2" label="Rules on these charges" open={open} onFlip={() => setOpen(!open)}>
          {list.map(m => (
            <RuleText m={m} charges={whose(m)} level="h3" />
          ))}
        </Fold>
      )}
      <p class="foot">{notice()} Confirm current law before relying on it.</p>
    </Sheet>
  );
}

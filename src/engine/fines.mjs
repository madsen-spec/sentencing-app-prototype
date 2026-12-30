/* Fines measured by something other than the grade: what the person gained, what was paid for an arson, the assets and profits of a drug crime, and the value behind counterfeit goods and laundered money.
 *
 * 18 Pa.C.S. § 1101 has an ordinary limit for each grade in paragraphs (1) to (7). Paragraph (8) allows “any higher amount equal to double the pecuniary gain derived from the offense by the offender.”
 * So the limit is the greater of the two, and a gain matters only above half the ordinary limit: $7,500 for a third-degree felony, where one cent more is $15,000.02.
 * A gain is a fact of its own. It is never read from the value of the property (§ 3903), the victim's loss or restitution (§ 1106(a)). Until it is known, the ordinary limit stands with the condition beside it.
 *
 * gainStatus: '' | 'proven' (found or admitted) | 'claimed' (claimed or disputed) | 'none'   gain, gainOther: an amount as it was typed, or ''
 * arsonPay: '' | 'yes' | 'no'   was anything paid or owed for the arson?   arsonPaid: that amount, or ''
 *
 * Read on December 25, 2026: 18 Pa.C.S. §§ 1101, 1106, 3308, 4119(e), 5111(b); 35 P.S. § 780-113(f), (n), (o), (p); 42 Pa.C.S. § 9726.
 */
import { GRADES, figure } from './grading.mjs';

/* ---- the words of a fine ---- */
/* 35 P.S. § 780-113(f)(1), (f)(1.1), (n), (o), (p): “or such larger amount as is sufficient to exhaust the assets utilized in and the profits obtained from the illegal activity.” short.js keeps the profits and drops the assets, so the whole measure is put back here. */
export const EXHAUST =
    'a larger amount sufficient to exhaust the assets used in and the profits from the illegal activity',
  /* What stands in the row of a count whose gain is not known. */
  TWICE = 'Up to twice the gain';
const WORDS = [
  [/^Up to (\$[\d,]+), or a higher asset\/profit-based amount$/, m => `Up to ${m[1]}, or ${EXHAUST}`],
  /* Marijuana, where the weight decides between § 780-113(f)(2) and (f)(1.1). */
  [
    /^(\$[\d,]+) at no more than 1,000 lb; (\$[\d,]+) or a higher asset\/profit amount over 1,000 lb$/,
    m => `Up to ${m[1]}, or up to ${m[2]} or ${EXHAUST} if the marijuana weighed more than 1,000 pounds`,
  ],
  /* Arson has no fine of its own that turns on profit. A payment for the arson brings the required fine of § 3308 (paidResults, below). */
  [/^Ordinary (\$[\d,]+); profit rule can be higher$/, m => `Up to ${m[1]}`],
  /* 18 Pa.C.S. § 4119(e) */
  [
    /^Greater of Ordinary cap: (\$[\d,]+) and 3 × statutory retail value$/,
    m => `Up to ${m[1]}, or up to three times the retail value of the counterfeit items or services if that is more`,
  ],
  /* 18 Pa.C.S. § 5111(b) */
  [
    /^If imposed: greater of (\$[\d,]+) and 2 × transaction property value$/,
    m => `Up to ${m[1]}, or up to twice the value of the property involved in the transaction if that is more`,
  ],
];
/* r: what the calculator found for one row, before it is put into short words. */
export function fullFine(row, r) {
  if (!r.fine || (r.fine.short && !/marijuana weighed/.test(r.fine.short))) return;
  const raw = String(r.fine.maximum || '').replace(/^Object-offense reference: /, '');
  for (const [re, say] of WORDS) {
    const m = re.exec(raw);
    if (m) {
      r.fine.short = say(m);
      return;
    }
  }
}

/* ---- amounts ---- */
const cents = v => (figure(v) === null ? null : Math.round(figure(v) * 100));
/* 1600000 → “$16,000”, 1500002 → “$15,000.02” */
export const cash = c =>
  '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });

/* ---- who decides ---- */
const JURY =
    'A fact that raises the highest criminal fine has to be found by a jury beyond a reasonable doubt, or admitted. This federal rule binds Pennsylvania courts.',
  SOUTHERN = {
    cite: 'Southern Union Co. v. United States, 567 U.S. 343 (2012)',
    url: 'https://www.law.cornell.edu/supremecourt/text/11-94',
  };
/* What to read beside a fine with the larger amount of the Drug Act. fine: the words from fullFine(). */
export const measureNote = fine =>
  String(fine || '').includes(EXHAUST)
    ? {
        text: `The statute does not say who sets the larger amount, or how the assets and the profits are measured. ${JURY} No Pennsylvania decision on this clause was found, so no estimate is given.`,
        ...SOUTHERN,
      }
    : null;

/* ---- 18 Pa.C.S. § 1101(8): twice the gain ---- */
/* Where a person can take or earn money: corrupt organizations, burglary, robbery, theft, prostitution, forgery and fraud, bribery, gambling and computer crimes. Paragraph (8) names no offense and reaches every one in the Crimes Code. The rule on findings (fine-findings) says so on the others.
   Only a count with the plain § 1101 fine of its grade gets this result. A statute that sets a fine of its own is left as it is. */
const GAINFUL = /^(?:911|3027|3502|37\d\d(?:\.\d)?|39\d\d(?:\.\d)?|41\d\d(?:\.\d)?|4701|551[234]|5902|761[1345])$/;
const ORDINARY = { 'F-1': 'Up to $25,000', ...Object.fromEntries(Object.entries(GRADES).map(([g, x]) => [g, x.fine])) };
const FINDINGS = 'The court still has to make the findings that a fine needs. 42 Pa.C.S. § 9726.',
  FINDER = {
    text: `${JURY} No Pennsylvania decision on § 1101(8) was found. The statute does not say whether the gain is gross or net.`,
    ...SOUTHERN,
  };
export function gainResults(a, row, info, { p, f, add, rule }) {
  const words = ORDINARY[row.grade];
  if (p.title !== '18' || !GAINFUL.test(p.section) || row.grade === 'Summary' || info.short.fine !== words) return;
  const cap = cents(words.replace(/^Up to /, '')),
    half = cap / 2,
    law = { section: '§ 1101(8)', cite: '18 Pa.C.S. § 1101(8)', url: a.link('18', '1101') },
    asks = ['gainStatus', 'gain', 'gainOther'],
    apart = {
      text: 'Restitution is separate from the fine. The court orders it for what the victim lost, in full, whatever the person can pay.',
      cite: '18 Pa.C.S. § 1106(a), (c)(1); 42 Pa.C.S. § 9721(c)',
      url: a.link('18', '1106'),
    };
  if (f.gainStatus === 'none') {
    rule({ family: 'gain', why: 'You answered that the person gained nothing from the offense.', cite: law.cite });
    return;
  }
  const proven = f.gainStatus === 'proven',
    said = [...new Set((proven ? [f.gain] : [f.gain, f.gainOther]).map(cents).filter(c => c !== null))].sort(
      (x, y) => y - x,
    );
  if (!said.length) {
    add({
      id: 'gain-open-' + cap / 100,
      family: 'gain',
      rank: 3,
      status: 'open',
      short: `a proven gain of more than ${cash(half)}`,
      if: `it is proven or admitted that the person gained more than ${cash(half)} from the offense`,
      fine: TWICE,
      moves: ['fine'],
      say: `${f.gainStatus ? 'A gain was entered with no amount. ' : ''}The ordinary limit is ${cash(
        cap,
      )}. A proven gain of more than ${cash(
        half,
      )} raises it to twice the gain. What the property was worth, what the victim lost and what restitution comes to do not show what the person gained.`,
      more: [FINDER, apart],
      needs: ['what the person gained from the offense'],
      asks,
      ...law,
    });
    return;
  }
  let first = true;
  said.forEach((c, i) => {
    if (c <= half) {
      rule({
        family: 'gain',
        why: proven
          ? `A proven gain of ${cash(c)} leaves the limit at ${cash(cap)}.`
          : `A gain of ${cash(c)} would leave the limit at ${cash(cap)}.`,
        cite: law.cite,
      });
      return;
    }
    add({
      id: proven ? 'gain-proven' : i ? 'gain-lower' : 'gain-claimed',
      family: 'gain',
      rank: proven ? 0 : 1 + i,
      status: proven ? 'fits' : 'open',
      short: proven ? `a proven gain of ${cash(c)}` : `a gain of ${cash(c)}, if it is proven`,
      /* The words for several counts that do not share one amount. */
      several: proven ? 'the proven gains' : `the ${i ? 'lower ' : ''}gains claimed, if they are proven`,
      if: `it is proven or admitted that the person gained ${cash(c)} from the offense`,
      severalIf: `it is proven or admitted that the person gained the ${
        i ? 'lower ' : ''
      }amount entered for each of these charges`,
      fine: `Up to ${cash(2 * c)}`,
      moves: ['fine'],
      say: proven
        ? `Twice the proven gain of ${cash(c)} is ${cash(2 * c)}, which is more than the ordinary limit of ${cash(
            cap,
          )}.`
        : `A gain of ${cash(c)} is claimed and not proven. If it is proven, the limit is ${cash(
            2 * c,
          )} in place of ${cash(cap)}.`,
      more: first ? [FINDER, apart] : [],
      still: FINDINGS,
      needs: proven ? [] : ['proof of the gain, or an admission'],
      asks,
      ...law,
    });
    first = false;
  });
}

/* ---- 18 Pa.C.S. § 3308(a): arson for pay ---- */
/* On a conviction under § 3301 where any consideration was paid or payable, a fine is required on top of any imprisonment: twice the consideration or the maximum lawful fine under § 1101, whichever is greater. An attempt is a conviction under chapter 9, which the section does not name. */
export function paidResults(a, row, info, { p, f, started, add, rule }) {
  const m = /^Up to (\$[\d,]+)$/.exec(info.short.fine || '');
  if (p.title !== '18' || p.section !== '3301' || started || !m) return;
  const law = { section: '§ 3308(a)', cite: '18 Pa.C.S. § 3308(a)', url: a.link('18', '3308') },
    cap = cents(m[1]),
    paid = cents(f.arsonPaid);
  if (f.arsonPay === 'no') {
    rule({ family: 'paid', why: 'You answered that nothing was paid or owed for the arson.', cite: law.cite });
    return;
  }
  add({
    id: 'arson-paid',
    family: 'paid',
    status: f.arsonPay === 'yes' ? 'fits' : 'open',
    short: 'payment for the arson',
    if: 'anything was paid or owed for the arson',
    fine: paid === null ? `${cash(cap)}, or more` : cash(Math.max(cap, 2 * paid)),
    moves: ['fine'],
    say: `If anything was paid or owed for the arson, a fine is required on top of any jail term: ${cash(
      cap,
    )}, or twice the payment if that is more.`,
    needs: f.arsonPay === 'yes' ? [] : ['whether anything was paid or owed for the arson'],
    asks: ['arsonPay', 'arsonPaid'],
    ...law,
  });
}

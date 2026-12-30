/* Did an earlier conviction raise the grade or the maximum of this line? Read from the Commission's own description of the line. “Second or subsequent offense” is a repeat drug offense, whose maximum 35 P.S. § 780-115 doubles. */
const LATER =
    /(^|[^/])\b([2-5](nd|rd|th))(\/subs?q?)?\b(?! degree)|\bsubsq\b|\bsecond or subsequent offense\b|\bprior (conv|crime|DUI)|\bprev\. viol/i,
  words = e => (e.parentDescription || (e.parent ? e.parent.desc : '') || '') + ' ' + e.desc;
export const priorsRaise = e => LATER.test(e.desc);
/* The same for a DUI line. months: the maximum of the line. A passenger under 18 makes a first offense a first-degree misdemeanor by itself, 75 Pa.C.S. § 3803(b)(5)(i), but an earlier DUI then still adds one to six months in jail, § 3804(c.1)(2)(ii). Whether that raises the maximum penalty is open, so such a line counts as one that may have been raised. */
export function duiRaised(e, months) {
  return /^75 Pa\.C\.S\. § 3802/.test(e.cite) && /\b(2nd|3rd|4th|5th)(\/subsq)? off/i.test(words(e)) && months > 6;
}

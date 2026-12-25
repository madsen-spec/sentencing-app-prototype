/* Wording from the calculator. */
export const LEVELS = {
    A: 'Restorative sanctions: guilt without further penalty, a fine, restitution, community service, or administrative probation of up to 6 months.',
    B: 'Probation of up to 2 years; where the cell shows RC, restrictive conditions for less than 3 months.',
    C: 'Confinement in a county facility, with a minimum under 12 months and a maximum under 24 months; probation with restrictive conditions (RC) is an alternative when eligible and appropriate.',
    D: 'Confinement in a state facility, or a county facility where the law allows, with a minimum of 12 months or more but less than 30 months and a maximum under 60 months; restrictive conditions may be used instead of, or with, county confinement when eligible.',
    E: 'Confinement in a state facility, with a minimum of 30 months or more.',
    F: 'Confinement in a state facility for offenses with a statutory maximum over 20 years, with a minimum of 90 months or more.',
    G: 'Third-degree murder: confinement in a state facility, with a standard range from 72 months up to the 240-month statutory limit (90 months when the victim was under 13).',
    H: 'First- and second-degree murder, and offenses carrying the same statutory penalties: confinement in a state facility. Rows H1 to H4 are juvenile recommendations by age group. The adult rows reproduce the published matrix; current law, including Commonwealth v. Lee for second-degree murder, must be checked separately.'
  };
export const LEVEL_CITE = { A: '(i)', B: '(ii)', C: '(iii)', D: '(iv)', E: '(v)', F: '(vi)', G: '(vii)', H: '(viii)' };
export const AGGMIT = {
    A: ['Add up to 3 months of general probation to the top: from RS, any probation up to 3 months; from 6 months of probation, more than 6 up to 9 months.', 'None. The bottom of the range is restorative sanctions.'],
    B: ['Add 6 months of general probation (24 P becomes more than 24 up to 30 months). Confinement or restrictive conditions longer than the cell designates is a procedural departure.', 'Subtract 6 months of general probation (6 P becomes RS or less than 6 months). A 1-month RC minimum can drop to no RC.'],
    C: ['Up to 3 months above the top (a top of 4 months becomes more than 4 up to 7).', 'Up to 3 months below the bottom; when the bottom is 3 months or less, the mitigated range is RS.'],
    D: ['Up to 6 months above the top.', 'Up to 6 months below the bottom.'],
    E: ['Up to 9 months above the top (a top of 60 becomes more than 60 up to 69).', 'Up to 9 months below the bottom (a bottom of 60 becomes 51 or more but less than 60).'],
    F: ['Up to 12 months above the top.', 'Up to 12 months below the bottom.'],
    G: ['None. The standard range already includes the statutory limit.', 'Up to 12 months below the bottom.'],
    H: ['Up to 24 months above the top.', 'Up to 24 months below the bottom.']
  };
export const TOPIC_TEXT = {
    pfa: ['stop', 'Sentences for violating a protection from abuse order are not set by the guidelines. <span class="cite">204 Pa. Code § 303a.2(a)(2).</span>'],
    contempt: ['stop', 'Sentences for direct or indirect contempt of court are not set by the guidelines. <span class="cite">§ 303a.2(a)(2).</span>'],
    ard: ['stop', 'A case resolved through accelerated rehabilitative disposition (ARD) is not sentenced under the guidelines. <span class="cite">§ 303a.2(a)(2).</span> A DUI within 10 years after completing ARD has its own “DUI following diversion” lines. <span class="cite">75 Pa.C.S. § 3802(h).</span>'],
    vop: ['stop', 'A new sentence after probation is revoked follows the Commission’s resentencing guidelines (204 Pa. Code Chapter 307a for 8th Edition cases), not this matrix. <span class="cite">§ 303a.2(a)(2).</span>'],
    parole: ['stop', 'This matrix does not apply to parole revocation. State parole recommitment ranges appear in 204 Pa. Code Chapter 311. <span class="cite">§ 303a.2(a)(2).</span>'],
    summary: ['stop', 'The guidelines cover misdemeanors and felonies. Summary offenses, such as most traffic tickets, are not in the offense listings. <span class="cite">§ 303a.1(a)(1).</span>'],
    inchoate: ['', 'Choose the line here and then the crime itself, or type both together, such as "conspiracy robbery." Attempt, solicitation or conspiracy to commit murder has its own lines. <span class="cite">§ 303a.3(a)(3)(i).</span>'],
    domestic: ['', 'Domestic violence is not a separate line in the listing, so choose the charge itself. The court can add 2 points to the OGS for certain offenses against a family or household member: add the charge, then open "Add facts." <span class="cite">§ 303a.3(b)(5)(iv).</span>'],
    dus: ['', 'Most driving-under-suspension tickets are summary offenses, which the guidelines do not cover. The lines here are the misdemeanors. <span class="cite">75 Pa.C.S. § 1543.</span>'],
    vehicle: ['stop', 'That Vehicle Code section is not in the Commission\'s lists. Most Vehicle Code violations are summary offenses, such as traffic tickets, and the guidelines do not cover them. <span class="cite">75 Pa.C.S. § 6502(a); 204 Pa. Code § 303a.1(a)(1).</span>'],
    retail: ['', 'A first retail theft under $150 is a summary offense, so it has no line here. <span class="cite">18 Pa.C.S. § 3929(b)(1)(i).</span>'],
    amount: ['', 'No line here covers that amount for this charge. A smaller amount can mean a summary offense, which the guidelines do not cover, or a different charge. <span class="cite">§ 303a.1(a)(1).</span>'],
    drug: ['', 'The listing does not print that name. Possession is one line for most drugs. Delivery, or possession with intent to deliver, goes by the drug\'s schedule and weight: search "PWID."'],
    inchoateOne: ['', 'The line you choose goes on the sheet as an attempt, solicitation or conspiracy. "Add facts" changes it. <span class="cite">§ 303a.3(a)(3)(i).</span>']
  };
export const E_DETAILS = [
    [/^18 Pa\.C\.S\. § 30(11|12)/, 'Unless already in the line: sexual servitude +2; kidnapping, rape or IDSI in the course of the offense, OGS 27; victim 13 to under 18, +2; victim under 13, +4.'],
    [/^18 Pa\.C\.S\. § 3133/, 'Unless already in the line: the victim attempts suicide resulting in serious bodily injury, or dies by suicide, within 90 days as a result of the offense, +1.'],
    [/^18 Pa\.C\.S\. § 3301/, 'Unless already in the line: more than 3 people in the building, more than $1 million in damage, or an incendiary device, +2 for an F-1 offense and +3 for a lower grade.'],
    [/^18 Pa\.C\.S\. § 3502/, 'A domestic animal harmed or killed in the course of the burglary, +1.'],
    [/^18 Pa\.C\.S\. § 3503/, 'A domestic animal harmed or killed in the course of the trespass, +1.'],
    [/^18 Pa\.C\.S\. § 6312/, 'Unless already in the line: nature and character of the abuse depicted +1; child known to the defendant +1; more than 50 to 200 images +1, more than 200 to 500 +2, more than 500 +3 (a video counts as 50 images).']
  ];
export const FOOTNOTES = {
    '75 Pa.C.S. § 3732(a)^1': 'Pursuant to 75 Pa.C.S. § 3732(b), statutory maximum increased by 5 years if offense occurred in active work zone or if also convicted of 75-1501, 75-1543, 75-3316, 75-3325, or 75-3327 (maximum = 12 years)',
    '75 Pa.C.S. § 3732.1(a)^2': 'Pursuant to 75 Pa.C.S. § 3732.1(b)(1), statutory maximum increased by 2 years if offense occurred in active work zone or if also convicted of 75-1501, 75-1543, 75-3316, 75-3325 or 75-3327 (maximum = 9 years)'
  };
export const GROUPS = [
    ['pog4', 'POG4: crimes of violence', 'offenses listed in 42 Pa.C.S. § 9714(g)'],
    ['pog3', 'POG3: serious crimes', 'F-1 and F-2 felonies that are not crimes of violence; F-3 and M-1 offenses under 18 Pa.C.S. Chapters 25 to 32, under the Uniform Firearms Act, or listed in 42 Pa.C.S. § 9799.14'],
    ['pog2', 'POG2: other felonies', 'F-3 and ungraded felonies that are not serious crimes'],
    ['pog1', 'POG1: misdemeanors', 'misdemeanors that are not serious crimes']
  ];

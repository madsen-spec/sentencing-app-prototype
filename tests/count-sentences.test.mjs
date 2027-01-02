/* Sentences that say of one count that it ended and of another that it goes on, each with the counts that a person has to be asked about. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outcomeWords, sayingsIn } from '../src/app/intake/outcomes.mjs';

/* What the lines of a page say: the counts that ended, and the one that took the place of each. */
const says = (...lines) => {
  const all = sayingsIn(lines);
  return [
    [...new Set(all.flatMap(o => o.numbers))].sort((a, b) => a - b).join(),
    Object.assign({}, ...all.map(o => o.by)),
  ];
};
const TABLE = [
  /* What is said of one count ends where the next clause begins. */
  ['The Commonwealth withdraws Count 1, and Counts 2 and 3 are held for court.', '1'],
  ['The Commonwealth withdraws Count 1, and Count 2 is held for court.', '1'],
  ['The Commonwealth withdraws Count 1 and Count 2 is held for court.', '1'],
  ['The Commonwealth withdraws Count 1, Count 2 remains.', '1'],
  ['The Commonwealth withdraws Count 1, but Count 2 remains.', '1'],
  ['The Commonwealth withdraws Count 1 and proceeds on Count 2.', '1'],
  ['The Commonwealth withdraws Count 1 and adds Count 3.', '1'],
  ['The Commonwealth withdraws Count 1 and amends Count 2.', '1'],
  ['The Commonwealth withdraws Counts 1 and 2, and Counts 3 and 4 remain.', '1,2'],
  ['The Commonwealth will proceed on Counts 2 and 3, and Count 1 is withdrawn.', '1'],
  ['Count 1 remains, and Counts 2 and 3 are withdrawn.', '2,3'],
  ['Count 1 is withdrawn, Count 2 is held for court, and Count 3 is dismissed.', '1,3'],
  ['Counts 1 and 2 held for court, count 3 withdrawn, count 4 dismissed.', '3,4'],
  ['Count 1 is held for court and Count 2 is waived for court.', ''],
  ['The case proceeds on Count 3, and Count 1 and Count 2 are withdrawn.', '1,2'],
  ['Defendant is held for court on count 1, and count 2 is dismissed', '2'],
  ['Count 1 was held for court but has since been withdrawn.', '1'],
  ['Count 1 is dismissed, as is Count 2.', '1,2'],
  /* One clause can name several counts. */
  ['The Commonwealth withdraws Count 1 and Count 2.', '1,2'],
  ['The Commonwealth withdraws Count 1, Count 2 and Count 3.', '1,2,3'],
  ['It is ordered that Count 1 and Count 2 are dismissed.', '1,2'],
  ['It is further ORDERED that Count 2 and Count 3 be and hereby are DISMISSED.', '2,3'],
  ['The motion to withdraw Count 1 and Count 2 is granted.', '1,2'],
  ['The dismissal of Count 1 and Count 2 is without prejudice', '1,2'],
  ['As was agreed, Count 1 and Count 2 are withdrawn', '1,2'],
  ['On motion to withdraw, count 1 and count 2 are withdrawn.', '1,2'],
  ['Commonwealth asks that Count 1 and Count 2 be withdrawn.', '1,2'],
  ['The Commonwealth withdraws Count 1 as well as Count 2.', '1,2'],
  ['Count 1 is withdrawn together with Count 3.', '1,3'],
  ['Leave is granted to the Commonwealth to enter a nolle prosequi on Counts 2, 3 and 5.', '2,3,5'],
  ['Counts 2 through 4 are nolle prossed pursuant to the plea agreement at Count 1.', '2,3,4'],
  ['Counts 1 and 2 are marked withdrawn.', '1,2'],
  ['Counts 1 thru 3 are withdrawn.', '1,2,3'],
  ['The Commonwealth will not be proceeding on Count 2.', '2'],
  ['The petition is granted as to Count 2 and that count is dismissed.', '2'],
  ['Cts. 1 & 2 nolle prossed.', '1,2'],
  ['Cts. 2-4 withdrawn; plea to Ct. 1.', '2,3,4'],
  ['Count(s) 1 and 3 withdrawn.', '1,3'],
  ['Counts One and Three are dismissed, and Count Two is held for trial.', '1,3'],
  /* Which count takes the place of which. */
  ['New count 4 replaces count 2, and count 1 is withdrawn.', '1,2', { 2: '4' }],
  ['The Commonwealth withdraws Count 1, and Count 2 is replaced by Count 4.', '1,2', { 2: '4' }],
  ['Count 2 is replaced by count 4, and count 1 is withdrawn.', '1,2', { 2: '4' }],
  ['Count 1 is withdrawn, and count 2 is replaced by count 3.', '1,2', { 2: '3' }],
  ['Count 1 is replaced by count 4 and count 2 by count 5.', '1,2', { 1: '4', 2: '5' }],
  ['Count 4 replaces count 1 and count 5 replaces count 2.', '1,2', { 1: '4', 2: '5' }],
  ['New count 4 replaces count 1, new count 5 replaces count 2, and count 3 remains.', '1,2', { 1: '4', 2: '5' }],
  ['New counts 4 and 5 replace counts 1 and 2.', '1,2', { 1: '4', 2: '5' }],
  ['Counts 1 and 2 are replaced by Counts 4 and 5, respectively.', '1,2', { 1: '4', 2: '5' }],
  ['Count 1 and count 2 are replaced by count 3.', '1,2', { 1: '3', 2: '3' }],
  ['New count 4 replaces count 1 and count 2.', '1,2', { 1: '4', 2: '4' }],
  ['Count 1 is replaced by count 2, and count 2 is replaced by count 3.', '1,2', { 1: '2', 2: '3' }],
  ['Count 5 is added in place of Count 2.', '2', { 2: '5' }],
  ['Count 2, formerly count 1, is replaced by count 5.', '2', { 2: '5' }],
  ['Count 1 (Theft) is replaced by Count 4 (Robbery) and Count 2 (Harassment) is withdrawn.', '1,2', { 1: '4' }],
  /* With the names of the offenses and their sections. */
  ['The Commonwealth withdraws Count 1 (Theft) and Count 2 (Receiving Stolen Property).', '1,2'],
  ['The Commonwealth withdraws Count 1, Simple Assault, and Count 2, Harassment.', '1,2'],
  ['The Commonwealth withdraws Count 1, Simple Assault, and Count 2, Harassment, is held for court.', '1'],
  [
    'The Commonwealth withdraws Count 1, Simple Assault, Count 2, Harassment, and proceeds on Count 3, Stalking.',
    '1,2',
  ],
  ['The Commonwealth withdraws Count 1 - Simple Assault and Count 2 - Harassment.', '1,2'],
  ['The Commonwealth withdraws Count 1, simple assault, and Count 2, harassment.', '1,2'],
  ['The Commonwealth withdraws Simple Assault (Count 1) and Harassment (Count 2).', '1,2'],
  ['The Commonwealth withdraws the charge of Harassment at Count 2.', '2'],
  ['The Commonwealth withdraws Count 2 (18 Pa.C.S. § 2709(a)(1), Harassment) and Count 3 (18 Pa.C.S. § 5503).', '2,3'],
  ['Nolle prosequi is entered as to Count 1, Theft, and Count 2, Receiving Stolen Property.', '1,2'],
  ['Counts 1 (Simple Assault) and 2 (Harassment) are withdrawn.', '1,2'],
  ['Count 1 (Simple Assault) and Count 2 (Harassment) are withdrawn.', '1,2'],
  ['Count 1 (Simple Assault) is withdrawn and Count 2 (Harassment) is held for court.', '1'],
  ['Count 3 of the Information, Harassment, is withdrawn, and Counts 1 and 2 of the Information remain.', '3'],
  ['COUNT II, HARASSMENT, IS WITHDRAWN AND COUNT I REMAINS.', '2'],
  /* An outcome in capitals is no name of an offense. */
  ['Count 1 Guilty Plea, Count 2 Nolle Prossed.', '2'],
  ['Count 1 - Guilty, Count 2 - Withdrawn', '2'],
  ['Count 1 Simple Assault Guilty Plea, Count 2 Harassment Withdrawn', '2'],
  ['Count 1 HFC, Count 2 withdrawn.', '2'],
  ['Verdict: Count 1 Guilty, Count 2 Not Guilty.', '2'],
  /* What stands behind “as to count 2” is said of that count. */
  ['As to Count 2, the Commonwealth enters a nolle prosequi.', '2'],
  ['With respect to Count 2, the motion to dismiss is granted.', '2'],
  ['With respect to Count 2, the motion to dismiss is denied.', ''],
  ['At Count 2, the charge of Harassment is withdrawn.', '2'],
  ['As to Count 1, Simple Assault, we find the defendant Not Guilty.', '1'],
  ['As to Count 1 the charge is held for court, and as to Count 2 the charge is dismissed.', '2'],
  ['As to Counts 1 and 3, the charges are withdrawn, and as to Count 2, the charge is held for court.', '1,3'],
  ['On Count 1, the court sentences the defendant to 6 to 12 months; Count 2 is nolle prossed.', '2'],
  ['As to Count 1, the Commonwealth alleges that the defendant withdrew the money.', ''],
  ['As to Count 1, the actor was dismissed from his job and returned to the store.', ''],
  ['As to Count 3, the petition to withdraw the plea is granted.', ''],
  /* Pleas and verdicts. */
  ['Defendant entered a plea of nolo contendere to Count 1 and Count 2 was nolle prossed.', '2'],
  ['Defendant is admitted to ARD on Count 1 and Count 2 is withdrawn.', '2'],
  ['Verdict: Guilty on Count 1, Not Guilty on Count 2.', '2'],
  ['The jury found the defendant guilty on Count 1 but acquitted him on Count 2.', '2'],
  ['Count 1    Guilty    Not Guilty    Count 2    Guilty    Not Guilty', ''],
  ['The defendant pleads guilty to Count 1 and Count 2, and Count 3 is withdrawn.', '3'],
  ['The defendant pleads guilty to Count 1, Theft, and Count 2, Harassment, is withdrawn.', '2'],
  ['In exchange for a plea of guilty to Count 2, the Commonwealth agrees to withdraw Counts 1 and 3.', '1,3'],
  ['Guilty to count 1, count 2 withdrawn.', '2'],
  ['The defendant pled not guilty to Count 1 and Count 2.', ''],
  ['Defendant pleads not guilty to all counts; Count 3 is withdrawn.', '3'],
  ['The jury found the defendant not guilty of Count 1.', '1'],
  ['The jury returned a verdict of not guilty on Count 1 and guilty on Count 2.', '1'],
  ['The defendant is acquitted of Counts 1 and 2 and convicted of Count 3.', '1,2'],
  ['Judgment of acquittal is granted as to Count 2.', '2'],
  /* What was asked for and refused, or not done, ends nothing. */
  ['The motion to dismiss Count 1 is denied.', ''],
  ['The motion to dismiss Count 1 (Theft) is denied.', ''],
  ['The motion to dismiss Count 1 is granted.', '1'],
  ['The motion to dismiss Count 1 is denied and Count 2 is withdrawn', '2'],
  ['The motion to dismiss Count 1 is granted, and the motion to dismiss Count 2 is denied.', '1'],
  ["Defendant's motion to quash is granted as to Count 2 and denied as to Count 1.", '2'],
  ["Defendant's motion to quash is denied as to Count 1 and granted as to Count 2.", '2'],
  ['The motion to withdraw Counts 1 and 2 is denied, and both counts go to trial.', ''],
  ['The motion to dismiss Count 1 and Count 2 is pending.', '1,2'],
  ['The request of the Commonwealth to withdraw Count 1 is taken under advisement.', '1'],
  ['The withdrawal of Count 1 was refused by the court.', ''],
  ["The defendant's motion to suppress is denied, Count 3 is nolle prossed.", '3'],
  ['The Commonwealth does not withdraw Count 1.', ''],
  ['The Commonwealth withdraws Count 1 but not Count 2.', '1'],
  ['Counts 1 and 2 have not been withdrawn.', ''],
  ['All counts except Count 1 (Theft) and Count 2 (Harassment) are withdrawn.', ''],
  ['Counts 1 through 5, except Count 3, are withdrawn.', '1,2,4,5'],
  ['Except for Count 1, Count 2 is withdrawn.', '2'],
  /* Acts, and other lines that end no count. */
  ['Count 1 (Simple Assault): struck the victim.', ''],
  ['Count 2: In the course of committing the offense in Count 1 the defendant dropped the firearm.', ''],
  ['Count 1 - Theft: money was withdrawn from the account.', ''],
  ['The defendant withdrew $500 as charged in Count 1.', ''],
  ['The defendant struck J.D. as set forth in Count 1.', ''],
  ['Count 1 merged funds of the victim', ''],
  ['Offense 1 dropped on the floor.', ''],
  ['DUI: General Impairment - Second Offense      Withdrawn', ''],
  ['The plea to Count 1 is withdrawn.', ''],
  ['Bail is set on Count 1 and Count 2.', ''],
  ['Magisterial District Ct. 12-3-04 dismissed the case.', ''],
];
test('a sentence is said of each count that it ends, and of no count of its next clause', () => {
  for (const [line, ended, by = {}] of TABLE) assert.deepEqual(says(line), [ended, by], line);
});
test('a sentence that goes on in the next line is read whole', () => {
  for (const [lines, ended, by = {}] of [
    [['The Commonwealth withdraws Count 1, and', 'Counts 2 and 3 are held for court.'], '1'],
    [['The Commonwealth withdraws Count 1, Theft, and', 'Count 2, Harassment.'], '1,2'],
    [['The Commonwealth withdraws Count 1,', 'Count 2 and Count 3.'], '1,2,3'],
    [['Count 2 is replaced by', 'Count 4, and Count 1 is withdrawn.'], '1,2', { 2: '4' }],
    [['The Commonwealth withdraws Counts', '1 and 2, and the defendant pleads guilty to Count', '3.'], '1,2'],
    [['A nolle prosequi is entered at', 'Count 3.'], '3'],
    [['The Commonwealth withdraws Count 1 (Terroristic', 'Threats) and Count 2 (Harassment).'], '1,2'],
    [['The Commonwealth withdraws Count 1, Simple', 'Assault, and Count 2, Harassment.'], '1,2'],
    [['The Commonwealth withdraws Count 1 - Simple', 'Assault and Count 2 - Harassment.'], '1,2'],
    [['Count 1 Guilty Plea, Count 2', 'Nolle Prossed, Count 3 Guilty Plea.'], '2'],
    [['Count 1, Simple', 'Assault, is withdrawn.'], '1'],
    [['Count 1 Theft Withdrawn, Count 2 Simple', 'Assault Withdrawn.'], '1,2'],
    [['Count 1 Guilty Plea, Count 2 Harassment', 'Nolle Prossed.'], '2'],
    [['The charges are Count 1 Theft and Count 2 Harassment', 'Bail Withdrawn'], ''],
    [['Counts 1 and 2 are hereby', 'DISMISSED.'], '1,2'],
    [['As to Count 2, the', 'Commonwealth enters a nolle prosequi.'], '2'],
    [['Count 1 - Theft', 'Money was withdrawn from the account.'], ''],
    [['Statute    Grade    Count', '1    Withdrawn'], ''],
    [['Count 1 is held for court.', 'Count 2 is withdrawn.'], '2'],
    [['Count 1 - Theft', 'Count 2 - Harassment', 'Withdrawn'], ''],
  ])
    assert.deepEqual(says(...lines), [ended, by], lines.join(' / '));
});
test('the words on the screen are those of the page, and a case keeps no name and no number of a case', () => {
  const line = 'The Commonwealth withdraws Count 1, Theft, and Count 2, Harassment, is held for court';
  assert.equal(sayingsIn([line + '.'])[0].text, line);
  for (const [said, kept] of [
    [line, 'The Commonwealth withdraws Count 1 … and Count 2 … is held for court'],
    [
      'The Commonwealth withdraws Count 1, Jane Roe, and Count 2, Harassment',
      'The Commonwealth withdraws Count 1 … and Count 2',
    ],
    ['Count 1 is withdrawn by ADA Jane Roe, and Count 2 is held for court', 'Count 1 is withdrawn'],
    ['Count 1 (Jane Roe) and Count 2 are withdrawn', 'Count 1 … and Count 2 are withdrawn'],
    ['Count 1 of CP-00-CR-0000123-2026 is withdrawn', 'Count 1 … is withdrawn'],
  ])
    assert.equal(outcomeWords(said), kept, said);
});
test('a very long line is read at once', () => {
  const long = s => s.repeat(Math.ceil(5000 / s.length));
  for (const line of [
    long('Count 1, Theft, and '),
    long('withdraws Count 1 (Simple Assault), '),
    'The Commonwealth withdraws Count 1, ' + long('A of the '),
    'Count 1 is ' + long('hereby and is '),
    'motion to ' + long('dismiss the '),
  ]) {
    const from = performance.now();
    sayingsIn([line]);
    outcomeWords(line);
    assert.ok(performance.now() - from < 1000, line.slice(0, 40));
  }
});

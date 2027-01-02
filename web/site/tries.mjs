/* What a tester is asked to do, in the app's own labels. tests/site.mjs follows each step in the built app, so a label that changes is noticed. */
export default [
  {
    id: 'find',
    title: 'Find a charge',
    text: 'On <strong>Charges</strong>, search the way you would say it: a name, a statute number or a nickname. Try “dui second,” “pwid cocaine 12 grams” or “3929,” then one of your own. A long list asks one question first. <strong>Not known. Show all</strong> skips it.',
    ask: 'Did the right charge come up?',
  },
  {
    id: 'range',
    title: 'Read the sentence',
    text: 'Open a charge and choose a <strong>prior record score</strong>. Find the standard range, the maximum and the mandatory minimum.',
    ask: 'Could you read all three in a few seconds?',
  },
  {
    id: 'after',
    title: 'See what a conviction does',
    text: 'Open <strong>If convicted</strong>, choose <strong>Firearms</strong> and then <strong>Professional licenses</strong>.',
    ask: 'Is it clear what applies, and why?',
  },
  {
    id: 'law',
    title: 'Read the law behind it',
    text: 'On the same charge, open <strong>Elements and full statute</strong>. Tap a citation beside one of the elements to see the words it rests on.',
    ask: 'Is each element right, and is one missing?',
  },
  {
    id: 'facts',
    title: 'Change a fact',
    text: 'Look up “2702(a)(1).” Open <strong>Facts that change the score</strong>, set the deadly weapon to <strong>Used</strong> and watch the range.',
    ask: 'Did it do what you expected?',
  },
  {
    id: 'case',
    title: 'Build a case',
    text: 'Choose <strong>Add to case</strong> on three charges. If the app asks about the score you tried, use it for the case. Open <strong>Case</strong> and read <strong>Total exposure</strong>.',
    ask: 'Are the totals easy to follow?',
  },
  {
    id: 'about',
    title: 'Say who the defendant is',
    text: 'In Case, open <strong>About the defendant</strong>, answer <strong>Yes</strong> to two or three questions and choose <strong>Save</strong>. Then scroll past Total exposure to the new section, <strong>For this defendant</strong>.',
    ask: 'Were these the right questions?',
  },
  {
    id: 'offer',
    title: 'Compare an offer',
    text: 'Choose <strong>Compare with an offer</strong>. Open one charge and choose <strong>Remove from the offer</strong>. Then open <strong>What the offer changes</strong>.',
    ask: 'Could you explain it to a client from this?',
  },
  {
    id: 'court',
    title: 'Try Court view',
    text: 'Choose <strong>Court view</strong>, hold the phone at arm’s length and move through the pages.',
    ask: 'Could you answer a judge’s question from it?',
  },
  {
    id: 'report',
    title: 'Save a report',
    text: 'In Case, open <strong>Dates and earlier convictions</strong>, enter a day of the offense and choose <strong>Save</strong>. Then, under <strong>Reports</strong>, choose <strong>Client summary</strong> and look through the preview. Then choose <strong>Save test PDF</strong> and open the file. It goes to your downloads. Do not give it to a client.',
    ask: 'Did the preview show what you would check, and would a client understand the PDF?',
  },
  {
    id: 'scan',
    title: 'Read a complaint',
    text: 'Save the <a href="./samples/made-up-complaint.pdf" download>made-up complaint</a>. On Charges, clear the search and choose <strong>Scan or Import Charges</strong>, then <strong>Choose a PDF</strong>. The reader comes over the first time, about 119 MB, so use Wi-Fi. Go through the check and add the charges. The paper names no day, so enter any past day since January 1, 2024.',
    ask: 'Was it clear what was read, and what you had to check?',
  },
  {
    id: 'form',
    title: 'Start from an intake form',
    text: 'Save the <a href="./samples/made-up-intake-form.pdf" download>filled form</a>, also made up. On Charges, choose <strong>Start from an intake form</strong>, then <strong>Choose the form</strong>. Its reader is about 23 MB. Check the five sections, pick a line for each charge and open the case. <strong>Interview answers</strong> has the rest.',
    ask: 'Would this save you time after an interview?',
  },
];

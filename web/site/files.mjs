/* What each part of the code is for. tools/site.mjs prints this beside the files, and stops if a file is not named here. */
export default [
  [
    'The app',
    [
      ['src/app/main.jsx', 'Starts the app: the four tabs, moving between pages, the Back button and the wide layout.'],
      [
        'src/app/model.js',
        'What a screen or a report says about a charge, a case and an offer. Everything shown comes through here.',
      ],
      ['src/app/find.js', 'Search as it is said in a courtroom: shorthand, amounts, blood alcohol numbers.'],
      ['src/app/report.js', 'Lays out the three PDF reports.'],
      ['src/app/plain.js', 'Turns the rules into the plain words of the client summary.'],
      ['src/app/plea.js', 'The plea colloquy list, from Pa.R.Crim.P. 590.'],
      ['src/app/store.js', 'What is kept on the device, and how two windows stay in step.'],
      [
        'src/app/platform.js',
        'The few things that differ between iPhone, Android and a browser: sharing, haptics, staying awake.',
      ],
      ['src/app/areas.js', 'The nine areas of consequences, their subjects, and the questions about the defendant.'],
      ['src/app/data.js', 'Reads the rule files, the guide and the listing.'],
      ['src/app/ui.jsx', 'The shared parts: rows, sheets, status labels, the range bar, the score buttons.'],
      ['src/app/styles.css', 'All of the styling, for light and dark.'],
      ['src/app/empty.js', 'Stands in for parts of the PDF library that the app does not use.'],
      ['src/app/screens/Charges.jsx', 'Search and the common charges.'],
      ['src/app/screens/Detail.jsx', 'One charge.'],
      ['src/app/screens/Facts.jsx', 'The facts that change a score.'],
      ['src/app/screens/AreaSheet.jsx', 'The rules in one area.'],
      ['src/app/screens/Case.jsx', 'A case: charges, totals, consequences, reports, saved cases.'],
      ['src/app/screens/Compare.jsx', 'An offer beside the original charges.'],
      ['src/app/screens/Court.jsx', 'The large-type view for court.'],
      ['src/app/screens/Matrix.jsx', 'The sentencing matrix.'],
      ['src/app/screens/Guide.jsx', 'The guide, the prior record score helper, settings, privacy, sources and limits.'],
      ['index.html', 'The page that holds the app.'],
    ],
  ],
  [
    'The calculator',
    [
      [
        'src/engine/index.mjs',
        'The way in: builds a charge and runs the parts below on it. Also adds limits and minimums that a statute sets for itself.',
      ],
      [
        'src/engine/logic.js',
        'Matches a search to the listing, adjusts the offense gravity score and reads the matrix.',
      ],
      [
        'src/engine/limits.js',
        'One charge’s legal limit and mandatory minimum, and its guideline range held between the two.',
      ],
      ['src/engine/specific.js', 'Title 18 offenses whose penalty their own section sets.'],
      ['src/engine/penalties.js', 'The maximum, fine and mandatory minimum for one charge.'],
      ['src/engine/dui.js', 'DUI penalties.'],
      ['src/engine/drug.js', 'Drug Act penalties.'],
      ['src/engine/enhancements.js', 'A reference table of the guideline factors in 204 Pa. Code § 303a.12.'],
      [
        'src/engine/totals.js',
        'Several charges together: concurrent and consecutive totals, and which DUI counts are counted once.',
      ],
      [
        'src/engine/corrections.js',
        'Figures and dates that the listed grade alone does not give, each with its statute.',
      ],
      ['src/engine/short.js', 'Short wording for each figure.'],
      ['src/engine/copy.js', 'Fuller wording for each figure.'],
      ['src/engine/attempt.mjs', 'The maximum for an attempt, a solicitation or a conspiracy.'],
      ['src/engine/sums.mjs', 'What the totals leave unsaid.'],
      ['src/engine/notes.mjs', 'Notes on single lines, and which decision speaks to which pair of DUI counts.'],
      ['src/engine/consequences.mjs', 'Matches a conviction to the rules.'],
      ['src/engine/self.js', 'Lets the calculator modules run outside a browser.'],
      ['src/engine/PROVENANCE.json', 'A fingerprint of each calculator module, which a test checks.'],
    ],
  ],
  [
    'The rules and the listing',
    [
      ['rules/firearms.json', 'Firearm rules.'],
      ['rules/driving.json', 'License suspension, ignition interlock and commercial license rules.'],
      ['rules/registration.json', 'Sex-offense registration rules.'],
      ['rules/immigration.json', 'Immigration rules.'],
      ['rules/licensing.json', 'Professional license rules. Built by tools/build-licensing.mjs.'],
      ['rules/work.json', 'Work and public office rules.'],
      ['rules/civic.json', 'Family, housing and civic rules.'],
      ['rules/sentencing.json', 'Programs, supervision, costs and record-clearing rules.'],
      ['rules/boards.json', 'The state licensing boards that the license rules cover.'],
      [
        'src/data/offenses.json',
        'Every line of the Commission’s listing: statute, description, grade, score and prior offense group.',
      ],
      ['src/data/matrix.json', 'The sentencing matrix.'],
      [
        'src/data/code-prints.json',
        'Lines the Commission corrected and the Pennsylvania Code still prints the old way.',
      ],
      ['src/data/text.js', 'Wording from the calculator.'],
      ['content/guide.json', 'The guide pages.'],
      ['content/plain.json', 'The client summary’s wording.'],
      [
        'content/approval.json',
        'The date an attorney approves the rules. It is empty, so the app and the reports print their draft notices.',
      ],
    ],
  ],
  [
    'The tests',
    [
      ['tests/engine.test.mjs', 'The calculator, the matching of rules, totals, offers and search.'],
      [
        'tests/app.test.mjs',
        'Searches in everyday words, the chips that narrow a list, and the lapse periods in the Guide.',
      ],
      [
        'tests/checked.test.mjs',
        'What the first readings of the app found, one test for each point, so that it stays fixed.',
      ],
      ['tests/figures.test.mjs', 'Attempts, minimums that turn on a fact, and notes on single lines.'],
      [
        'tests/sealing.test.mjs',
        'A second reading of the sealing statutes, written apart from the first, for what one count does to the record of another.',
      ],
      [
        'tests/plain.test.mjs',
        'Checks that the client summary leaves out no rule that can reach it, and avoids legal terms.',
      ],
      [
        'tests/report.test.mjs',
        'The reports of sample cases, and of 24 lines spread over the listing, measured for margins and overlaps.',
      ],
      [
        'tests/lines-1.test.mjs',
        'Every line of the listing at every prior record score: readable wording, and a range no higher than the maximum. In four parts.',
      ],
      ['tests/lines-2.test.mjs', 'The second part.'],
      ['tests/lines-3.test.mjs', 'The third part.'],
      ['tests/lines-4.test.mjs', 'The fourth part.'],
      [
        'tests/ui.mjs',
        'The app in two browser engines: the main flows, then the main screens checked for overlaps, contrast, size and names.',
      ],
      [
        'tests/site.mjs',
        'This site: the start page, each task on it carried out in the app, and the app with no connection.',
      ],
      ['tests/native.mjs', 'The iPhone and Android parts, with the phone’s side played by a stand-in.'],
      ['tests/setup.mjs', 'Shared by the tests.'],
    ],
  ],
  [
    'Tools and settings',
    [
      ['tools/rules.mjs', 'Checks the rule files, and that every rule reaches at least one line of the listing.'],
      ['tools/build-licensing.mjs', 'Writes the license rules from one table for all the boards.'],
      ['tools/site.mjs', 'Writes this site.'],
      ['tools/site/cases.mjs', 'Runs the worked examples through the app and writes down the answers.'],
      [
        'tools/site/rules.mjs',
        'Writes out every rule, with the lines of the listing it reaches, and picks the rules to check first.',
      ],
      ['tools/site/screens.mjs', 'Walks through the app, takes the pictures and makes the sample reports.'],
      ['tools/markdown.mjs', 'Turns the text of the review pages into web pages.'],
      ['tools/server.mjs', 'Lets the tests and tools load the app’s code.'],
      ['tools/icons.mjs', 'Draws the app icon.'],
      ['tools/woff2ttf.mjs', 'Prepares the typeface for the PDFs.'],
      ['web/sw.js', 'Keeps the test version on the device, so it opens with no signal.'],
      ['web/site/cases.mjs', 'The worked examples.'],
      ['web/site/screens.mjs', 'The list of screens described for reviewers.'],
      ['web/site/tries.mjs', 'What a human tester is asked to do.'],
      ['web/site/files.mjs', 'This list.'],
      ['vite.config.js', 'How the app is built.'],
      ['capacitor.config.json', 'The iPhone and Android wrapper.'],
      ['package.json', 'The parts the app uses, and the commands.'],
    ],
  ],
];
/* Left out of the list on purpose. */
export const skip =
  /^(android|ios|assets|web\/app|src\/fonts)\/|^(public\/|package-lock\.json|README\.md|\.)|^web\/site\/.*\.(html|js|md|css|json)$|\.(png|ttf|woff2)$/;

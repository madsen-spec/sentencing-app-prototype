# Colloquy, test version

A test version of an app for Pennsylvania criminal lawyers, for iPhone, iPad, Android and the web. For a charge it gives the sentencing guideline range, the statutory maximum, any mandatory minimum and the fine. Then it lists what a conviction does beyond the sentence: firearms, driving, registration, immigration, professional licenses, work, family and civic life, programs, and record clearing. Behind each charge stand the elements of the offense and the full text of its statute. The app can also read the charges from photos or a PDF of a complaint, or start from a one-page intake form. Both readers work inside the browser. There is no account and no tracking, and the pages do not send what you type. “Report an issue,” on every screen, opens an email that you send yourself. New work stays in its window until someone chooses Keep. GitHub, which hosts the pages, records the internet address of each visitor. After the app has been opened once, it works with no connection. Each of the two readers needs a connection the first time it is used: its files, about 119 MB for a complaint and 23 MB for the form, come over then and stay in the browser. This test runs in a web browser. There is no iPhone or Android app to install yet.

This branch, `v2`, holds the second test version, 0.4.3. [What changed since 0.4.2](https://madsen-spec.github.io/sentencing-app-prototype/v2/review/#what-changed-since-0-4-2), which stood here until January 2, 2027. Some figures differ from it. The first test version, 0.1.1, stands unchanged on `main`. [What changed since then](https://madsen-spec.github.io/sentencing-app-prototype/v2/review/#what-changed-since-the-first-test-version)

**This is a draft.** An AI tool drafted the rules, the wording and the code. No attorney has approved the rules or the wording. Use made-up facts and made-up papers. Nothing here is legal advice, and nothing here should be used in a real case. “Colloquy” is a working name.

| | |
| --- | --- |
| Try the app | https://madsen-spec.github.io/sentencing-app-prototype/v2/ |
| Overview for a reviewer, with the questions to answer | https://madsen-spec.github.io/sentencing-app-prototype/v2/review/ |
| The main screens, with the text a screen reader is given for the phone screens | https://madsen-spec.github.io/sentencing-app-prototype/v2/review/screens/ |
| Worked examples, with every figure | https://madsen-spec.github.io/sentencing-app-prototype/v2/review/cases/ |
| The rules in readable form | https://madsen-spec.github.io/sentencing-app-prototype/v2/review/rules/ |
| The source files as plain text, with the purpose of each | https://madsen-spec.github.io/sentencing-app-prototype/v2/code/ |

## Read these first

- `src/app/model.js`: what a screen or a report says about a charge, a case and an offer
- `src/engine/index.mjs`: how a charge is built, and which parts of the calculator run on it
- `src/engine/branches.mjs` and `src/engine/scenarios.mjs`: the other results that an open fact leaves, for a charge and for the totals
- `src/engine/refusal.mjs` and `src/engine/sources.mjs`: what a refused chemical test brings by the answers about it, and the lines for which two official sources print different scores
- `src/engine/consequences.mjs` and `src/engine/answers.mjs`: how a conviction is matched to the rules, and what an answer does to a rule that waits for it
- `src/app/screens/Case.jsx` and `src/app/report.js`: the screen of a case and the PDF reports
- `src/app/misfit.js` and `src/app/choice.js`: which charges have no figures because an entry does not fit, and which figures wait while two windows disagree
- `src/app/intake/decisions.mjs` and `src/app/form/charges.mjs`: what a person has to confirm before something that was read becomes a charge

## Where the answers come from

| Part | Source | File |
| --- | --- | --- |
| Grade, score, range, maximum, fine, minimum | The calculator modules in this folder, except `self.js`, which lets them run outside a browser. A test compares their fingerprints | `src/engine/*.js` |
| Attempts, limits and fines a statute sets for itself, minimums that turn on a fact, notes on single lines | Statutes and decisions, cited beside each | `src/engine/*.mjs` |
| Consequences | Statutes, regulations and decisions, cited in each rule | `rules/*.json` |
| Duties with a clock of their own, and dated changes in the law | Statutes and court rules, cited in each | `rules/duties.json`, `rules/changes.json` |
| Client summary | Plain sentences for the rules that can reach the client’s sheet. Immigration is told as one warning, and programs and costs are left to the lawyer | `content/plain.json` |
| Elements and statutes | The General Assembly’s pages, copied on December 30, 2026 by `tools/build-statutes.mjs`. An AI tool drafted the breakdowns, and `tools/elements-check.mjs` compares each quoted passage with the statute | `statutes/*.json`, `content/elements/*.json` |
| Listing and matrix | The Pennsylvania Commission on Sentencing’s published lists | `src/data/offenses.json`, `matrix.json` |

## A rule

```
{ "id", "area", "subject", "status": "yes" | "depends" | "review",
  "match": [ { "cite": ["18:2702"], "grade": ["f-1"], "desc": "regex", "maxOver": 12 } ], "except": [ ... ],
  "inchoate": "yes" | "no" | "depends",
  "title", "text", "needs", "bars": [ [ "label", "text" ] ], "duration", "relief", "inchoateNote",
  "metBy": "a question in answers.mjs", "turnsOn", "outlasts", "partly", "explains", "unconvicted": true,
  "yieldsTo": ["rule id"], "beside": { "match", "except", "rules": ["rule id"] }, "insteadOf": ["rule id"], "total": 95, "stacks": true,
  "authority": [ { "cite", "url", "weight": "binding" | "agency" | "persuasive", "read": true } ] }
```

The first comment in `src/engine/consequences.mjs` defines the keys, including the other parts a `match` can have. Rules also carry `board`, `pins` (the pinpoint cite for each section), `confidence` (how sure the draft is, which is not a legal opinion) and `note` (working notes from the drafting).

A citation matches itself and everything under it. `yes` prints as Applies. `depends` prints as Depends, with its condition after “Applies if.” `review` prints as Review: the law is unsettled, or the charge alone cannot answer the question. `inchoate` says whether the rule follows an attempt, a solicitation or a conspiracy. `metBy` names the question that a rule waits for, such as whether the person is a commercial driver, how much was lost, or whether a tier of registration fits. `src/engine/answers.mjs` reads the answer. With it the rule can print as Applies, or it is left out and the app says why. A blank is never a “no.”

Four marks keep the offer comparison honest, and a rule carries at most one:

- `turnsOn`: the consequence does not come from the conviction, so a plea is never shown as ending it.
- `outlasts`: a plea to another charge on the same facts can bring it too.
- `partly`: the rule ends with the charge, but part of the subject rests on what was done.
- `explains`: the rule states a limit on another one, and nothing else.

`unconvicted: true` marks a card that needs no conviction on the charge, such as custody at an arrest or a program in place of a conviction. Where nobody knows how the charge ended, such a card does not wait for a conviction.

Other keys say how the counts of one case work on each other:

- `yieldsTo`: the rule is left out when another count surely brings one of the rules it names. A Review rule also gives way to a named rule that is only Depends.
- `beside` with `insteadOf`: the rule speaks only when another count fits `beside`, and then it takes the place of the rules it names.
- `total`: the rule also speaks when the counts’ maximums together come to more than this many months.
- `stacks`: a license suspension that comes once for each conviction, even from one crash.

Within one subject, the rules stand in the file from the gravest to the lightest. When two charges bring rules of the same standing, the first one in the file speaks for the area. A test checks the order for license suspensions, registration and military service.

## Run it

It was built with Node 24.

```
npm ci
node tools/reader-files.mjs fetch https://madsen-spec.github.io/sentencing-app-prototype/v2/app/reader/   # the files of the readers, about 119 MB, each compared with reader/lock.json
npm run dev              # the app in a browser, at http://localhost:4178
npm run check            # rule format and unit tests
npm run test:ui          # the main flows, then the main screens, in WebKit and Chromium
node tests/reader/form.mjs    # the intake form with its real reader, after a build
node tests/reader/ui.mjs      # the scan of a complaint, the same way
npm run test:native      # the built app behind the phone plugins' own bridge scripts
npm run build:web        # the web version, into dist-web/
npm run test:site        # the web version, the test site around it (dist-site/), and its tests
npm run build && npx cap sync   # copies the app into ios/ and android/
node tools/rules.mjs lines 18:2702   # charge lines under a citation
```

Without the files of the readers the app builds all the same, and shows no way into them. `reader/README.md` says what they are.

The browser tests need Playwright’s browsers once: `npx playwright install webkit chromium`.

## Layout

| Path | Contents |
| --- | --- |
| `src/app/` | Screens, store, reports, search |
| `src/engine/` | The calculator modules (`.js`), and the app’s own beside them (`.mjs`) |
| `src/reader/`, `reader/` | The two readers, and the list of their files |
| `rules/`, `content/` | The rules, the client sentences, the guide, the elements of each offense |
| `statutes/` | The full text of the statutes |
| `src/data/` | The listing and the matrix |
| `tests/` | Unit tests, interface tests, phone bridge tests |
| `tools/` | Checks and builders |
| `web/` | The web version and the test site around it |
| `ios/`, `android/` | The Xcode and Android Studio projects. No phone was part of the tests |

## License

No license is given. The code is public so that it can be read and assessed. The parts written by others keep their own licenses: https://madsen-spec.github.io/sentencing-app-prototype/v2/THIRD-PARTY-NOTICES.txt

Findings are welcome from anyone who was sent this link. Please use “Report an issue” in the app, or send them to the person who sent you the link.

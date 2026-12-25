# Colloquy: overview for a reviewer

This page describes a test version of an app and asks for a critical review of it. It is for a person who wants the facts before trying the app, and for an AI tool that reads pages more easily than it runs them. The figures, screens, examples and rules in these pages were printed by the app’s own code, version {{version}}, so they match what the app shows.

**Status: draft.** An AI tool drafted the rules, the wording and the code. No attorney has approved the rules or the wording. “Colloquy” is a working name. Every case in these pages is made up. Nothing here is legal advice or an official calculator, and nothing here comes from a court or government office. Do not use it in a real case.

## Where everything is

| What | Address | What it is good for |
| --- | --- | --- |
| The app | [app](@/app/) | Trying it. It needs JavaScript. There is no sign-in |
| Screens | [review/screens](@/review/screens/) | The main screens: a picture and how to reach each one. The phone screens also have the text a screen reader is given |
| Worked examples | [review/cases](@/review/cases/) | {{cases}} made-up cases, each with every figure, note and consequence the app gives, and what to check |
| Rules | [review/rules](@/review/rules/) | All {{rules}} rules on what follows a conviction, word for word, with their sources. A rule that several boards share is printed once |
| Rules to check first | [review/rules/check](@/review/rules/check/) | A short list of rules, for a reader who can check only some of them |
| Listing | [review/offenses-draft.csv](@/review/offenses-draft.csv) | All {{lines}} charge lines: grade, score, maximum, fine, mandatory minimum and the range at each prior record score. The codes are explained below this table |
| Code | [code](@/code/) | The app’s source files as plain text |
| Sample reports | [Short report](@/samples/short-report.pdf), [Full report](@/samples/full-report.pdf), [Client summary](@/samples/client-summary.pdf) | The three PDFs the app makes, for one made-up case: aggravated assault, a second DUI and retail theft, with a prior record score of 1. That case is not among the screens or the worked examples |
| Start page | [start page](@/) | What a human tester is asked to do |

**Codes in the listing.** A range is in months. P is probation. RS is restorative sanctions. (RC) after a range means that an eligible person may serve the same time on probation with restrictive conditions. RC after a slash means months of restrictive conditions during probation. 24-<30 means 24 to under 30. SL is the statutory limit. LWOP is life without parole. A plus sign means at least. Where days (d), hours (h) or years (y) appear, months are written mo.

Each page under review/ and code/ also exists as plain text, at the same address with index.txt at the end. This page is [index.txt](@/review/index.txt). If your tool shows a page without its links, {{address}}llms.txt writes out the address of every review page, and {{address}}code/index.txt writes out the address of every code file.

## What the app is for

Colloquy is meant to be one app for iPhone, iPad and Android, for a lawyer in criminal court. It should:

- be quick enough to use in court, and deep enough to prepare a case and advise a client;
- give the guideline range, the statutory maximum, any mandatory minimum and the fine;
- say what a conviction does beyond the sentence, such as firearm bans, license suspension, professional licenses and immigration;
- put all of it in a report;
- be easy for a lawyer, and perhaps useful to a judge;
- look finished, and be easy to read and use.

This web version runs the same code as the phone app. The iPhone and Android projects exist, but the app has not yet been installed on a phone.

## What it covers

- Pennsylvania felonies and misdemeanors on the Commission on Sentencing’s offense listing, for offenses on or after January 1, 2024, under the 8th Edition guidelines, 204 Pa. Code ch. 303a.
- The listing includes the Commission’s corrections through June 12, 2025. The published Code still prints some of those lines the old way, so a line here can differ from the Code on purpose. The app says so on the charge, and two columns of the listing show both versions.
- Two lines of the published Code are left out. They are a first and a later offense of retail sale of a product containing ephedrine, 35 P.S. § 780-113(a)(40). The Commission’s corrections take them off the listing.
- The listing also has lines from two other Commission lists: newly enacted offenses, dated September 22, 2026, and a reference list of offenses with an omnibus score. The Commission says that neither list should be used in official court communications, and the app says so on each of those lines.
- The Commission documents that were used are named at the top of [src/data/offenses.json](@/code/src/data/offenses.json.txt).
- Not covered: summary offenses, juvenile cases, federal and out-of-state charges, and offenses before 2024.
- The app does not decide whether offenses merge, does not recommend a sentence and does not predict what a judge will do.
- Pennsylvania acts of 2026 were read through No. 119, dated November 23, 2026. A later act is not in the app. These pages do not list the acts that were read.
- The sources cited for the rules were opened and read while the rules were drafted, nearly all of them on or before {{checked}}. [The rules index](@/review/rules/) states any exceptions, and says what each area leaves out. The app has the same list under Guide, Sources and limits.

## How to review it

1. **If you can run a web page,** open [the app](@/app/) and do the tasks on [the start page](@/#try). Then read on.
2. **If you cannot,** read [the screens](@/review/screens/) in order. They follow one case from the first search through a plea colloquy and an offer, then show the Matrix and the Guide. Then read one worked example from start to finish. [Three counts](@/review/cases/three-counts/) shows the most.
3. **To check the law,** start with [the rules to check first](@/review/rules/check/) and with examples from the table below. Open the official source for each figure or rule and compare it digit by digit. Each example page says what to check, and where.
4. **To review the code,** start with the map below, then [the code index](@/code/).

Some sources are hard to open. The official sentencing matrix, 204 Pa. Code § 303a.14, is a picture. [The screens page](@/review/screens/#matrix) has the app’s copy of it as text. If you cannot see pictures, say so, and do not judge the ranges. Some official sites turn away automated readers. Beside each link to the federal regulations, the rule pages give the address of an unofficial copy. If a source does not open, say so. Do not fill the gap from memory.

## How the app decides

1. **The line.** A search finds a line in the listing. A line has a statute, a description, a grade, an offense gravity score and a prior offense group. The search also reads courthouse shorthand, amounts and blood alcohol numbers.
2. **The score.** Facts can change the gravity score: an attempt, solicitation or conspiracy; a deadly weapon; a school zone; a family or household member; a criminal gang. The app offers only the facts that 204 Pa. Code § 303a.3 allows for that line, and says what each one adds. Factors that belong to one offense, such as those for burglary, arson and terroristic threats, are described on the charge but not added to the score.
3. **The range.** The matrix in 204 Pa. Code § 303a.14 gives the standard range at the prior record score, from 0 to 4. The aggravated and mitigated ranges depend on the sentence level.
4. **The limits.** The range is held to what the law allows. The minimum may not pass half of the maximum, 42 Pa.C.S. § 9756(b)(1). One line is an exception: the five-year mandatory minimum in 18 Pa.C.S. § 6121(c) is longer than half of that charge’s seven-year maximum. Probation may not run past the maximum, § 9754(a). A mandatory minimum controls over a lower range, 204 Pa. Code §§ 303a.3(c)(1) and 303a.6(d)(5). When a limit changes the range, the charge says so.
5. **The maximum and the fine** come from the grade, or from the offense’s own statute where it sets its own. **A mandatory minimum** comes from the offense’s own statute or from the Sentencing Code, such as 42 Pa.C.S. §§ 9714, 9717, 9718 and 9718.2. When a figure turns on a fact the line does not state, such as the victim’s age, the app names the fact and does not guess.
6. **The consequences.** Each of the {{rules}} rules names the charges it reaches, for example by statute, grade, words in the description or length of the maximum. A few reach every charge, and a few speak only beside another count. A rule is marked **Applies** when the conviction alone triggers it, **Depends** when it turns on a fact, which the rule names, and **Review** when the law is unsettled, or the charge alone cannot answer the question. **None found** means the app has no rule. It does not mean there is no consequence.
7. **The case.** The app adds the terms of several charges two ways, concurrent and consecutive. It takes two DUI lines for the same offense number, such as two second-offense lines, to be one drive. It counts one of them and says so. The user can count both. Some rules replace or silence others when two charges stand in the same case.
8. **The person.** Answers under About the defendant add a section, For this defendant, above the full list. An answer can also turn a label from Depends to Applies. It never takes a rule away.
9. **The offer.** An offer is worked out the same way as the original charges, and the two are compared. The app says what ends, what stays and what is new. It lists separately what a plea to a different charge does not end by itself, such as a protection order.

The figures in steps 1 to 5 come mostly from the modules in src/engine. The rules in step 6 are in the rules folder.

## What is on each screen

{{screens}}

There are also three PDF reports. For the made-up case in the samples above, the short one has {{shortPages}} pages. The full one has {{fullPages}}, and prints every rule that the case brings, with its source and the relief from it. The client summary has {{clientPages}}, in plain words.

## The worked examples at a glance

Every figure below is the app’s answer. {{short}}

{{figures}}

What the app says in each area, at a glance:

{{areas}}

## The design

- **Structure.** Four tabs on a phone: Charges, Case, Matrix, Guide. On a wide screen the list and the charge stand side by side. Details open in a sheet over the page, so you can go back to the same place.
- **Hierarchy.** One figure leads each charge: the standard range, in large type. Everything else is smaller and in the same order every time.
- **Color.** One green accent marks the guideline range and what can be pressed. Red, amber and blue mark Applies, Depends and Review, always with the word beside them. Red also marks a mandatory minimum and a button that removes something, and amber marks a warning such as the test notice.
- **Type.** The system typeface on Apple devices, and Public Sans everywhere else. Body text is 17 pixels at the default size. The phone app is written to follow the phone’s text size setting. In this web version, use Larger text in Guide, under Appearance.
- **Light and dark.** Both are designed. The app follows the device, or a choice in Guide.
- **Court view.** Large type, one charge to a page, with check marks for what has been covered on the record. The phone app is written to keep the screen awake. This web version does not, so the screen can go dark.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| bg | #f1f4f4 | #0b0f10 | Page |
| surface | #ffffff | #161c1d | Cards |
| ink | #111819 | #eef3f3 | Text |
| ink-2 | #4a5759 | #a8b5b7 | Second-line text |
| accent | #0e5c54 | #7bd0c1 | Range, buttons, links |
| yes | #96251f on #fae6e3 | #ffb4ab on #451c18 | Applies |
| dep | #6d4900 on #faeed3 | #f3cd80 on #3b2d0f | Depends |
| rev | #2f4c70 on #e3ebf5 | #b0cdee on #1c2e44 | Review |

## The code

It is a small Preact app built with Vite and wrapped for phones with Capacitor. There is no server. The rules are data, in JSON, and one file matches them to a charge.

| Read this | For |
| --- | --- |
| [src/app/model.js](@/code/src/app/model.js.txt) | What a screen or report says about a charge, a case and an offer |
| [src/engine/index.mjs](@/code/src/engine/index.mjs.txt) | How a charge is built and which parts of the calculator run on it |
| [src/engine/consequences.mjs](@/code/src/engine/consequences.mjs.txt) | How a conviction is matched to the rules. Its first comment defines a rule |
| [src/app/screens/Case.jsx](@/code/src/app/screens/Case.jsx.txt) | The largest screen |
| [src/app/report.js](@/code/src/app/report.js.txt) | The PDF reports |
| [src/app/store.js](@/code/src/app/store.js.txt) | What is saved, and how |

[The code index](@/code/) lists the source files, with the purpose and size of each.

## What has been tested, and what has not

Tested by programs:

- Every line of the listing at every prior record score: readable wording, and a range no higher than the maximum.
- The figures, the matching of rules, totals, offers, search and the plain-words summary.
- The layout of the reports, for sample cases and for 24 lines spread over the listing.
- What one conviction does to the sealing of another, against a second reading of the same statutes written separately, on 4,000 random cases of two to four counts.
- The main flows in WebKit, the engine on iPhone and iPad, and in Chromium, the engine on Android.
- The main screens in 14 combinations of seven screen sizes, light or dark, and text up to 236 percent, for words cut off or overlapping, contrast below 4.5 to 1 (3 to 1 for large text), buttons smaller than 44 pixels (24 for citations and text links), controls with no name, and headings out of order.

Not tested, or not done:

- No attorney has approved the rules or the wording.
- No citator was run, so a cited decision may have been limited or overruled since.
- No lawyer or judge has used it in court.
- It has been tested on a computer, in the browser software that iPhones, iPads and Android phones use. It has not been tested on a real phone or tablet.
- No outsider has reviewed its security. Saved cases stay on the device in ordinary app storage. The app does not encrypt them, and it asks for initials in place of names.

## Points the app leaves open on purpose

In the app, a note or a rule says that each of these is open or turns on a fact. The federal firearm ban is still marked Applies. A view on any of them, with authority, is worth more than general comments.

- Whether an attempt, solicitation or conspiracy carries the longer term that some statutes set beyond their grade. The app shows both figures where it matters.
- Whether the mandatory minimums in 42 Pa.C.S. § 9717 and 18 Pa.C.S. § 6314 can still be imposed after Alleyne and Hopkins.
- How far the federal firearm ban in 18 U.S.C. § 922(g)(1) reaches people whose crime shows no risk of violence, under the Third Circuit’s decisions.
- Whether a DUI adds its own license suspension to the one for homicide by vehicle while DUI.
- How a past ARD counts in a later DUI.

## Questions to answer

1. **First use.** Could a lawyer who has never seen the app find a charge and read the sentence in under 30 seconds? What would slow them down?
2. **In court.** Is Court view fast and legible enough to answer a judge’s question? What should be removed from it?
3. **The case.** Are the totals right, and is it clear which figure is which?
4. **The law.** Which figures or rules are wrong, out of date or overstated? Which consequences are missing that a careful Pennsylvania defense lawyer would expect?
5. **Honesty.** Does any screen say more than the law supports? Are Applies, Depends and Review used correctly? Is it clear enough that this is a draft?
6. **The client summary.** Is it plain, accurate and kind? Could it lead a client to a wrong decision?
7. **The amount.** Does the app show too much? What could go one level down?
8. **The design.** Are the order, spacing, type, color and movement clear and consistent? What looks unfinished?
9. **Access.** What would fail a person using VoiceOver, large text or one hand?
10. **The code.** Is it correct, clear and safe to change? Where would a change in the law be hard to make, and what is not tested that should be?
11. **What is missing.** What would a lawyer still have to look up somewhere else?

## How to report

For each finding give the place (a screen, a rule id, an example or a file), what is wrong, the exact words or figure it should have, your source, how serious it is and how sure you are. Then:

- separate what you checked in a primary source from what you suspect, and link the source;
- say which pages you opened and which you could not open;
- rank the findings, with anything that could mislead a lawyer, a client or a judge first;
- say plainly if you did not run the app.

Praise is not needed. The point of the review is to find what is wrong before anyone relies on it.

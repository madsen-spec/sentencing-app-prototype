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
| Statutes and elements | [elements of Title 18](@/code/content/elements/18.json.txt), [text of Title 18](@/code/statutes/18.json.txt) | What the window behind each charge shows, as data. [The code index](@/code/) has the files for the other titles |
| Code | [code](@/code/) | The app’s source files as plain text |
| Sample reports | [Short report](@/samples/short-report.pdf), [Full report](@/samples/full-report.pdf), [Client summary](@/samples/client-summary.pdf) | The three PDFs the app makes, for one made-up case: aggravated assault, a second DUI and retail theft, with a prior record score of 1. That case is not among the screens or the worked examples |
| Made-up papers | [Complaint](@/samples/made-up-complaint.pdf), [filled intake form](@/samples/made-up-intake-form.pdf) | Trying the two readers without a real paper. The empty form is in the app |
| Start page | [start page](@/) | What a human tester is asked to do |

**Codes in the listing.** A range is in months. P is probation. RS is restorative sanctions. (RC) after a range means that an eligible person may serve the same time on probation with restrictive conditions. RC after a slash means months of restrictive conditions during probation. 24-<30 means 24 to under 30. SL is the statutory limit. LWOP is life without parole. A plus sign means at least. A number without a unit means months. Where a range uses days, hours or years, the word stands beside the number.

Each page under review/ and code/ also exists as plain text, at the same address with index.txt at the end. This page is [index.txt](@/review/index.txt). If your tool shows a page without its links, {{address}}llms.txt writes out the address of every review page, and {{address}}code/index.txt writes out the address of every code file.

## What the app is for

Colloquy is meant to be one app for iPhone, iPad and Android, for a lawyer in criminal court. It should:

- be quick enough to use in court, and deep enough to prepare a case and advise a client;
- give the guideline range, the statutory maximum, any mandatory minimum and the fine;
- show the statute behind each charge, and what has to be proved, element by element;
- say what a conviction does beyond the sentence, such as firearm bans, license suspension, professional licenses and immigration;
- take the charges from a complaint or from an intake form, once a person has checked them against the page;
- put all of it in a report;
- be easy for a lawyer, and perhaps useful to a judge;
- look finished, and be easy to read and use.

This web version runs the same code as the phone app. The iPhone and Android projects exist, but no phone was part of the tests, and there is no app to install yet.

## What it covers

- Pennsylvania felonies and misdemeanors on the Commission on Sentencing’s offense listing, for offenses on or after January 1, 2024, under the 8th Edition guidelines, 204 Pa. Code ch. 303a.
- The listing includes the Commission’s corrections through June 12, 2025. The published Code still prints some of those lines the old way, so a line here can differ from the Code on purpose. The app says so on the charge, and two columns of the listing show both versions. On 36 lines the two differ in the gravity score alone. There the app shows both ranges, and the ranges in the listing follow the correction.
- Two lines of the published Code are left out. They are a first and a later offense of retail sale of a product containing ephedrine, 35 P.S. § 780-113(a)(40). The Commission’s corrections take them off the listing.
- The listing also has lines from two other Commission lists: newly enacted offenses, dated September 22, 2026, and a reference list of offenses with an omnibus score. The Commission says that neither list should be used in official court communications, and the app says so on each of those lines.
- The Commission documents that were used are named at the top of [src/data/offenses.json](@/code/src/data/offenses.json.txt).
- The app has a few entries of its own for offenses that are not on the listing: a willful failure to give the 72-hour notice in 23 Pa.C.S. § 6344.3, Medicaid provider fraud in 62 P.S. § 1407, contempt of a protection order, unlawful towing in 18 Pa.C.S. § 7332, promoting prostitution by compulsion or with a person in the defendant’s family or care in 18 Pa.C.S. § 3027(a)(5) to (9), and some summary offenses (harassment, a first retail theft under $150, disorderly conduct, underage alcohol, careless and reckless driving, an open container, driving while suspended). A score on one of these is the default for an unlisted offense and is marked provisional. Summary offenses and contempt have no guideline range. Towing has its fines alone, because the statute names no grade and no jail term.
- Each charge line opens the full text of its statute and a breakdown of the offense into its elements: {{breakdowns}} breakdowns and {{sections}} sections, copied on December 30, 2026 from the General Assembly’s site. The breakdowns are drafts by an AI tool.
- Not covered: all other summary offenses, juvenile cases, federal and out-of-state charges, and offenses before 2024.
- The app does not decide whether offenses merge, does not recommend a sentence and does not predict what a judge will do. Where DUI counts may come from one drive, it asks, and shows the totals both ways until that is answered. After that it leads with one result and shows the other beside it, and a person has to confirm which one holds.
- Pennsylvania acts of 2026 were read through No. 119, dated November 23, 2026. A later act is not in the app. These pages do not list the acts that were read.
- The sources cited for the rules were opened and read while the rules were drafted, nearly all of them on or before {{checked}}. [The rules index](@/review/rules/) states any exceptions, and says what each area leaves out. The app has the same list under Guide, Sources and limits.

## What changed since 0.4.2

0.4.2 stood at this address from the morning of December 30, 2026 until January 2, 2027. This version shows other figures in some cases, so look again at any case that you worked out in an earlier one. A case kept in an earlier version opens here, and nothing in it is lost. If a figure, a total or the list of consequences in it changed, a window named “The rules have changed” opens, and Case keeps the button “See what changed.” The window puts the earlier results beside the new ones. Where the day entered for an offense cannot be right, it names the charge and does not show the earlier figures and totals that rest on that day. A changed rule it may only mention. Until you choose “Use new results,” the app makes no report of that case and does not open Court view. The earlier results stay with the case. New wording, or a new warning about a day or a passenger, opens no window. Nor do two changes named below, if nothing else changed: the length of the license suspension for a single DUI, and the two terms of probation that the client reads for a second retail theft. “Facts checked against the record” turns itself off, so that a person looks again.

If you used an earlier version in this browser, open the app once with a connection. Then close every window of the app and of the [start page](@/), which shows the app beside the text on a wide screen, and open the app again. Until then a reload with a slow or missing connection can bring the earlier version back, with its figures. For a case that you used in 0.4.3, the earlier version can then open the window “The rules have changed” and call its own older figures the new ones. Choose “Not now” there. The files of the two readers are the same as in 0.4.2. A browser that kept those of 0.4.1 or an earlier version loads them once more, about 119 MB for a complaint and 23 MB for the form.

The charge lines, the rules on consequences, the statutes and the breakdowns are the same as in 0.4.2. What changed is what the app makes of them, and what it says about three dates on which the law changes. No attorney has read these changes.

New:

- **Questions about a refused test.** On a line for a refused test in a driving DUI, the app asks which test was refused, and whether the refusal is admitted, found or disputed.
- **A disputed earlier conviction.** An earlier crime of violence, or an earlier listed sexual offense, can be marked as disputed where it is open whether it came from a separate criminal transaction.
- **Dates from the interview.** Dates on the intake form that 0.4.2 left out of the case, such as a deadline or the next event, now stand on Case in one row, as reminders that nobody has confirmed. Each can be confirmed, corrected, left out or removed. The app counts no deadline from them and sets no alarm, and they are in no report and not in Court view. Only an arrest that a person confirms starts a deadline.

Figures and results that can differ from 0.4.2. The examples are for a prior record score of 1, unless they name another.

- **A refused test, 75 Pa.C.S. § 3802.** 0.4.2 always showed the penalty of § 3804(c): at least 72 hours, 90 days or one year in jail, by the number of the offense. Now those figures stand without a condition only where the refusal of a breath test, or of a blood test under a valid warrant, is admitted or found. While that is open or disputed, and where the test had another legal basis, they read “if § 3804(c) applies” and name what is missing. Beside them stands the result without § 3804(c): 6 months of probation and a fine of $300 for a first offense, at least 5 days and $300 to $2,500 for a second. The guideline range has the same condition. Without § 3804(c), a second offense has a range of 1 to 3 months and a maximum of 6 months. Some consequences move from Applies to Depends, such as the federal gun ban on a second offense. After a blood test without a warrant the general penalty leads. With an accident that injured somebody it is at least 48 hours and $500 to $5,000 on a first offense, at least 30 days and $750 to $5,000 on a second, and more on a later one. On a later offense the grade, the maximum and the score then stay as charged, and the app marks what is open. While the penalty is open, the client reads “Not settled yet” and no range.
- **Two printed scores.** On 36 lines the published Code and the Commission’s correction print different gravity scores: 33 for boating under the influence, two for drugs under 35 P.S. § 780-113(a)(11) and (19), and one for DUI. 0.4.2 showed the range of the correction, with a note. Now the pages for the lawyer and the totals show both ranges, “Commission correction” first and “With the printed Code” beside it, and say that neither is adopted. For § 780-113(a)(11) that is 1 to 4 months and 2 to 5 months. The client reads no range for that charge and no total range.
- **An offense dated after its own plea or sentence.** 0.4.2 kept its figures, with a warning at most. Now a charge whose offense is dated after its plea hearing, plea, verdict or sentence has no figures and no list of consequences, until a day is corrected or you name the charge that the day was for. The other charges are still worked out, but without that one. So a result that turned on it can change, such as whether probation with restrictive conditions is possible. Where a later day of the same kind is entered too, and the earlier one can have been for another charge with an earlier offense, the figures stay and the app asks which charge it was for. An offense dated after the arrest keeps its figures and its warning, as before.
- **No day of the offense.** If the plea hearing, the plea, the verdict or the sentence came before the first day that the figures cover, which is January 1, 2024 for most lines, a charge without a day now has no figures. The same goes for a DUI line that no possible day fits, such as a second offense whose only earlier DUI is from 2012. 0.4.2 showed figures in both cases.
- **A minor in the car.** If you answer that nobody in the car was under 18, a DUI line for a minor in the car now has no figures until one of the two is corrected. 0.4.2 showed them. Its list of consequences stays, and much of it moves from Applies to Depends.
- **Two or more earlier crimes of violence.** Where two or more counts of the case are listed in 42 Pa.C.S. § 9714 and can have come from one criminal episode, the total of the minimum terms, one after another, was “25 years.” Now it is “25 years or more,” because the minimum on the other counts is open.
- **A disputed earlier conviction.** 0.4.2 had no way to say so and showed the 25 years. With the new mark the result reads “Held back until the dispute is resolved.” The ordinary range and maximum stay, with a warning that they may be too low.
- **“Or more.”** A total for sentences at the same time no longer says “or more” only because of a short count with an open end. For arson endangering property and a first DUI of a driver under 21, at a score of 0, “3 to 6 months or more” became “3 to 6 months.”
- **Promoting prostitution, 18 Pa.C.S. § 3027(a)(5) to (9).** With compulsion and a family relationship that is admitted or agreed, 0.4.2 led with a gravity score of 11 and 8 to 11 months. Now a score of 9 and 4 to 7 months lead, and the higher range stands beside them, for a separate finding by the court. The same goes for a relationship that the court found, until your answers show that the finding did not set the grade. The prior offense group reads 3 in place of “2 or 3, open.”
- **Firearms, 18 Pa.C.S. § 6105(a)(1).** If you answer that the score you entered still counts the conviction that raised the charge, the range without that conviction now leads, and the score as entered stands beside it. In 0.4.2 the score as entered led, for the client too. Now the client reads “Not settled yet” and no range. If you answer that the score leaves out the conviction behind the ban, a second range that counts it now stands beside the first. At an entered score of 4 neither answer changes a range.
- **License suspension.** For some DUI lines the line for Driving named one length where two are possible. Now it reads, for example, “12 or 18-month license suspension, depending on what is still open.” Where two DUI counts come from one drive, the possible second suspension no longer depends on which count was entered first.
- **A commercial vehicle.** On a DUI line for a commercial vehicle, the answer that the person was not a commercial driver took the loss of the commercial license off the list. Now it stays under Depends, and the app says that the answer and the line do not fit.
- **Two windows.** If two windows changed one case in different ways, 0.4.2 went on showing the figures of the one that was saved first. Now each figure that the choice can change waits until you choose.

Notices, reports and the client summary:

- **No client summary without a day.** The client summary now waits until every charge, as filed and in the offer, has a day of the offense. A charge that was withdrawn needs none. The two reports for the lawyer are made as before.
- **What a missing day assumes.** “Assumes an offense on or after January 1, 2024” now stands beside the figures on every page for the lawyer. A result that comes from a later law names the first day of that law.
- **Days to check.** The app now warns where a plea hearing, a plea or a verdict is dated after the sentence, and where the day of an arrest, a plea or a verdict is not on the calendar, such as September 31. The figures stay. The client reads it in plain words: on page one for a day that does not exist, and at a deadline that runs from a day after the sentence.
- **A passenger under 18.** If one is entered on a DUI line that names no minor, the figures stay. Now Case and the reports say that it is open whether the line fits, and the client reads that a passenger under 18 can raise the numbers.
- **An open DUI history.** While an earlier DUI matter is open, the client reads “DUI, treated as a second offense, not confirmed yet,” and Court view says “History open.”
- **A score worked out in the app.** Where nobody answered them, two points now read “not verified”: the express finding for juvenile adjudications, and the lapse of earlier convictions.
- **Deadlines without an hour.** Where only the day of an arrest or a conviction is known, every page names the same last day, “at the latest (hour not entered).” Court view in 0.4.2 could name an earlier one.
- **Dates on which the law changes.** For police animals the app names December 26 or December 28, 2026. For the ignition interlock it names November 20, 2027 alone. For a contempt complaint in Northampton County it says that the local order is in use now, and that a statewide rule points to January 25, 2027.
- **Two DUI counts of one drive.** For counts under § 3802(a)(1) and (c) one sentence still leads. The lawyer now reads “Confirm that they merge,” and the client reads what follows if they do not.
- **A third or later DUI with a minor in the car.** On 22 lines the note now says that the statute sets the grade, and that the published Code still shows a misdemeanor. The figures did not change.
- **What the client reads.** “These figures do not say whether you will go to jail, or for how long” replaced “No figure tells you when you will go home.” For a second retail theft under $150 the client reads both terms of probation, such as “12 or 18 months,” where 0.4.2 named only the lower one. With an offer, page one says that a later page shows what the offer changes. The results for an earlier DUI stand on the page of the charge and no longer on page one.

Scan or Import Charges:

- **Outcomes below a charge.** An outcome that the page prints below a charge, in a sentence or in a list, such as “Withdrawn,” now brings a question before the charge goes into the case. 0.4.2 could miss it. “Held for Court” printed on two lines no longer counts as an ending.
- **Your answer stays with the charge.** If you say that such a charge is still open, the page of the charge keeps what the paper said and what you answered. If you say that the word was misread, it keeps only that a person corrected it. No report shows either.
- **Several counts in one row.** Each count keeps its own outcome, and “Take only the open count” leaves out the rest in one tap.
- **Scans and photos.** The page now says that only the lines of the charges were read, so a person has to look for an outcome that stands below them.
- **Two cases in one file.** Charges of papers whose numbers clearly differ cannot go in together until you say that they belong in one case. Where one docket number has two OTNs, or one OTN has two docket numbers of one court, the app asks once.
- **A newer paper of a saved case.** If a saved case has the same charges with the same day, the last step names it, so that the charges are not added twice.
- **Names.** A charge keeps the name that the paper gives it, such as “Complaint offense 1, count 1 of 2,” on every page and in the reports.
- **The steps.** Where exactly one line of the list fits a charge, it stands chosen, and a person still confirms the charge. A page without a charge can be confirmed only after it was opened, several of them together. The last step says what is missing and leads to it.

The screens:

- **What is still open.** Where an open question could bring another range, one line right under the range on the page of the charge names it and opens the question, also before the charge is added.
- **Court view.** The guideline range and the maximum lead each charge in one size, the range first. The totals start with the range too. The test version has one line at the top in place of two. Totals and back leads to the same charge again.
- **Case.** Less stands above the totals. “Concurrent” and “Consecutive” stand beside each figure. “Offense date” shows the day that the charges use, or “Entered by charge.”
- **The score.** The first score of a case applies at once. After a later change, “Undo” stays in the row of the score until the next one. Matrix says which score the case uses and leads back to the charge.
- **The offer.** When a charge leaves the offer, its row shows the first two figures that change, beside Undo. “Compare totals” begins with the number of figures and areas of consequences that change.
- **After private answers.** Case says how many answers were saved and leads to what they started. It does not name an answer.
- **Before a PDF.** “Check the PDF first” starts with links to the open points and the private answers.
- **Color.** What is due, overdue or to be checked today is plum. Red stays for what applies or is in force.
- **Smaller changes.** An added charge says whether it is counted. A report that is read on a phone names the column before each figure. The sheet on work with children starts with its question. After Clear, Delete and Undo, the focus for a keyboard or a screen reader lands on a sensible place.

## What changed since 0.4.1

0.4.1 stood at this address from the early morning of December 29, 2026 until December 30, before 0.4.2. This section says what 0.4.2 changed. Where this version changed it again, the section above says so.

New in 0.4.2:

- **Elements and full statute.** One new row on each charge opens a window with two views. Elements says what the Commonwealth has to prove, one line for each element, with the state of mind marked, and what sets the grade. Some offenses have notes on court decisions. Full statute has the whole section as the General Assembly prints it, and opens at the subsection that is charged. Every line of a breakdown leads to the words it rests on. After the first use it works with no connection.
- **Nothing you typed is lost without a question.** In 0.4.1 the cross, Cancel, Escape, a tap beside a sheet, a swipe and Back threw away what was typed there. Since 0.4.2 the app asks: Discard, Stay or Save.

Figures and results that could differ from 0.4.1:

- **The order of entry.** Where one repeat-offender term of 25 years could go on either of two counts, the lowest and the highest combined result stand side by side. In 0.4.1 the count with the shortest maximum got the term, and of equal ones the count that was entered first.
- **A court ruling on earlier convictions.** Once it is entered, the minimum that it brings, 10 or 25 years, stands as the mandatory minimum on every page. In 0.4.1 the charge still said there that it depends on the facts. Where the ruling also brings a longer maximum, such as “50 years or more,” that stands beside the ordinary one.
- **A DUI outside its line.** If the alcohol level entered does not fit the DUI line that was charged, that charge has no figure until you correct the level, choose another line, or answer that the record supports this one.
- **Three or more drives sentenced on one day.** The result can turn on which DUI comes first, and 0.4.1 worked out only the order of entry. Since 0.4.2 the app names the order behind each result. With three or four drives it shows the orders with the lowest and the highest maximum, mandatory jail term and range. With more it shows two orders. It says where another order can give other figures.
- **Days that cannot all be right.** If the days of an earlier case contradict each other, such as a sentence before the conviction, the app names them and treats them as not entered. A DUI whose level turns on that case shows no figure until they are corrected. In such a case 0.4.1 could tell the client that at least 90 days follow.
- **An earlier DUI.** A blank day of sentence no longer closes the question whether the earlier DUI lies within ten years, and an earlier homicide by vehicle while DUI that was left behind the answer No is no longer read. In both cases 0.4.1 could show no figure.
- **The score sheet and a DUI.** An earlier DUI on the sheet is left out of the score of a new DUI charge, and the other charges keep the full score, in whatever order you work. In 0.4.1 the order could give the DUI a score that was too high, or the other charges one that was too low. A score that was kept in a case of 0.4.1 or an earlier version stays as it was, so work it out again there.
- **The day of the offense.** A day that is still to come brings no figure, and the totals leave that charge out. 0.4.2 also named a missing day beside the figures in more places. Where the day lay after the arrest, the plea or the sentence, it kept the figures and asked you to check both days.
- **A merged charge that is graver.** If you mark a charge as merged although its grade, its maximum or its score is higher than that of the charge that stays, the app says so. For a higher grade or maximum it says that the totals may be too low. For a higher score alone it says that the totals do not use its range, and that it is open which range applies.
- **Repeat drug offenses.** At a prior record score of 1, 2 or 3, 63 lines under 35 P.S. § 780-115 also show one or two lower ranges, because it is open whether the earlier drug conviction that doubled the maximum also counts in the score.
- **Firearms, 18 Pa.C.S. § 6105.** After an earlier § 6105 conviction, the lower range without the conviction behind the ban also shows at a score of 4, and after you answer that the score already leaves out the conviction that raised the charge.
- **Promoting prostitution, 18 Pa.C.S. § 3027.** Where family points apply beside compulsion, or beside a person in the defendant’s family or care, two ranges show, because it is open whether those points count again. For a day before September 18, 2026 the section has no figure, whatever was answered. Here and in § 5902 the fine can reach twice a proven gain.
- **Registration.** Registration for life because of another conviction is no longer named where that conviction came after the offense.

Notices, reports and the client summary:

- **A notice that was given late.** Once the day of a 72-hour notice was entered, 0.4.1 could drop the notice from the client summary, even if it was late or its proof was missing. Since 0.4.2 it stays and says what to do. Until a plea or a verdict is entered, the app also says that one can start another 72 hours.
- **The report to a licensing board.** The row of each state board that you choose under About the defendant starts with the report that is due within 30 days.
- **A fact that nobody has confirmed.** A weapon, a school zone, a gang or a relationship without a source reads “if established,” with the range without it.
- **What the client reads.** “Longest sentence the law allows” became “Ordinary longest sentence” wherever the app shows a result with a longer one. Beside an offer, the client no longer gets the two ranges of a DUI after an earlier conviction under § 3802(h)(1), and reads that it is not settled which one applies. For an open score the client reads the usual range and the lowest one, with its condition.
- **Open points.** The preview before a PDF, Court view and the Matrix name more of the open facts that can change a figure. If a deadly weapon is only alleged, the app says what a finding by the court would add.

Scan or Import Charges:

- **An added count.** Where an information or a docket sheet lists one more count of an offense than the complaint, that count is a charge of its own, and a person checks it. 0.4.1 put it with the first count.
- **Outcomes.** If another page says “Withdrawn” or “Guilty” for a charge, the charge goes into the case only after a person says “It is still open.” Outcomes are noticed in more places, such as the list of dispositions on a Common Pleas docket sheet.
- **Several counts of one offense.** The app compares the act, the person, the number and the day that are printed around each count, and says so where a line can be either of two. This needs a PDF with its own text. In a photo or a scan it has only the rows.
- **Marks by hand.** Where something is drawn or written by hand at a charge, or over a line of the list, on a PDF with its own text, a person has to look before the page can be finished. Writing elsewhere on the page can go unnoticed. The app does not read the handwriting. In a photo or a scan it does not see such marks.
- **Missing and mixed pages.** The app names the pages of a paper that are not in the file. A page that belongs to two cases waits for a person.

## What changed since 0.4.0

0.4.0 stood at this address from the afternoon of December 28, 2026 until the next morning, before 0.4.1. No rule, figure or source changed from one to the other.

- **Each charge once.** One PDF can hold a complaint, a hearing notice and a docket sheet that print the same charges. 0.4.0 listed the same charge again for each paper, and in the end could add none of them. Since 0.4.1 a charge is listed once, and the pages that print it again are named beside it. Separate counts of one offense stay separate charges. Papers whose OTNs, or two docket numbers of one court, clearly differ stay apart. Where the app is not sure, it asks on that page.
- **Skip in one tap.** A charge, or all charges of a page that are not checked yet, can be skipped with no reason asked. A skipped charge can be taken back.
- **A docket sheet by itself.** It can be read without a complaint, which 0.4.0 refused. What it says about a charge, such as “Withdrawn” or “Held for Court,” is shown beside the charge.
- **Attempts and conspiracies.** An attempt, a solicitation or a conspiracy on the pages can now go into the case. Where the page gives only § 901, 902 or 903, a person says which offense stands behind it. 0.4.0 left these to be added by hand.
- **About the defendant.** The app asks “Is the person a U.S. citizen?” with Yes, No and Unsure. Unsure brings the immigration rules, as No does. An answer to the older question, “Not a U.S. citizen, or not sure,” still counts, and the app asks which of the two it was. The questions on the sheriff’s notice and on the custody form now say what each one means and what is due by it. The gun bans that come from the person stand in a list, each with its section.

## What changed since 0.3.0

0.3.0 stood at this address from the evening of December 27, 2026 until the next afternoon, before 0.4.0. No rule, figure or source changed from one to the other.

- **Simpler screens.** Each screen leads with the answer, what is still open and what to do next. The longer lists, explanations and sources stand behind buttons that say what they hold. Nothing was taken out. A search with many results asks one question first, and “Not known. Show all” skips it.
- **Scan or Import Charges.** The app reads the charges from photos or a PDF of a criminal complaint. The reader is Charge Reader 1.8.1. It shows every row beside the place on the page it came from. A person confirms or skips each row and its line, and only then do the charges go into a new or empty case, all at once. Undo takes them back.
- **Start from an intake form.** The app hands out an empty one-page form for a client interview. A filled one can be typed on a screen, or printed and written by hand, and read as a PDF, a photo or a scan. The app shows the answers in five sections beside the page. What it is not sure of has to be looked at before the section can be confirmed. A case then opens with the hearing dates, the charges, the prior record score as assumed, each yes or no about the person, such as citizenship, guns or a protection order, and what you choose on the last page. All of that is kept the way the case is and can show in a report. The name, contact details, earlier matters and notes do not go into the case. They stay beside it in the window, are not saved and not in a report, and are gone when the window closes or reloads. In this version other dates on the form go in as reminders.
- **How the readers work.** Both run inside the browser, and no page is sent anywhere. Their files come from this site the first time, about 119 MB for a complaint and 23 MB for the form, and then stay in the browser and work with no connection. Reading a complaint takes about 400 MB of memory, so a small or old phone can refuse.

## What changed since 0.2.1

0.2.1 stood at this address for some hours on December 27, 2026, before 0.3.0.

- **Report an issue.** A small flag stands on every screen, in every sheet and on the page after an error. It opens a form that names the screen, the version, the browser and system, and the size of the window and the text. It never names the case. “Keep and email” opens your own mail app with the report, and nothing is sent until you press Send there. The report can also stay on the device, or be shared by hand. The line of the open charge goes in only when you tick it. “Erase saved data” takes the reports out with the cases.
- **Small phones.** On the smallest screens the head of a sheet is lower, so more of the text fits under it.

## What changed since 0.2.0

0.2.0 stood at this address until December 27, 2026. Reviews of it on December 26, 2026, made with AI tools, found wrong results. If you tried 0.2.0, do not rely on what it showed. A case kept in 0.2.0 opens here, and the app names each figure that changed. Tests and comments in the code carry the numbers of those reviews, such as “D01,” and of wording that was chosen that day, such as “A02.” Neither means that an attorney approved anything. The reviews themselves are not among these pages.

- **A court ruling and a later answer.** In 0.2.0 a saved ruling still brought life in prison after the answer was changed to No, on the screen and in all three reports. Now the app names the conflict and gives no repeat-offender figure until it is settled.
- **A filed DUI and the history.** A line for a second or third offense that does not fit the earlier cases you entered shows no figure until the two agree.
- **Results that apply together.** Two established increases of one case give one total. A term after two earlier convictions reads “or more” and is one example, not a limit. Second-degree murder no longer reads as life without parole by itself.
- **Clocks.** A 72-hour notice closes only when the person who received it, the writing and the proof are entered. Nothing is called late until every possible hour would make it late.
- **The plea.** A mark on the list goes away when any fact behind it changes, such as citizenship, a license or a gun.
- **The score.** Weapon points no longer reach the theft of a firearm. A score of its own for one count asks for the reason.
- **The search.** It asks before it adds a retail theft or a DUI that could be more than one line. A subsection that can be read two ways shows both readings.
- **Dates.** An offense day that is not on the calendar brings no figure.
- **Erasing.** The app says that a case is erased only after it has looked again.
- **The reports.** Page one stands on its own. A report can be read as a page in the app.
- **New.** Summary harassment, underage alcohol, careless driving, open containers and unlawful towing, and several laws that start between December 2026 and November 2027.

## What changed since the first test version

The first test version, 0.1.1, is still at [its old address]({{first}}). A review of it on December 24, 2026, made with an AI tool, named 24 points. Tests and comments in the code carry its numbers, such as “item 9” and “B02.” The review itself is not among these pages. Cases kept in the first version do not carry over to this one.

- **Repeat offenders.** The 25-year and life terms of 42 Pa.C.S. § 9718.2 reach only the offenses that § 9799.14 lists, with its exceptions. For §§ 9714 and 9718.2 the app asks for the earlier convictions and their dates. A prior record score does not stand in for them.
- **One set of facts, one set of figures.** A minimum, a maximum and a range that stand together rest on the same facts. Where an age, an earlier conviction or a gain is open, each result stands beside the others with its own figures.
- **Do first.** Duties that can start at an arrest, a listing or a plea come first, each with its own clock. Two examples are the 72-hour notice in 23 Pa.C.S. § 6344.3 and the 24 hours for giving up guns after a domestic violence conviction.
- **The score.** Court view shows it and cannot change it. The first score of a case applies at once. A later change for the whole case names every charge it moves, before and after, and can be undone.
- **The plea.** The list of points to cover belongs to one side, its counts and terms, the hearing date, and the version of Pa.R.Crim.P. 590 in force on that date. The rule changed on January 1, 2027. A mark on the list does not show that a plea is valid.
- **The counts.** Each keeps the number it was filed under and has an outcome of its own.
- **Questions in place of notes.** The app asks for facts that raise the score of one offense, such as harm to an animal or a threat against a school. It also asks for the facts behind the rules on DUI treatment, guns, custody papers, protection orders, immigration, bank work and health care.
- **Dates.** {{changes}} dated changes in the law are in the app. Each goes by the event that counts, such as the offense, the plea or the sentence.
- **Keeping and erasing.** New work stays in its window until someone chooses Keep. Two windows cannot overwrite each other in silence. The app checks an erasure before it reports one.
- **The reports.** Page one holds the answer and what it rests on. Every page names the side and the version and says that it is a test. Before a PDF is made, the app shows what will be in it. The client summary can be saved here to look at, but not shared.

## What is wrong, open or unfinished in this version

No attorney has read what changed in this version, and many points of law wait for an attorney’s decision. Where one is open, the app is meant to say so or to show both results. A place where it does neither is worth a report.

Where the app leads with one of two open readings:

- **Two printed scores.** On the 36 lines where the published Code and the Commission’s correction print different gravity scores, the range of the correction stands first. The mitigated and aggravated ranges and the other results use the correction alone. The client reads no range, even where both scores give the same one.
- **A third or later DUI with a minor in the car.** On 22 lines the app takes the grade from the statute, a third-degree felony, with the prior offense group that follows from it and a gravity score of 9. The published Code still shows a misdemeanor. On four of these lines it also prints another score, 7 or 8, and the app says that its own is less certain than the grade.
- **A refused test.** After a blood test without a warrant, a later offense has the general minimum and fine, but the grade, the maximum and the score of the line as charged. What may be lower is marked open. The app does not ask who admitted the refusal or on what record. Beside such a test it does not ask about a lesser injury or damage to property. Only the lawyer reads then that § 3804(b) sets more. If two tests were refused, it asks you to answer for the breath test. The boating lines for a refused test do not ask these questions.
- **Two DUI counts of one drive.** For counts under § 3802(a)(1) and (c) the app leads with one sentence, and for (a)(1) and (d)(2) with separate ones. The other result stands beside it.
- **Promoting prostitution, 18 Pa.C.S. § 3027(a)(5) to (9).** Where compulsion or a person in the defendant’s family or care makes it a felony, the app uses prior offense group 3 and a gravity score of 9, and calls the score provisional. A bare Yes to compulsion is enough for the felony. The app asks for no finding.
- **Firearms, 18 Pa.C.S. § 6105.** If the score you entered still counts the conviction that raised the charge, the range without that conviction leads.
- **Repeat offenders.** Which of several counts carries a 25-year term is a question for an attorney, so the app shows the lowest and the highest result. What minimum the other counts then carry is open, and the totals use their ordinary range and maximum. Counts for which nobody entered whether they come from one episode are read as one episode. A dispute about an earlier conviction holds back the repeat-offender result alone.

Where figures stay although something is missing or does not fit:

- **No day of the offense.** The figures then assume an offense on or after January 1, 2024, or the days of the line itself. The app says so beside them. Only the client summary waits.
- **Days that need a check.** An offense dated after the arrest, a plea dated after the sentence, and a day of a plea or a sentence that is not on the calendar bring a warning and hold nothing back.
- **A DUI that may not fit its line.** With a passenger under 18 on a line without a minor, or with an earlier DUI matter that is still open, the figures stay, for the client too, with a warning.
- **The order of two DUI counts.** In a few combinations from one drive, something can still turn on which count was entered first. For a third offense with an accident under § 3802(a)(1) and a second under § 3802(c), at a score of 2, the totals name the other fine of $2,500 to $15,000 in only one of the two orders.
- **The line for Driving.** Where one of two DUI counts has no figures, because its number contradicts the earlier convictions entered, the line names only the suspension of the other count.
- **A charge that cannot be calculated beside one that was withdrawn.** If the only charge left has a day outside the app, such as one still to come, the list of consequences reads “None found.” The line about what an answer changed can say the same. That does not mean that the app looked at that charge.
- **A notice.** When exactly a 72-hour notice counts as given is not settled. The same goes for the first day of some new laws, where it falls on a weekend or a rule names another day.
- **A case kept in 0.4.1 or an earlier version.** In the window “The rules have changed,” some older totals do not say whether they are a minimum or a maximum.

What a client can misread in the client summary:

- **Jail.** “These figures do not say whether you will go to jail, or for how long” can stand directly above a minimum that the law requires, such as 72 hours or 90 days.
- **Only the lower of two results.** An earlier conviction that raised the charge may have to be left out of its prior record score. At a score of 2 or 3, and on nine lines at 4, two results are then possible: a lower one if nothing else counts in the score, and a higher one if other convictions do. The client reads only the lower one, with its condition. That is so on more than 600 lines. For a second DUI at the highest rate, at a score of 2, the client reads 3 to 6 months and not 4 to 7 months. There the lawyer’s pages name both. Where the lower result is only probation or restorative sanctions, Case and both reports leave out the higher one too, and only the page of the charge names it. That is so on 31 lines at a score of 2 and on 50 lines at 3. For a third or later retail theft at a score of 2, the reports give 24 months of probation for “PRS 0 or 1,” although a score of 1 brings 1 to 4 months.
- **A second retail theft under $150.** At a score of 3 the client reads “between 12 months and 24 months” of probation. At a score of 2 it is “12 or 18 months.”
- **A first DUI.** The summary still says “Longest sentence the law allows,” although an earlier DUI or a passenger under 18 can bring a longer one. The lawyer’s pages name both.
- **An accident.** If an accident that killed or seriously injured someone is entered on a DUI line without one, the page of the charge and the reports name the line to use. The client summary says nothing of it, and its figures stay.
- **An earlier DUI.** On a driving DUI, “not confirmed yet” stands beside the number of the offense while an earlier matter is open. On a line for a second or later offense it also stands there while nobody has answered about earlier matters. It does not stand on a line for a first offense that nobody has answered about, or where an earlier conviction was entered and nobody checked its record. The boating lines never have these words. Without an answer, the list of what the lawyer still has to check names the earlier matters for a second offense and on most lines for a third. It does not name them for a first offense or for a fourth or later one.

Known about the statutes and the elements:

- No attorney has approved any breakdown. A program compared each quoted passage with the statute. That shows that the words stand there, not that a breakdown is complete or right.
- 77 notes on court decisions stand under 171 offenses. No citator was used, and most of them, 61 of 77, link to copies on sites that are not a court’s own. The other breakdowns have none, which does not mean that there is no decision.
- Nine sections could be read only on the page of the whole title, not on their own page: 18 Pa.C.S. §§ 2806, 2810, 3018, 3019, 3218, 5560, 5561 and 6308.1, and 42 Pa.C.S. § 9712.
- Some charge lines do not fit the statute as it reads today, because the Commission’s listing is older. Section 5902(b) of Title 18, repealed on September 18, 2026, is one. The window then shows the older words, or says that the grade is not in the text. For eight older lines it has only today’s text, and says so.

Known about the two readers:

- They were tested with made-up papers alone, on a computer. The handwriting in those tests was drawn with a typeface that looks like handwriting. Nobody has tried a real complaint, a real hand or a phone’s camera. A reader can miss a row or read a wrong figure, and the check beside the page is there for that.
- Some ways to print an outcome are not noticed, for example “W/D Count 2,” “Counts withdrawn: 2, 4,” “Demurrer sustained as to Count 3,” or a heading with the withdrawn counts below it. Such a count can go in as open without a question. On a scan or a photo no outcome below a charge is read at all. So read the page itself.
- A charge that is only missing from an amended information brings no remark. A paper whose own pages carry one docket number and two OTNs brings no question. Where a number was read from a picture, as on a scan, a photo or the police form of a complaint, a docket number or an OTN that differs in only one or two figures can count as a misreading. The app then names both numbers, on the page and on the last step, but the charges of two cases can go in together, and an offense that both papers charge is listed once. If they are two cases, say so on that page.
- A case keeps no docket number and no OTN, so the app can only guess that a newer paper belongs to a saved case.

Known to be unfinished:

- On the smallest phones, and with type at twice its size, part of the range or the maximum in Court view can stand below the first screen, above all where the charge has a long name. On Case the range can stand there too.
- While two windows disagree about an entry, the sheets for days, earlier convictions and private answers still show the entry that was saved first as the chosen one. No figure rests on it.
- An arrest day that was confirmed from the intake form is not listed under “Dates and earlier convictions.”
- The PDFs have tags for headings, tables and reading order, and each report can be read as a page in the app. Nobody has tried either with a screen reader. Do not count them as accessible.
- There is no place yet for a dated list of the convictions behind the prior record score, for the waiver of a bar to restrictive probation, or for a date that is in dispute.
- On a tablet, the letter of the sentence level can touch the words in the widest cells of the matrix.

## How to review it

1. **If you can run a web page,** open [the app](@/app/) and do the tasks on [the start page](@/#try). Then read on.
2. **If you cannot,** read [the screens](@/review/screens/) in order. They follow one case from the first search through the window with the elements and the statute, a plea colloquy and an offer, then show the Matrix, the Guide and the two readers. Then read one worked example from start to finish. [Three counts](@/review/cases/three-counts/) shows the most.
3. **To check the law,** start with [the rules to check first](@/review/rules/check/) and with examples from the table below. Open the official source for each figure or rule and compare it digit by digit. Each example page says what to check, and where.
4. **To review the code,** start with the map below, then [the code index](@/code/).
5. **If you reviewed the first version,** go back to each point you raised then. Say whether it is repaired, repaired in part, or still there, and what you checked.

Some sources are hard to open. The official sentencing matrix, 204 Pa. Code § 303a.14, is a picture. [The screens page](@/review/screens/#matrix) has the app’s copy of it as text. If you cannot see pictures, say so, and do not judge the ranges. Some official sites turn away automated readers. Beside each link to the federal regulations, the rule pages give the address of an unofficial copy. If a source does not open, say so. Do not fill the gap from memory.

## How the app decides

1. **The line.** A search finds a line in the listing. A line has a statute, a description, a grade, an offense gravity score and a prior offense group. The search also reads courthouse shorthand, amounts and blood alcohol numbers.
2. **The score.** Facts can change the gravity score: an attempt, solicitation or conspiracy; a deadly weapon; a school zone; a family or household member; a criminal gang. The app offers only the facts that 204 Pa. Code § 303a.3 allows for that line, and says what each one adds. Some facts count for one offense only, such as harm to an animal in a burglary or a school as the target of a threat. The app asks about each of them beside the score. A yes adds the points once. An open question shows the result both ways.
3. **The range.** The matrix in 204 Pa. Code § 303a.14 gives the standard range at the prior record score, from 0 to 4. The aggravated and mitigated ranges depend on the sentence level. Where the published Code and the Commission’s correction print different gravity scores, the range for each of them stands on the lawyer’s pages.
4. **The limits.** The range is held to what the law allows. The minimum may not pass half of the maximum, 42 Pa.C.S. § 9756(b)(1). One line is an exception: the five-year mandatory minimum in 18 Pa.C.S. § 6121(c) is longer than half of that charge’s seven-year maximum. Probation may not run past the maximum, § 9754(a). A mandatory minimum controls over a lower range, 204 Pa. Code §§ 303a.3(c)(1) and 303a.6(d)(5). When a limit changes the range, the charge says so.
5. **The maximum and the fine** come from the grade, or from the offense’s own statute where it sets its own. **A mandatory minimum** comes from the offense’s own statute or from the Sentencing Code, such as 42 Pa.C.S. §§ 9714, 9717, 9718 and 9718.2. When a figure turns on a fact the line does not state, such as the victim’s age or an earlier conviction, the app names the fact and asks for it. Until it is known, the results stand side by side. Where certain facts or days of a charge contradict each other, the charge has no figures until one of them is corrected, and the totals leave it out. Examples are an offense after its own sentence and a DUI whose number does not fit the earlier convictions entered. In other cases the figures stay, with a warning, such as for a passenger under 18 on a DUI line without a minor. The cases that are known stand above, under “Where figures stay although something is missing or does not fit.”
6. **The consequences.** Each of the {{rules}} rules names the charges it reaches, for example by statute, grade, words in the description or length of the maximum. A few reach every charge, and a few speak only beside another count. A rule is marked **Applies** when the conviction alone triggers it, **Depends** when it turns on a fact, which the rule names, and **Review** when the law is unsettled, or the charge alone cannot answer the question. **None found** means the app has no rule. It does not mean there is no consequence.
7. **The case.** The app adds the terms of several charges two ways, concurrent and consecutive. Each count has an outcome: convicted or still open, merged for sentencing, withdrawn, acquitted or not known. The totals follow it, and a merged count keeps its consequences. Where DUI counts may come from one drive, the app asks, and shows the totals for one drive and for two until that is answered. Some rules replace or silence others when two charges stand in the same case.
8. **The person.** Answers under About the defendant add a section, For this defendant, above the full list. An answer can turn a label from Depends to Applies. It can also take a rule out. That rule then stands under Left out because of an answer, with the reason.
9. **The offer.** An offer is worked out the same way as the original charges, and the two are compared. The app says what ends, what stays and what is new. It lists separately what a plea to a different charge does not end by itself, such as a protection order.
10. **What is due.** Duties with a clock of their own stand above the figures, under Do first, while they press. The others stand below the figures, under What to do next. They are in [rules/duties.json](@/code/rules/duties.json.txt), and the dates on which the law changes are in [rules/changes.json](@/code/rules/changes.json.txt). In the app, Guide lists the dates under Dates and changes in the law.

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
- **Hierarchy.** One figure leads the page of each charge: the standard range, in large type. What is still open stands right under it. Everything else is smaller and in the same order every time. Only Court view gives the maximum the same size as the range.
- **Color.** One green accent marks what can be pressed, what is chosen, and the guideline range on the scale of terms. The large figure of the range has the color of the text. Red, amber and blue mark Applies, Depends and Review, always with the word beside them. Plum marks what is due, overdue or to be checked today. Red also marks a mandatory minimum, what is in force, a change in the law since the check, and a button that removes something. Amber marks a warning such as the test notice.
- **Type.** The system typeface on Apple devices, and Public Sans everywhere else. Body text is 17 pixels at the default size. The phone app is written to follow the phone’s text size setting. In this web version, use Larger text in Guide, under Appearance.
- **Light and dark.** Both are designed. The app follows the device, or a choice in Guide.
- **Court view.** Large type, one charge to a page, the range first, then the maximum. The totals come after the charges, or in one press from any of them. Check marks show what has been covered on the record. The screen stays awake meanwhile where the browser allows it.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| bg | #f1f4f4 | #0b0f10 | Page |
| surface | #ffffff | #161c1d | Cards |
| ink | #111819 | #eef3f3 | Text |
| ink-2 | #4a5759 | #a8b5b7 | Second-line text |
| accent | #0e5c54 | #7bd0c1 | Buttons, links, what is chosen, the range on the scale |
| yes | #96251f on #fae6e3 | #ffb4ab on #451c18 | Applies |
| dep | #6d4900 on #faeed3 | #f3cd80 on #3b2d0f | Depends |
| rev | #2f4c70 on #e3ebf5 | #b0cdee on #1c2e44 | Review |
| now | #7a1f7a | #e3a0e8 | Due, overdue, to be checked today |

## The code

It is a small Preact app built with Vite and wrapped for phones with Capacitor. There is no server. The rules are data, in JSON, and one file matches them to a charge.

| Read this | For |
| --- | --- |
| [src/app/model.js](@/code/src/app/model.js.txt) | What a screen or report says about a charge, a case and an offer |
| [src/engine/index.mjs](@/code/src/engine/index.mjs.txt) | How a charge is built and which parts of the calculator run on it |
| [src/engine/branches.mjs](@/code/src/engine/branches.mjs.txt) and [scenarios.mjs](@/code/src/engine/scenarios.mjs.txt) | The other results that an open fact leaves, for a charge and for the totals |
| [src/engine/refusal.mjs](@/code/src/engine/refusal.mjs.txt) and [sources.mjs](@/code/src/engine/sources.mjs.txt) | What a refused test brings by the answers about it, and the lines for which two official sources print two scores |
| [src/engine/consequences.mjs](@/code/src/engine/consequences.mjs.txt) | How a conviction is matched to the rules. Its first comment defines a rule |
| [src/engine/answers.mjs](@/code/src/engine/answers.mjs.txt) | What an answer in the app does to a rule that waits for it |
| [src/app/law/law.mjs](@/code/src/app/law/law.mjs.txt) and [LawSheet.jsx](@/code/src/app/law/LawSheet.jsx.txt) | How a citation finds its statute and its elements, and the window that shows them. The texts are in statutes/ and content/elements/ |
| [src/app/screens/Case.jsx](@/code/src/app/screens/Case.jsx.txt) | The screen of a whole case: its parts in order |
| [src/app/report.js](@/code/src/app/report.js.txt) | The PDF reports |
| [src/app/keeping.js](@/code/src/app/keeping.js.txt) | What stays in the window, what is kept on the device, and how it is erased |
| [src/app/merge.js](@/code/src/app/merge.js.txt) | What happens when two windows change one case |
| [src/app/misfit.js](@/code/src/app/misfit.js.txt) and [choice.js](@/code/src/app/choice.js.txt) | Which charges have no figures because an entry does not fit, and which figures wait while two windows disagree |
| [src/app/output.js](@/code/src/app/output.js.txt) | What the preview says before a PDF is made |
| [src/app/intake/decisions.mjs](@/code/src/app/intake/decisions.mjs.txt) | What a person has to confirm before a scanned row can become a charge |
| [src/app/form/answers.mjs](@/code/src/app/form/answers.mjs.txt) and [charges.mjs](@/code/src/app/form/charges.mjs.txt) | The answers of the intake form, and what of them may go into a case. [src/app/reminders.js](@/code/src/app/reminders.js.txt) has the dates that go in as reminders |
| [src/reader/client.js](@/code/src/reader/client.js.txt) and [form/read.mjs](@/code/src/reader/form/read.mjs.txt) | The two readers. [reader/README.md](@/code/reader/README.md.txt) says how they are built |

[The code index](@/code/) lists the source files, with the purpose and size of each.

## What has been tested, and what has not

Tested by programs:

- Every line of the listing at every prior record score: readable wording, and a range no higher than the maximum.
- The figures, the matching of rules, totals, offers, search and the plain-words summary.
- The app’s copy of the matrix, cell by cell, against a second copy typed from the printed one.
- This version beside 0.4.2: every line of the listing at every score, and 1,600 random made-up cases. Each difference in a figure, a total or a consequence was traced to one of the causes named above. This ran without a browser and compared figures and words, not screens.
- Points of the December 24, 2026 review, with figures worked out by hand from the statutes and the matrix, not copied from the app.
- Each quoted passage of the {{breakdowns}} breakdowns, letter by letter against the statute, and that every charge line leads to one.
- The layout of the reports, for sample cases and for 24 lines spread over the listing.
- What one conviction does to the sealing of another, against a second reading of the same statutes written separately, on 4,000 random cases of two to four counts.
- The main flows in WebKit, the engine on iPhone and iPad, and in Chromium, the engine on Android. That includes two windows open on one case, a browser that refuses to store or erase, and work with no connection. Two tests fail in both engines, as they did for 0.4.2: the place on the page can move when the row of scores closes. In WebKit two more fail, also as before: one for the place on the page when the type grows while the app is open, and the one for work with no connection, which stops at messages in the browser’s log.
- The phone version, with the phone’s own functions simulated.
- The two readers, with made-up papers as PDFs, scans and simulated photos. What Charge Reader finds in the form that runs in a browser was compared with what the original finds on a computer, file by file. That comparison ran outside a browser. In both browser engines, sample complaints were read from the first page to the case. So were PDFs that hold several papers of one case, or of two.
- The intake form from the page to the case, on six window sizes and with large type. Typed answers without a charge, with the keyboard alone. Reading a filled form with no connection after the first use, in Chromium.
- The main screens in 17 combinations of seven screen sizes, light or dark, and text up to 236 percent, for words cut off or overlapping, contrast below 4.5 to 1 (3 to 1 for large text), buttons smaller than 44 pixels (24 for citations and text links), controls with no name, and headings out of order.

Not tested, or not done:

- No attorney has approved the rules or the wording.
- No citator was run, so a cited decision may have been limited or overruled since.
- No lawyer or judge has used it in court.
- It has been tested on a computer, in the browser software that iPhones, iPads and Android phones use. It has not been tested on a real phone or tablet, with a phone’s camera or with real handwriting.
- No outsider has reviewed its security. New work stays in its window until someone chooses Keep. A case that is kept stays in the browser’s ordinary storage, without a password or encryption of its own, until it is erased or the browser drops it. The app asks for made-up facts only: no name, no initials, no docket number. The intake form has room for a name and contact details, because the finished app would need them. In this test they belong to a made-up person.

## Points the app leaves open on purpose

In the app, a note or a rule says that each of these is open or turns on a fact. The federal firearm ban is still marked Applies. A view on any of them, with authority, is worth more than general comments.

- Whether an attempt, solicitation or conspiracy carries the longer term that some statutes set beyond their grade. The app shows both figures where it matters.
- Whether the mandatory minimums in 42 Pa.C.S. § 9717 and 18 Pa.C.S. § 6314 can still be imposed after Alleyne and Hopkins.
- How far the federal firearm ban in 18 U.S.C. § 922(g)(1) reaches people whose crime shows no risk of violence, under the Third Circuit’s decisions.
- Which gravity score counts on the 36 lines where the published Code and the Commission’s correction print two.
- When a refused test brings the penalties of 75 Pa.C.S. § 3804(c), and what a later offense keeps of its grade and score where it does not.
- Whether a DUI adds its own license suspension to the one for homicide by vehicle while DUI.
- How a past ARD counts in a later DUI.
- Whether a jury must find the facts behind the longer repeat-offender terms in 42 Pa.C.S. §§ 9714 and 9718.2, after Erlinger v. United States, 602 U.S. 821 (2024).
- What minimum the other counts carry when one of them has a 25-year term under 42 Pa.C.S. § 9714.
- Which DUI counts from one drive merge for sentencing.
- Whether an earlier drug conviction that doubles the maximum under 35 P.S. § 780-115 also counts in the prior record score of the same charge.
- Which prior record score applies to a charge under 18 Pa.C.S. § 6105 whose ban or grade rests on an earlier conviction.
- Whether family points count beside compulsion in 18 Pa.C.S. § 3027, and which score and prior offense group apply there. The app uses a score of 9 and group 3 for now.
- On which day a new law starts when the day falls on a weekend.
- When three kinds of old cases can be sealed: a drug felony without a grade, a drug conviction with another offense beside it, and a first possession beside indecent exposure.

## Questions to answer

1. **First use.** Could a lawyer who has never seen the app find a charge and read the sentence in under 30 seconds? What would slow them down?
2. **In court.** Is Court view fast and legible enough to answer a judge’s question? What should be removed from it?
3. **The case.** Are the totals right, and is it clear which figure is which?
4. **The law.** Which figures or rules are wrong, out of date or overstated? Which consequences are missing that a careful Pennsylvania defense lawyer would expect?
5. **The elements.** Is each breakdown complete and right for the grade that is charged? Is it quick to find the words it rests on?
6. **Honesty.** Does any screen say more than the law supports? Are Applies, Depends and Review used correctly? Is it clear enough that this is a draft?
7. **The client summary.** Is it plain, accurate and kind? Could it lead a client to a wrong decision?
8. **The amount.** Does the app show too much? What could go one level down?
9. **The design.** Are the order, spacing, type, color and movement clear and consistent? What looks unfinished?
10. **Access.** What would fail a person using VoiceOver, large text or one hand?
11. **The code.** Is it correct, clear and safe to change? Where would a change in the law be hard to make, and what is not tested that should be?
12. **The readers.** Could anyone take a misread charge for a checked one? Is the check quick enough to be done with care?
13. **What is missing.** What would a lawyer still have to look up somewhere else?

## How to report

For each finding give the place (a screen, a rule id, an example or a file), what is wrong, the exact words or figure it should have, your source, how serious it is and how sure you are. Then:

- separate what you checked in a primary source from what you suspect, and link the source;
- say which pages you opened and which you could not open;
- rank the findings, with anything that could mislead a lawyer, a client or a judge first;
- say plainly if you did not run the app.

Praise is not needed. The point of the review is to find what is wrong before anyone relies on it.

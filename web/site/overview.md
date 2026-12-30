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

**Codes in the listing.** A range is in months. P is probation. RS is restorative sanctions. (RC) after a range means that an eligible person may serve the same time on probation with restrictive conditions. RC after a slash means months of restrictive conditions during probation. 24-<30 means 24 to under 30. SL is the statutory limit. LWOP is life without parole. A plus sign means at least. Where days (d), hours (h) or years (y) appear, months are written mo.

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
- The listing includes the Commission’s corrections through June 12, 2025. The published Code still prints some of those lines the old way, so a line here can differ from the Code on purpose. The app says so on the charge, and two columns of the listing show both versions.
- Two lines of the published Code are left out. They are a first and a later offense of retail sale of a product containing ephedrine, 35 P.S. § 780-113(a)(40). The Commission’s corrections take them off the listing.
- The listing also has lines from two other Commission lists: newly enacted offenses, dated September 22, 2026, and a reference list of offenses with an omnibus score. The Commission says that neither list should be used in official court communications, and the app says so on each of those lines.
- The Commission documents that were used are named at the top of [src/data/offenses.json](@/code/src/data/offenses.json.txt).
- The app has a few entries of its own for offenses that are not on the listing: a willful failure to give the 72-hour notice in 23 Pa.C.S. § 6344.3, Medicaid provider fraud in 62 P.S. § 1407, contempt of a protection order, unlawful towing in 18 Pa.C.S. § 7332, promoting prostitution by compulsion or with a person in the defendant’s family or care in 18 Pa.C.S. § 3027(a)(5) to (9), and some summary offenses (harassment, a first retail theft under $150, disorderly conduct, underage alcohol, careless and reckless driving, an open container, driving while suspended). A score on one of these is the default for an unlisted offense and is marked provisional. Summary offenses and contempt have no guideline range. Towing has its fines alone, because the statute names no grade and no jail term.
- Each charge line opens the full text of its statute and a breakdown of the offense into its elements: {{breakdowns}} breakdowns and {{sections}} sections, copied on December 30, 2026 from the General Assembly’s site. The breakdowns are drafts by an AI tool.
- Not covered: all other summary offenses, juvenile cases, federal and out-of-state charges, and offenses before 2024.
- The app does not decide whether offenses merge, does not recommend a sentence and does not predict what a judge will do. Where DUI counts may come from one drive, it asks, and shows the totals both ways until that is answered.
- Pennsylvania acts of 2026 were read through No. 119, dated November 23, 2026. A later act is not in the app. These pages do not list the acts that were read.
- The sources cited for the rules were opened and read while the rules were drafted, nearly all of them on or before {{checked}}. [The rules index](@/review/rules/) states any exceptions, and says what each area leaves out. The app has the same list under Guide, Sources and limits.

## What changed since 0.4.1

0.4.1 stood at this address from the early morning of December 29, 2026 until December 30. Unlike 0.3.0, 0.4.0 and 0.4.1, this version shows other figures in some cases, so look again at any case that you worked out in an earlier one. A case kept in an earlier version opens here, and nothing in it is lost. If a figure or a rule in it changed, a window named “The rules have changed” opens. It shows each changed figure before and now. A changed rule it may only mention. Until you accept the new results, the app makes no report of that case and does not open Court view. A warning that is only new, such as one about a day or a late notice, stands on the pages and opens no window. The one exception is the warning that a merged charge is graver than the one that stays. “Facts checked against the record” turns itself off, so that a person looks again.

If you used an earlier version in this browser, open the app once with a connection, close every window of it, and open it again. Until then a reload with a slow or missing connection can bring the earlier version back, with its figures.

New:

- **Elements and full statute.** One new row on each charge opens a window with two views. Elements says what the Commonwealth has to prove, one line for each element, with the state of mind marked, and what sets the grade. Some offenses have notes on court decisions. Full statute has the whole section as the General Assembly prints it, and opens at the subsection that is charged. Every line of a breakdown leads to the words it rests on. After the first use it works with no connection.
- **Nothing you typed is lost without a question.** In 0.4.1 the cross, Cancel, Escape, a tap beside a sheet, a swipe and Back threw away what was typed there. Now the app asks: Discard, Stay or Save.

Figures and results that can differ from 0.4.1:

- **The order of entry.** Where one repeat-offender term of 25 years could go on either of two counts, the lowest and the highest combined result stand side by side. In 0.4.1 the count with the shortest maximum got the term, and of equal ones the count that was entered first.
- **A court ruling on earlier convictions.** Once it is entered, the minimum that it brings, 10 or 25 years, stands as the mandatory minimum on every page. In 0.4.1 the charge still said there that it depends on the facts. Where the ruling also brings a longer maximum, such as “50 years or more,” that stands beside the ordinary one.
- **A DUI outside its line.** If the alcohol level entered does not fit the DUI line that was charged, that charge has no figure until you correct the level, choose another line, or answer that the record supports this one.
- **Three or more drives sentenced on one day.** The result can turn on which DUI comes first, and 0.4.1 worked out only the order of entry. Now the app names the order behind each result. With three or four drives it shows the orders with the lowest and the highest maximum, mandatory jail term and range. With more it shows two orders. It says where another order can give other figures.
- **Days that cannot all be right.** If the days of an earlier case contradict each other, such as a sentence before the conviction, the app names them and treats them as not entered. A DUI whose level turns on that case shows no figure until they are corrected. In such a case 0.4.1 could tell the client that at least 90 days follow.
- **An earlier DUI.** A blank day of sentence no longer closes the question whether the earlier DUI lies within ten years, and an earlier homicide by vehicle while DUI that was left behind the answer No is no longer read. In both cases 0.4.1 could show no figure.
- **The score sheet and a DUI.** An earlier DUI on the sheet is left out of the score of a new DUI charge, and the other charges keep the full score, in whatever order you work. In 0.4.1 the order could give the DUI a score that was too high, or the other charges one that was too low. A score that was kept in an earlier case stays as it was, so work it out again there.
- **The day of the offense.** A day that is still to come brings no figure, and the totals leave that charge out. Where the day lies after the arrest, the plea or the sentence, the figures stay, and the app names both days and asks you to check them. A missing day is named beside the figures in more places, such as Court view.
- **A merged charge that is graver.** If you mark a charge as merged although its grade, its maximum or its score is higher than that of the charge that stays, the app says so. For a higher grade or maximum it says that the totals may be too low. For a higher score alone it says that the totals do not use its range, and that it is open which range applies.
- **Repeat drug offenses.** At a prior record score of 1, 2 or 3, 63 lines under 35 P.S. § 780-115 also show one or two lower ranges, because it is open whether the earlier drug conviction that doubled the maximum also counts in the score.
- **Firearms, 18 Pa.C.S. § 6105.** After an earlier § 6105 conviction, the lower range without the conviction behind the ban now also shows at a score of 4, and after you answer that the score already leaves out the conviction that raised the charge.
- **Promoting prostitution, 18 Pa.C.S. § 3027.** Where compulsion, or a person in the defendant’s family or care, makes it a felony, the prior offense group is marked open, 2 or 3. Where family points apply as well, two ranges show, because it is open whether those points count again. For a day before September 18, 2026 the section now has no figure, whatever was answered. Here and in § 5902 the fine can reach twice a proven gain.
- **Registration.** Registration for life because of another conviction is no longer named where that conviction came after the offense.

Notices, reports and the client summary:

- **A notice that was given late.** Once the day of a 72-hour notice was entered, 0.4.1 could drop the notice from the client summary, even if it was late or its proof was missing. Now it stays and says what to do. Until a plea or a verdict is entered, the app also says that one can start another 72 hours.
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
- **The reader files come over once more,** about 119 MB for a complaint and 23 MB for the form, also in a browser that kept those of 0.4.1. The reader is still Charge Reader 1.8.1.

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
- **Scan or Import Charges.** The app reads the charges from photos or a PDF of a criminal complaint. The reader is Charge Reader 1.8.1. It shows every row beside the place on the page it came from. A person confirms or skips each row and picks its line, and only then do the charges go into a new or empty case, all at once. Undo takes them back.
- **Start from an intake form.** The app hands out an empty one-page form for a client interview. A filled one can be typed on a screen, or printed and written by hand, and read as a PDF, a photo or a scan. The app shows the answers in five sections beside the page. What it is not sure of has to be looked at before the section can be confirmed. A case then opens with the hearing dates, the charges, the prior record score as assumed, each yes or no about the person, such as citizenship, guns or a protection order, and what you choose on the last page. All of that is kept the way the case is and can show in a report. The name, contact details, earlier matters and notes do not go into the case. They stay beside it in the window, are not saved and not in a report, and are gone when the window closes or reloads.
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
- **Dates.** A day that is not on the calendar brings no figure.
- **Erasing.** The app says that a case is erased only after it has looked again.
- **The reports.** Page one stands on its own. A report can be read as a page in the app.
- **New.** Summary harassment, underage alcohol, careless driving, open containers and unlawful towing, and several laws that start between December 2026 and November 2027.

## What changed since the first test version

The first test version, 0.1.1, is still at [its old address]({{first}}). A review of it on December 24, 2026, made with an AI tool, named 24 points. Tests and comments in the code carry its numbers, such as “item 9” and “B02.” The review itself is not among these pages. Cases kept in the first version do not carry over to this one.

- **Repeat offenders.** The 25-year and life terms of 42 Pa.C.S. § 9718.2 reach only the offenses that § 9799.14 lists, with its exceptions. For §§ 9714 and 9718.2 the app asks for the earlier convictions and their dates. A prior record score does not stand in for them.
- **One set of facts, one set of figures.** A minimum, a maximum and a range that stand together rest on the same facts. Where an age, an earlier conviction or a gain is open, each result stands beside the others with its own figures.
- **Do first.** Duties that can start at an arrest, a listing or a plea come first, each with its own clock. Two examples are the 72-hour notice in 23 Pa.C.S. § 6344.3 and the 24 hours for giving up guns after a domestic violence conviction.
- **The score.** Court view shows it and cannot change it. A change of the score for the whole case names every charge it moves, before and after, and can be undone.
- **The plea.** The list of points to cover belongs to one side, its counts and terms, the hearing date, and the version of Pa.R.Crim.P. 590 in force on that date. The rule changes on January 1, 2027. A mark on the list does not show that a plea is valid.
- **The counts.** Each keeps the number it was filed under and has an outcome of its own.
- **Questions in place of notes.** The app asks for facts that raise the score of one offense, such as harm to an animal or a threat against a school. It also asks for the facts behind the rules on DUI treatment, guns, custody papers, protection orders, immigration, bank work and health care.
- **Dates.** {{changes}} dated changes in the law are in the app. Each goes by the event that counts, such as the offense, the plea or the sentence.
- **Keeping and erasing.** New work stays in its window until someone chooses Keep. Two windows cannot overwrite each other in silence. The app checks an erasure before it reports one.
- **The reports.** Page one holds the answer and what it rests on. Every page names the side and the version and says that it is a test. Before a PDF is made, the app shows what will be in it. The client summary can be saved here to look at, but not shared.

## What is wrong, open or unfinished in this version

Known to be open, although the app shows a figure:

- **A refused test in a DUI case.** The lines for a refusal show the least that 75 Pa.C.S. § 3804(c) sets for one: 72 hours, 90 days or one year in jail, by the number of the offense. The client summary gives it as settled. The app does not ask which test was refused, breath or blood, and whether there was a warrant. Whether that minimum applies can turn on that. The lawyer’s pages say only that the figures assume the refusal that § 3804(c) describes.
- **A first DUI.** On a line for a first offense the client summary still says “Longest sentence the law allows,” although an earlier DUI or a passenger under 18 can bring a longer one. The lawyer’s pages name both.
- **The day of the offense.** With no day, the figures assume an offense on or after January 1, 2024. With a day after the arrest, the plea or the sentence, they use it as it was entered. In both cases the app says so, and still shows them.
- **Lines that the Commission corrected.** On 58 lines the published Code and the Commission’s correction differ: on 40 in the gravity score and on 22 in the grade and the prior offense group, four of them in both. The figures follow the correction alone. The charge names both and asks which one the court will use. The client summary does not.
- **A charge that cannot be calculated beside one that was withdrawn.** If the only charge left has a day outside the app, such as one still to come, the list of consequences reads “None found.” That does not mean that the app looked at that charge.
- **A case kept in 0.4.1.** In the window “The rules have changed,” some older totals do not say whether they are a minimum or a maximum.
- **The 25-year term.** Which of several counts carries it is a question for an attorney. The app shows the lowest and the highest result.
- **A notice.** When exactly a 72-hour notice counts as given is not settled either.

Known about the statutes and the elements:

- No attorney has approved any breakdown. A program compared each quoted passage with the statute. That shows that the words stand there, not that a breakdown is complete or right.
- 77 notes on court decisions stand under 171 offenses. No citator was used, and most of them, 61 of 77, link to copies on sites that are not a court’s own. The other breakdowns have none, which does not mean that there is no decision.
- Nine sections could be read only on the page of the whole title, not on their own page: 18 Pa.C.S. §§ 2806, 2810, 3018, 3019, 3218, 5560, 5561 and 6308.1, and 42 Pa.C.S. § 9712.
- Some charge lines do not fit the statute as it reads today, because the Commission’s listing is older. Section 5902(b) of Title 18, repealed on September 18, 2026, is one. The window then shows the older words, or says that the grade is not in the text. For eight older lines it has only today’s text, and says so.

Known to be unfinished:

- The readers were tested with made-up papers alone, on a computer. The handwriting in those tests was drawn with a typeface that looks like handwriting. Nobody has tried a real complaint, a real hand or a phone’s camera. A reader can miss a row or read a wrong figure, and the check beside the page is there for that.
- On the smallest phones, and with type at twice its size, the range in Court view can stand partly below the first screen, because two lines at the top belong to the test.
- In Court view the totals come after the charges, one press away. The screens do not name the version beside each number, as the reports do.
- The PDFs have tags for headings, tables and reading order, and each report can be read as a page in the app. Nobody has tried either with a screen reader. Do not count them as accessible.
- There is no place yet for a dated list of the convictions behind the prior record score, for the waiver of a bar to restrictive probation, or for a date that is in dispute.
- On a tablet, the letter of the sentence level can touch the figures in the widest cells of the matrix.
- Many points of law wait for an attorney’s decision. No attorney has read what changed in this version. Where one is open, the app is meant to say so or to show both results. A place where it does neither is worth a report.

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
3. **The range.** The matrix in 204 Pa. Code § 303a.14 gives the standard range at the prior record score, from 0 to 4. The aggravated and mitigated ranges depend on the sentence level.
4. **The limits.** The range is held to what the law allows. The minimum may not pass half of the maximum, 42 Pa.C.S. § 9756(b)(1). One line is an exception: the five-year mandatory minimum in 18 Pa.C.S. § 6121(c) is longer than half of that charge’s seven-year maximum. Probation may not run past the maximum, § 9754(a). A mandatory minimum controls over a lower range, 204 Pa. Code §§ 303a.3(c)(1) and 303a.6(d)(5). When a limit changes the range, the charge says so.
5. **The maximum and the fine** come from the grade, or from the offense’s own statute where it sets its own. **A mandatory minimum** comes from the offense’s own statute or from the Sentencing Code, such as 42 Pa.C.S. §§ 9714, 9717, 9718 and 9718.2. When a figure turns on a fact the line does not state, such as the victim’s age or an earlier conviction, the app names the fact and asks for it. Until it is known, the results stand side by side.
6. **The consequences.** Each of the {{rules}} rules names the charges it reaches, for example by statute, grade, words in the description or length of the maximum. A few reach every charge, and a few speak only beside another count. A rule is marked **Applies** when the conviction alone triggers it, **Depends** when it turns on a fact, which the rule names, and **Review** when the law is unsettled, or the charge alone cannot answer the question. **None found** means the app has no rule. It does not mean there is no consequence.
7. **The case.** The app adds the terms of several charges two ways, concurrent and consecutive. Each count has an outcome: convicted or still open, merged for sentencing, withdrawn, acquitted or not known. The totals follow it, and a merged count keeps its consequences. Where DUI counts may come from one drive, the app asks, and shows the totals for one drive and for two until that is answered. Some rules replace or silence others when two charges stand in the same case.
8. **The person.** Answers under About the defendant add a section, For this defendant, above the full list. An answer can turn a label from Depends to Applies. It can also take a rule out. That rule then stands under Left out because of an answer, with the reason.
9. **The offer.** An offer is worked out the same way as the original charges, and the two are compared. The app says what ends, what stays and what is new. It lists separately what a plea to a different charge does not end by itself, such as a protection order.
10. **What is due.** Duties with a clock of their own stand under Do first, above the consequences. They are in [rules/duties.json](@/code/rules/duties.json.txt), and the dates on which the law changes are in [rules/changes.json](@/code/rules/changes.json.txt). In the app, Guide lists the dates under Dates and changes in the law.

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
- **Court view.** Large type, one charge to a page, with check marks for what has been covered on the record. The screen stays awake meanwhile where the browser allows it.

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
| [src/engine/branches.mjs](@/code/src/engine/branches.mjs.txt) and [scenarios.mjs](@/code/src/engine/scenarios.mjs.txt) | The other results that an open fact leaves, for a charge and for the totals |
| [src/engine/consequences.mjs](@/code/src/engine/consequences.mjs.txt) | How a conviction is matched to the rules. Its first comment defines a rule |
| [src/engine/answers.mjs](@/code/src/engine/answers.mjs.txt) | What an answer in the app does to a rule that waits for it |
| [src/app/law/law.mjs](@/code/src/app/law/law.mjs.txt) and [LawSheet.jsx](@/code/src/app/law/LawSheet.jsx.txt) | How a citation finds its statute and its elements, and the window that shows them. The texts are in statutes/ and content/elements/ |
| [src/app/screens/Case.jsx](@/code/src/app/screens/Case.jsx.txt) | The screen of a whole case: its parts in order |
| [src/app/report.js](@/code/src/app/report.js.txt) | The PDF reports |
| [src/app/keeping.js](@/code/src/app/keeping.js.txt) | What stays in the window, what is kept on the device, and how it is erased |
| [src/app/merge.js](@/code/src/app/merge.js.txt) | What happens when two windows change one case |
| [src/app/output.js](@/code/src/app/output.js.txt) | What the preview says before a PDF is made |
| [src/app/intake/decisions.mjs](@/code/src/app/intake/decisions.mjs.txt) | What a person has to confirm before a scanned row can become a charge |
| [src/app/form/answers.mjs](@/code/src/app/form/answers.mjs.txt) and [charges.mjs](@/code/src/app/form/charges.mjs.txt) | The answers of the intake form, and what of them may go into a case |
| [src/reader/client.js](@/code/src/reader/client.js.txt) and [form/read.mjs](@/code/src/reader/form/read.mjs.txt) | The two readers. [reader/README.md](@/code/reader/README.md.txt) says how they are built |

[The code index](@/code/) lists the source files, with the purpose and size of each.

## What has been tested, and what has not

Tested by programs:

- Every line of the listing at every prior record score: readable wording, and a range no higher than the maximum.
- The figures, the matching of rules, totals, offers, search and the plain-words summary.
- The app’s copy of the matrix, cell by cell, against a second copy typed from the printed one.
- Points of the December 24, 2026 review, with figures worked out by hand from the statutes and the matrix, not copied from the app.
- Each quoted passage of the {{breakdowns}} breakdowns, letter by letter against the statute, and that every charge line leads to one.
- The layout of the reports, for sample cases and for 24 lines spread over the listing.
- What one conviction does to the sealing of another, against a second reading of the same statutes written separately, on 4,000 random cases of two to four counts.
- The main flows in WebKit, the engine on iPhone and iPad, and in Chromium, the engine on Android. That includes two windows open on one case, a browser that refuses to store or erase, and work with no connection.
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
- Whether a DUI adds its own license suspension to the one for homicide by vehicle while DUI.
- How a past ARD counts in a later DUI.
- Whether a jury must find the facts behind the longer repeat-offender terms in 42 Pa.C.S. §§ 9714 and 9718.2, after Erlinger v. United States, 602 U.S. 821 (2024).
- Which DUI counts from one drive merge for sentencing.
- Whether an earlier drug conviction that doubles the maximum under 35 P.S. § 780-115 also counts in the prior record score of the same charge.
- Whether family points count beside compulsion in 18 Pa.C.S. § 3027, and which prior offense group applies there.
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

/* Colloquy test version 0.4.2. Draft: no attorney has approved the rules or the wording in this code. Not legal advice. This first line is not part of the file. */
# The two readers

This folder is about Charge Reader 1.8.1, which reads a criminal complaint. The reader of the intake form PA-01 is small and uses two of the same engines, PDFium and Tesseract. It stands in `src/reader/form/`: `sheet.mjs` finds the page by its printed marks, `layout.json` names the place of every field, and `read.mjs` takes a typed PDF as it was typed and reads a picture box by box. What it is not sure of stays marked until a person has looked at it.

## Charge Reader 1.8.1 inside the app

“Scan or Import Charges” reads photos and PDFs of a criminal complaint on the device. The reading is done by Charge Reader 1.8.1 itself. Its Python files, rules and models are the ones of the Developer Kit, byte for byte. Nothing in them was changed, and nothing was rewritten in another language. No page and no text leaves the device.

## How it runs

| Layer | What it is | Where |
|---|---|---|
| Screens | Pages, check, match, one confirmed transfer | `src/app/intake/` |
| Client | Starts and stops a worker, sends the pages, takes the packet | `src/reader/client.js`, `worker.js`, `runtime.mjs` |
| Python | CPython 3.14 as WebAssembly (Pyodide 314.0.8), with NumPy, Pillow and OpenCV 4.11.0.86. OpenCV is built here from the recipe of Pyodide with four of its modules and without FFmpeg | `reader-files/pyodide/`, `reader/opencv/build.sh` |
| Charge Reader 1.8.1 | The kit's package, unchanged | `reader-files/`, checked against `lock.json` |
| Stand-ins | Four small Python files with the names and calls of `onnxruntime`, `tesserocr` and `pypdfium2`. They pass each call to an engine below | `src/reader/python/` |
| Engines | ONNX Runtime Web 1.31.1, Tesseract 5.5.4 with Leptonica 1.87.0, PDFium 7999, all WebAssembly | `reader-files/`, `src/reader/engines.mjs` |

Every count from this reader carries `reader 1.8.1` and `runtime colloquy-wasm/1 <id>`. The second part marks it as the reader in this app, so nobody takes it for the one on a computer, and the id is the set of files in `lock.json`, so it changes with every engine and model.

The engines ask the device for more memory as they work. Where it refuses, an engine may go on in silence, and PDFium then gives back a white page. So `refused.mjs` watches the asking, and a read in which it happened ends with a message (`tests/reader/memory.mjs`).

It needs WebAssembly SIMD, exceptions and shared memory: Android System WebView 112 or later, or iOS and iPadOS 16.4 or later. An older device says so and leaves the search by hand.

## The files

The files come to about 119 MB and are not in Git. `lock.json` names each one with its size and SHA-256. A build takes them only when every one matches.

```
node tools/reader-files.mjs                      # are they all here, and right?
node tools/reader-files.mjs install <folder>      # take them from an unpacked reader-files.zip, if every one is right
node tools/reader-files.mjs fetch <address>       # take them from the web version: its address with app/reader/ at the end
node tools/reader-files.mjs assemble <originals> # put them together from the downloads and the kit
node tools/reader-files.mjs own                  # after a change in src/reader/python: only python.zip and the lock are made anew
READER=required npm run build                    # stop when one is missing
READER=off npm run build                         # leave the reader out
```

Without the files, `fetch` takes them from the published test version, one by one, and keeps only what matches. Or unpack `reader-files.zip` and use `install`, or assemble them again. `tesseract/` holds the build of Tesseract: the script, the C glue and the versions. `opencv/build.sh` builds the OpenCV wheel with only the modules that the reader calls (core, imgproc, imgcodecs, dnn). It gave the same 2,112 outputs as the published wheel, call by call.

On the web the files stand under `reader/<id>/` beside the app. They come over when a reader is first used, 119 MB for a complaint and 23 MB for the form, each is compared with `lock.json`, and the browser keeps them (`src/reader/files.mjs`). They hold nothing about a case. A build without these files shows no way into either reader.

## Tests

```
node tests/reader/parity.mjs             # every fictional file, against tests/fixtures/complaint/expected
node tests/reader/parity.mjs "jpg|doctor"
node tests/reader/ui.mjs chromium        # the screens with the real reader
node tests/reader/ui.mjs webkit
node tests/reader/form.mjs               # the intake form, from the page to the case
DIST=dist-web node tests/reader/ui.mjs   # the same on the web version
node --test tests/{intake,papers,form}*.test.mjs       # the rules of the check and of the transfer
```

`expected/` was written by Charge Reader 1.8.1 on a computer, with its own native parts (`tests/fixtures/complaint/reference.py`). Never write it with the reader in the app.

## What the app does to a photo before the reader sees it

A plain page goes in as it came. A photo is changed only in three ways, each of them shown on its tile and each reversible: it is cut to the four edges of the paper, turned, or lit evenly. The original photo stays in memory until the scan closes.

- The cut is made only when all four corners lie inside the photo and nothing that looks like print lies beyond them. A shadow across a page that fills the photo is no edge.
- Light is evened when a part of the paper is darker than nine tenths of the rest.
- Pages from the scanner of an iPhone or iPad are not cut again.

## Several papers of one case in one PDF

Charge Reader lists each paper by itself, so a complaint, a hearing notice and a docket sheet give the same charge three times. It still does. What a person is asked about is worked out afterwards, in `src/app/intake/papers.mjs`:

- The paper that charges is the list: the complaint where there is one, then an information, then a docket sheet. A row of a later paper joins the row of the list that it matches in section, subsection, grade, number, count and date, as far as both print them. One row joins one count only, so two counts of one offense stay two.
- A line too many is not folded away. If an amended complaint or a docket sheet has a charge more often than the list, that is said beside the charge, or the line is listed on its own.
- Attempt, solicitation and conspiracy (§§ 901 to 903) have the same section whatever offense is behind them. There the words count, so a conspiracy to commit robbery and one to commit murder stay two charges.
- A row that matches nothing is a new charge and is asked about. A row that only looks much like one is asked about too, with one button to say that it is the same.
- Papers are of one case if a number leads from one to the other: an OTN or a docket number first, then the number of the complaint, then that of the incident, which two defendants can share. All papers are looked at together (`casesOf`), because a later one can show that two others have nothing to do with each other. If the OTNs, or two docket numbers of one court, differ, they are of two cases and nothing is joined between them. A notice that names two cases is of both. A paper with no number in common with the others goes to the case that has most of its charges, and the page says so. If its charges fit two cases alike, the page asks. It also asks if two complaints share a number of the police and other papers in the file show two cases: that can be one incident with two defendants.
- If a scan may have misread a number, or two numbers differ only in how they were typed (`2026-4417`, `PA2026-004417`), or two complaints have no number in common, the page asks which it is. The form of a complaint is always read from its picture, so its numbers count as doubtful unless a page of printed text gives the same one. A person can say “It is the same case” or “It is another case” on that page, and can change it. The papers that belong to that one follow it, and what was decided about others stays. If a paper that was in the case already names another case than the one a person just called the same, it stays, and its page asks.
- The sheets of one complaint that are in the file in the wrong order are one paper, and so are the sheets of one long notice. A second notice with a shorter list is a second notice, not one more sheet.
- The usual short names are known: CC, PACC, Crimes Code and VC for the title, `3921A` for § 3921(a), “Felony of the First Degree” for F1. A figure of the section that is off counts as misread only in a scan, only with the same words, and never where one of the two is the graver offense.
- What a later paper adds, such as a grade or “Withdrawn,” is shown beside the charge and never put into it by itself.
- After every correction the comparison is made again, in `src/app/intake/review.mjs` (`settle`). A line that no longer matches comes back to be checked, one that matches now is listed once, and the window says which. If several papers have the line that comes back, it comes back once. A line that was skipped takes part too, after those that a person checked: “Withdrawn” on it is shown beside the charge that is corrected later. If the next correction lets it go again, it is skipped as before.
- Pages on which nothing waits can be finished together. A page that asks about another case is not among them.
- Every row that was read stays in the record of the scan, with where it stood and why it was not listed. The original's own check of the record still has to pass.

Skipping a charge takes one tap and asks for no reason. A charge that was checked already is opened first, or skipped on the last step. The record says “Skipped by the person who checked the pages.”

`tests/fixtures/complaint/packets.py` draws the made-up packets. `tests/papers.test.mjs` and `tests/papers-review.test.mjs` test the matching, the second one also with 150 papers put together at random. `tests/papers-cases.test.mjs` has what a second check found, and 3,000 random files with papers of two cases. `tests/papers-steps.test.mjs` has what a third check found, and rarer cases after its repairs.

## What never changes without a person

- A quantity, grade, section or date that was not read stays empty. An empty one blocks the row.
- One row that is not settled blocks the whole import.
- What was read is kept beside what the person entered.
- The charges go into a new or an empty case only, all at once, and can be taken back with Undo.

## Licenses

`NOTICES.txt` holds the notices of every part of the reader. The app shows them, with those of its own parts, in the guide under “Software by others.”

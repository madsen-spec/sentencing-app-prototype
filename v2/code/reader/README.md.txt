/* Colloquy test version 0.4.0. Draft: no attorney has approved the rules or the wording in this code. Not legal advice. This first line is not part of the file. */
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
node --test tests/{intake,form}*.test.mjs       # the rules of the check and of the transfer
```

`expected/` was written by Charge Reader 1.8.1 on a computer, with its own native parts (`tests/fixtures/complaint/reference.py`). Never write it with the reader in the app.

## What the app does to a photo before the reader sees it

A plain page goes in as it came. A photo is changed only in three ways, each of them shown on its tile and each reversible: it is cut to the four edges of the paper, turned, or lit evenly. The original photo stays in memory until the scan closes.

- The cut is made only when all four corners lie inside the photo and nothing that looks like print lies beyond them. A shadow across a page that fills the photo is no edge.
- Light is evened when a part of the paper is darker than nine tenths of the rest.
- Pages from the scanner of an iPhone or iPad are not cut again.

## What never changes without a person

- A quantity, grade, section or date that was not read stays empty. An empty one blocks the row.
- One row that is not settled blocks the whole import.
- What was read is kept beside what the person entered.
- The charges go into a new or an empty case only, all at once, and can be taken back with Undo.

## Licenses

`NOTICES.txt` holds the notices of every part of the reader. The app shows them, with those of its own parts, in the guide under “Software by others.”

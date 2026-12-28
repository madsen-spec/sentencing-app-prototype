"""Writes what the ORIGINAL Charge Reader 1.8.1 finds in each fictional document, run natively as its developer kit describes.
usage: <python of the developer kit> reference.py
The tests compare the reader inside the app with these files. Never write them from the app's own reader."""
import json
import sys
from pathlib import Path

from pa_charge_reader import __version__
from pa_charge_reader.reader import extract

HERE = Path(__file__).parent
KIND = {".pdf": "pdf", ".jpg": "jpg"}
only = set(sys.argv[1:])
for f in sorted(HERE.iterdir()):
    if f.suffix in KIND and (not only or f.name in only):
        x = extract(f.read_bytes(), format=KIND[f.suffix])
        (HERE / "expected" / (f.name + ".json")).write_text(json.dumps(x, indent=1, sort_keys=True, ensure_ascii=False, default=list) + "\n")
        print(__version__, f.name, x["status"], [(r["number"], r["section"], r["subsection"], r["counts"], r["grade"], r["offense_date"]) for r in x["charges"]], x["flags"])

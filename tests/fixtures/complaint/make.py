"""Draws the fictional documents that the pilot kit does not have. Every name, number and event is made up.
usage: python3 make.py <folder of the Charge Reader 1.8.1 tests, for its own fictional form and docket>
Needs reportlab, pypdfium2 and Pillow. The PDFs are the same on every run."""
import sys
from io import BytesIO
from pathlib import Path

from reportlab.pdfgen.canvas import Canvas

HERE = Path(__file__).parent


def labeled(name, offenses, heading="POLICE CRIMINAL COMPLAINT", pages=1):
    buf = BytesIO()
    c = Canvas(buf, pagesize=(612, 792), invariant=1)
    c.setTitle("Fictional training example")
    per = -(-len(offenses) // pages)
    for n in range(pages):
        c.setFont("Helvetica-Bold", 14)
        c.drawString(46, 720, heading)
        c.setFont("Helvetica", 8)
        c.drawString(46, 703, "Fictional training example. No actual parties or events.")
        c.drawString(46, 689, "OTN: X 000000-0")
        y = 655
        for number, fields in offenses[n * per : (n + 1) * per]:
            c.setFont("Helvetica-Bold", 9)
            c.drawString(46, y, number if isinstance(number, str) else f"Offense #{number}")
            c.setFont("Helvetica", 9)
            for label, value in fields:
                y -= 16
                c.drawString(46, y, f"{label}: {value}" if value else f"{label}:")
            y -= 30
        c.setFont("Helvetica", 8)
        c.drawString(46, 50, f"Page {n + 1} of {pages}")
        c.showPage()
    c.save()
    (HERE / name).write_bytes(buf.getvalue())


def row(title, section, sub, counts, grade, text, date=None):
    out = [("Title", title), ("Section", section), ("Subsection", sub), ("Counts", counts), ("Grade", grade)]
    if date:
        out.append(("Offense Date", date))
    return out + [("Description", text)]


# Grade, quantity and date are missing, too old or not on the Commission's list.
labeled(
    "Trouble.pdf",
    [
        (1, row("18", "2701", "(a)(1)", "2", "", "Simple Assault", "07/15/2026")),
        (2, row("18", "2705", "", "", "M2", "Recklessly Endangering Another Person", "07/15/2026")),
        (3, row("18", "2709", "(a)(1)", "1", "S", "Harassment", "12/30/2023")),
        (4, row("18", "9998", "(z)", "1", "M1", "Unlisted Training Offense", "07/15/2026")),
        (5, row("18", "3929", "(a)(1)", "1", "F3", "Retail Theft", "07/16/2026")),
    ],
)
# One citation and grade that several lines of the list share.
labeled(
    "Several-lines.pdf",
    [
        (1, row("35", "780-113", "(a)(30)", "1", "F", "Possession With Intent to Deliver", "02/03/2026")),
        (2, row("35", "780-113", "(a)(16)", "1", "M", "Possession of a Controlled Substance", "02/03/2026")),
    ],
)
# An attempt, and a charge that prints no quantity and has a letter where a figure should be.
labeled(
    "By-hand.pdf",
    [
        (1, row("18", "2702", "(a)(1)", "1", "F1", "Attempted Aggravated Assault") + [("Inchoate Offense", "Attempt")]),
        ("Count 2", [f for f in row("18", "2701", "(a)(Il)", "", "M2", "Simple Assault") if f[0] != "Counts"]),
        (3, row("18", "2705", "", "1", "M2", "Recklessly Endangering Another Person")),
    ],
)
# The same page twice, as happens with photos and copies.
labeled(
    "Twice.pdf",
    [
        (1, row("18", "2701", "(a)(1)", "2", "M2", "Simple Assault")),
        (1, row("18", "2701", "(a)(1)", "2", "M2", "Simple Assault")),
    ],
    pages=2,
)
sys.path.insert(0, sys.argv[1])
import fixtures  # noqa: E402  the reader's own fictional form and docket

(HERE / "Form.pdf").write_bytes(fixtures.form_bytes())
(HERE / "Docket.pdf").write_bytes(fixtures.docket_bytes())
(HERE / "Form-page-1.jpg").write_bytes(fixtures.image_bytes(fixtures.form_bytes(), 0, scale=2.6, format="JPEG"))

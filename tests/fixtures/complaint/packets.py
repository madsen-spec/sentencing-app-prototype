"""Draws fictional packets: a complaint, a hearing notice and a docket sheet of one case in one PDF. Every name, number and event is made up. No form of a court is copied.
usage: python3 packets.py
Needs reportlab, pypdfium2 and Pillow. The PDFs are the same on every run."""
from io import BytesIO
from pathlib import Path
import random

import pypdfium2 as pdfium
from PIL import Image, ImageFilter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

HERE = Path(__file__).parent
OTN = "X 123456-7"
DOCKET = "MJ-00000-CR-0000123-2026"
DAY = "07/15/2026"


class Paper:
    def __init__(self):
        self.buf = BytesIO()
        self.c = Canvas(self.buf, pagesize=(612, 792), invariant=1)
        self.c.setTitle("Fictional training example")

    def at(self, x, y, s, size=9, bold=False):
        self.c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        self.c.drawString(x, y, s)

    def line(self, *a):
        self.c.setLineWidth(0.8)
        self.c.line(*a)

    def foot(self, s):
        self.at(498, 42, s, 9)
        self.at(40, 42, "TRAINING FILE / DO NOT FILE", 8, True)
        self.c.showPage()

    def bytes(self):
        self.c.save()
        return self.buf.getvalue()


def complaint(p, rows, pages=1, otn=OTN, amended=False, pen=(), struck=()):
    """rows: (number, title, section, subsection, counts, grade, description). Two boxes on a page, as on the forms with a grid.
    pen: the offense numbers beside whose grade somebody has written something by hand. struck: those whose line somebody
    has struck through."""
    per = -(-len(rows) // pages)
    total = pages + 1
    for n in range(pages):
        p.at(40, 742, "TRAINING RECORD / FICTITIOUS EXAMPLE", 8, True)
        p.at(40, 712, "Police criminal complaint" + (", amended" if amended else ""), 22, True)
        p.at(40, 692, "Offense sheet", 11)
        p.at(40, 660, f"OTN: {otn}", 9, True)
        p.line(40, 646, 570, 646)
        for i, (number, title, section, sub, counts, grade, text) in enumerate(rows[n * per : (n + 1) * per]):
            top = 585 - i * 245
            xs = [40 + round(528 * x) for x in [0, 0.060, 0.145, 0.297, 0.449, 0.600, 0.658, 0.717, 0.870, 1]]
            p.at(40, top + 11, "Inchoate offense", 7.5, True)
            for k, word in enumerate(["Attempt", "Solicitation", "Conspiracy"]):
                x = 141 + k * 120
                p.c.rect(x, top + 8, 9, 9, stroke=1, fill=0)
                p.at(x + 13, top + 10, word, 8)
            for y in (top, top - 25, top - 49, top - 78, top - 157):
                p.line(xs[0], y, xs[-1], y)
            for x in xs:
                p.line(x, top, x, top - 25)
            for x in (xs[0], xs[-1]):
                p.line(x, top - 25, x, top - 157)
            for x, label, value in zip(
                xs,
                ["Lead", "Offense #", "Section", "Subsection", "Title", "Counts", "Grade", "Code", "Reference"],
                ["", number, section, sub, title, counts, grade, "", ""],
            ):
                p.at(x + 3, top - 8, label, 6.2, True)
                if value:
                    p.at(x + 3, top - 22, value, 10, True)
            if number in pen:
                x, y = xs[7] + 10, top - 22
                p.c.setLineWidth(1.4)
                by_hand = p.c.beginPath()
                by_hand.moveTo(x, y)
                by_hand.curveTo(x + 1, y + 6, x + 5, y + 10, x + 6, y + 9)
                by_hand.curveTo(x + 9, y + 9, x + 9, y + 2, x + 12, y + 2)
                by_hand.curveTo(x + 15, y + 2, x + 16, y + 9, x + 18, y)
                p.c.drawPath(by_hand, stroke=1, fill=0)
            if number in struck:
                p.c.setLineWidth(1.2)
                by_hand = p.c.beginPath()
                by_hand.moveTo(60, top - 18.5)
                for step in range(1, 47):
                    by_hand.lineTo(60 + step * 10, top - 18.5 + (0.9, -0.4, 0.3, -0.8)[step % 4])
                p.c.drawPath(by_hand, stroke=1, fill=0)
            p.at(44, top - 39, "Additional data", 7.5)
            p.at(44, top - 59, "Statute Description (include the name of statute or ordinance):", 7.5, True)
            p.at(44, top - 73, text, 10, True)
            p.at(44, top - 96, "Illustrative statement", 8, True)
            p.at(44, top - 112, "The training record states this offense for practice only.", 8.5)
        p.foot(f"Page {n + 1} of {total}")
    p.at(40, 721, "Affidavit of probable cause", 20, True)
    p.at(40, 690, f"OTN: {otn}")
    p.at(40, 640, "This is a synthetic example. No events are alleged.", 11)
    p.at(40, 616, "The following is a narrative reference only.", 11)
    p.at(40, 588, "18 Pa.C.S. § 4904", 11)
    p.foot(f"Page {total} of {total}")


def notice(p, rows, otn=OTN, docket=DOCKET):
    """rows: (citation, description)"""
    p.at(40, 742, "COMMONWEALTH OF PENNSYLVANIA", 10, True)
    p.at(40, 728, "COUNTY OF EXAMPLE", 10, True)
    p.at(330, 742, "NOTICE OF PRELIMINARY HEARING", 12, True)
    p.at(40, 690, "Magisterial District Judge: Training Example", 9)
    p.at(330, 690, f"Docket No: {docket}", 9)
    if otn:
        p.at(330, 676, f"OTN: {otn}", 9)
    p.at(40, 640, "Charge(s)", 10, True)
    y = 620
    for i, (cite, text) in enumerate(rows):
        p.at(40, y, cite + (" (Lead)" if i == 0 else ""), 9)
        p.at(230, y, text, 9)
        y -= 16
    p.at(40, y - 30, "A preliminary hearing on the above charges has been scheduled for:", 9)
    p.at(40, y - 56, "Date: Tuesday, August 18, 2026", 9)
    p.at(300, y - 56, "Time: 9:00 AM", 9)
    p.at(40, y - 72, "Place: Training Court, 1 Example Street", 9)
    p.foot("Page 1 of 1")


def docket_sheet(p, rows, otn=OTN, docket=DOCKET):
    """rows: (number, citation, grade, description, day, disposition)"""

    def head(n):
        p.at(40, 764, "TRAINING RECORD / FICTITIOUS EXAMPLE", 8, True)
        p.at(200, 742, "MAGISTERIAL DISTRICT COURT", 12, True)
        p.at(250, 722, "DOCKET SHEET", 14, True)
        p.at(40, 694, f"Docket Number: {docket}", 9, True)
        p.at(470, 694, f"Page {n} of 2", 9)

    head(1)
    p.at(40, 660, "CASE INFORMATION", 10, True)
    p.at(40, 642, f"OTN: {otn}")
    p.at(300, 642, "Issue Date: 07/16/2026")
    p.at(40, 626, "Case Status: Active")
    p.at(40, 590, "CHARGES", 10, True)
    xs = [40, 62, 170, 212, 400, 470]
    y = 572
    for x, s in zip(xs, ["#", "Charge", "Grade", "Description", "Offense Dt.", "Disposition"]):
        p.at(x, y, s, 9, True)
    for r in rows:
        y -= 18
        for x, s in zip(xs, r):
            if s:
                p.at(x, y, s, 9)
    p.at(40, 60, "MDJS 1200   Printed: 07/20/2026", 7)
    p.c.showPage()
    head(2)
    p.at(40, 660, "DISPOSITION / SENTENCING DETAILS", 10, True)
    p.at(40, 642, "Case Disposition", 9)
    p.at(40, 610, "Offense Seq./Description", 9, True)
    p.at(300, 610, "Offense Disposition", 9, True)
    y = 592
    for r in rows:
        p.at(40, y, f"{r[0]}  {r[1]}  {r[3]}", 9)
        y -= 16
    p.at(40, 60, "MDJS 1200   Printed: 07/20/2026", 7)
    p.c.showPage()


CP = dict(otn="X 791024-1", docket="CP-00-CR-0791024-2026")


def information(p, rows, said="", last="", amended=False):
    """rows: (number, name, citation, grade, a line below the act). said: a sentence above the counts. last: one at the foot."""
    p.at(40, 760, "TRAINING RECORD / FICTITIOUS EXAMPLE", 8, True)
    p.at(40, 735, ("Amended " if amended else "") + "Criminal Information", 12, True)
    p.at(500, 735, "Page 1 of 1")
    p.at(40, 715, "COURT OF COMMON PLEAS / COUNTY OF EXAMPLE")
    p.at(330, 690, f"OTN: {CP['otn']}")
    p.at(40, 672, f"Docket Number: {CP['docket']}")
    if said:
        p.at(40, 650, said)
    y = 612
    for number, name, cite, grade, below in rows:
        p.at(40, y, f"Count {number} - {name}", 10, True)
        p.at(40, y - 13, f"{cite}     {grade}")
        p.at(40, y - 28, "Offense date: 07/15/2026 / Training Hall")
        p.at(40, y - 41, "Alleged act: one act, invented for practice only.")
        if below:
            p.at(40, y - 54, below)
        y -= 92
    if last:
        p.at(40, 90, last)
    p.c.showPage()


def court_sheet(p, rows, said=""):
    """rows: (number, grade, citation, description, outcome). The outcomes stand in a list below the charges. said: a line above them all."""
    p.at(40, 760, "TRAINING RECORD / FICTITIOUS EXAMPLE", 8, True)
    p.at(40, 735, "DOCKET SHEET", 12, True)
    p.at(500, 735, "Page 1 of 1")
    p.at(40, 715, "COURT OF COMMON PLEAS / COUNTY OF EXAMPLE")
    p.at(330, 690, f"OTN: {CP['otn']}")
    p.at(40, 672, f"Docket Number: {CP['docket']}")
    if said:
        p.at(40, 655, said)
    p.at(40, 636, "CHARGES", 9, True)
    xs = [40, 70, 105, 140, 255, 420, 490]
    for x, s in zip(xs, ["Seq.", "Orig.", "Grade", "Statute", "Statute Description", "Offense Dt.", "OTN"]):
        p.at(x, 618, s, 9, True)
    y = 600
    for number, grade, cite, text, _ in rows:
        for x, s in zip(xs, [number, number, grade, cite, text, DAY, CP["otn"]]):
            p.at(x, y, s)
        y -= 20
    p.at(40, y - 20, "DISPOSITION SENTENCING/PENALTIES", 9, True)
    p.at(50, y - 50, "Sequence/Description")
    p.at(230, y - 50, "Offense Disposition")
    p.at(380, y - 50, "Grade")
    p.at(430, y - 50, "Section")
    y -= 70
    for number, grade, cite, text, end in rows:
        for x, s in zip([60, 230, 380, 430], [f"{number} / {text}", end, grade, cite]):
            p.at(x, y, s)
        y -= 16
    p.c.showPage()


def scanned(data, seed=7, dpi=170, blur=0.6, turn=0.5):
    """The same pages as gray pictures without any text, a little turned, soft and speckled, as a copier makes them."""
    rnd = random.Random(seed)
    out = BytesIO()
    c = Canvas(out, pagesize=(612, 792), invariant=1)
    c.setTitle("Fictional training example")
    with pdfium.PdfDocument(data) as doc:
        for page in doc:
            pic = page.render(scale=dpi / 72).to_pil().convert("L")
            pic = pic.rotate(rnd.uniform(-turn, turn), resample=Image.BICUBIC, fillcolor=255)
            pic = pic.filter(ImageFilter.GaussianBlur(blur))
            dots = pic.load()
            for _ in range(900):
                dots[rnd.randrange(pic.width), rnd.randrange(pic.height)] = rnd.randrange(60, 160)
            jpg = BytesIO()
            pic.save(jpg, "JPEG", quality=55)
            jpg.seek(0)
            c.drawImage(ImageReader(jpg), 0, 0, 612, 792)
            c.showPage()
    c.save()
    return out.getvalue()


# One case: the complaint, the notice of the hearing and the docket sheet. The docket sheet lists each count on a line of its own and has one charge more.
COMPLAINT = [
    ("1", "18", "2701", "(a)(1)", "2", "M2", "Simple Assault"),
    ("2", "18", "2706", "(a)(1)", "1", "M1", "Terroristic Threats"),
    ("3", "18", "2705", "", "1", "M2", "Recklessly Endangering Another Person"),
    ("4", "18", "2709", "(a)(1)", "1", "S", "Harassment"),
]
DOCKET_ROWS = [
    ("1", "18 § 2701 §§ A1", "M2", "Simple Assault", DAY, ""),
    ("2", "18 § 2701 §§ A1", "M2", "Simple Assault", DAY, ""),
    ("3", "18 § 2706 §§ A1", "M1", "Terroristic Threats W/ Int To Terrorize", DAY, ""),
    ("4", "18 § 2705", "M2", "Recklessly Endangering Another Person", DAY, ""),
    ("5", "18 § 2709 §§ A1", "S", "Harassment - Subject Other to Physical", DAY, ""),
    ("6", "18 § 5503 §§ A4", "S", "Disorder Conduct Hazardous/Physi Off", DAY, ""),
]
NOTICE = [(r[1], r[3]) for r in DOCKET_ROWS[:1] + DOCKET_ROWS[2:5]]


def made(*steps):
    p = Paper()
    for step in steps:
        step(p)
    return p.bytes()


# The docket sheet of another case. The same offenses there are other charges.
OTHER = dict(otn="X 765432-1", docket="MJ-00000-CR-0000999-2026")
# An offense that the complaint charges as finished and the docket sheet as an attempt, and a conspiracy under its own section.
BEGUN = [
    ("1", "18", "2702", "(a)(1)", "1", "F1", "Aggravated Assault"),
    ("2", "18", "3701", "(a)(1)(ii)", "1", "F1", "Robbery"),
    ("3", "18", "903", "", "1", "F1", "Criminal Conspiracy Engaging Robbery"),
]
BEGUN_ROWS = [
    ("1", "18 § 901 §§ A", "F1", "Criminal Attempt - Aggravated Assault", DAY, "Held for Court"),
    ("2", "18 § 3701 §§ A1II", "F1", "Robbery-Threat Immed Ser Injury", DAY, "Withdrawn"),
    ("3", "18 § 903", "F1", "Conspiracy - Robbery-Threat Immed Ser Inj", DAY, "Held for Court"),
]

if __name__ == "__main__":
    one = made(
        lambda p: complaint(p, COMPLAINT, pages=2),
        lambda p: notice(p, NOTICE),
        lambda p: docket_sheet(p, DOCKET_ROWS),
    )
    (HERE / "Packet.pdf").write_bytes(one)
    (HERE / "Packet-scanned.pdf").write_bytes(scanned(one))
    (HERE / "Packet-two-cases.pdf").write_bytes(
        made(lambda p: complaint(p, COMPLAINT, pages=2), lambda p: docket_sheet(p, DOCKET_ROWS[:3], **OTHER))
    )
    # The notice of the other case prints the docket number only. It has one charge that the docket sheet does not have.
    (HERE / "Packet-two-cases-notice.pdf").write_bytes(
        made(
            lambda p: complaint(p, COMPLAINT[:2]),
            lambda p: docket_sheet(p, DOCKET_ROWS[:3], **OTHER),
            lambda p: notice(p, NOTICE[:3], otn=None, docket=OTHER["docket"]),
        )
    )
    (HERE / "Packet-attempts.pdf").write_bytes(
        made(lambda p: complaint(p, BEGUN, pages=2), lambda p: docket_sheet(p, BEGUN_ROWS))
    )
    # The docket sheet says that one charge is withdrawn, and on the complaint somebody has written beside the grade of another.
    (HERE / "Packet-ended.pdf").write_bytes(
        made(
            lambda p: complaint(p, COMPLAINT[:2], pen=("1",)),
            lambda p: docket_sheet(p, [r[:5] + (e,) for r, e in zip(DOCKET_ROWS, ["Held for Court"] * 2 + ["Withdrawn"])]),
        )
    )
    # Charges that ended, each printed in another way: below the count, in a sentence of the amended information, on a line that
    # names no count, and in the list of a docket sheet that takes itself back. It stands beside this folder, because every
    # document in it has a reading by the original reader to be compared with (tests/reader/parity.mjs).
    (HERE.parent / "Packet-outcomes.pdf").write_bytes(
        made(
            lambda p: information(
                p,
                [
                    ("1", "Terroristic Threats", "18 Pa.C.S. § 2706(a)(1)", "M1", ""),
                    ("2", "Harassment", "18 Pa.C.S. § 2709(a)(1)", "S", ""),
                    ("3", "Simple Assault", "18 Pa.C.S. § 2701(a)(1)", "M2", "Charge withdrawn by the Commonwealth."),
                ],
            ),
            lambda p: information(
                p,
                [("2", "Harassment", "18 Pa.C.S. § 2709(a)(1)", "S", "")],
                said="The Commonwealth withdraws Count 1, Terroristic Threats.",
                last="All other counts are dismissed.",
                amended=True,
            ),
            lambda p: court_sheet(
                p,
                [("2", "S", "18 § 2709 §§ A1", "Harassment", "Remanded to Lower Court")],
                said="VOID. Disregard this result sheet.",
            ),
        )
    )
    # The complaint has two counts under one number. The docket sheet lists both, and calls the second one withdrawn. This one too stands beside the folder.
    (HERE.parent / "Packet-one-of-two.pdf").write_bytes(
        made(
            lambda p: complaint(p, COMPLAINT[:2]),
            lambda p: docket_sheet(
                p, [r[:5] + (e,) for r, e in zip(DOCKET_ROWS, ["Held for Court", "Withdrawn", "Held for Court"])]
            ),
        )
    )
    # Somebody has struck the second charge through with a pen. The reader finds no row there.
    (HERE / "Struck-line.pdf").write_bytes(made(lambda p: complaint(p, COMPLAINT[:2], struck=("2",))))
    (HERE / "Packet-docket-alone.pdf").write_bytes(made(lambda p: docket_sheet(p, DOCKET_ROWS)))

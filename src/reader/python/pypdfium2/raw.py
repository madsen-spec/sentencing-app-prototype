"""Raw PDFium calls used by the reader."""

from _colloquy_engines import pdfium as _engine

FPDF_PAGEOBJ_IMAGE = 3
FPDF_PAGEOBJ_FORM = 5


def _handle(value):
    return getattr(value, "raw", value)


def FPDFText_GetUnicode(text, index):
    return _engine.unicode(_handle(text), index)


def FPDFText_IsGenerated(text, index):
    return _engine.generated(_handle(text), index)


def FPDFText_GetTextObject(text, index):
    return _engine.textObject(_handle(text), index) or None

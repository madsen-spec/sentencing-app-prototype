"""The part of pypdfium2 this reader uses, over the WebAssembly build of the same PDFium."""

import math

from _colloquy_engines import pdfium as _engine
from pyodide.ffi import to_js

from . import raw


class PdfiumError(RuntimeError):
    pass


class PdfBitmap:
    def __init__(self, data, width, height, channels):
        self._data, self.width, self.height, self._channels = data, width, height, channels

    def to_pil(self):
        from PIL import Image

        size = (self.width, self.height)
        if self._channels == 1:
            return Image.frombuffer("L", size, self._data, "raw", "L", self.width, 1)
        return Image.frombuffer("RGB", size, self._data, "raw", "BGR", self.width * 3, 1)

    def close(self):
        self._data = None


class PdfObject:
    def __init__(self, handle):
        self.raw = handle
        self.type = _engine.objectType(handle)

    def get_bounds(self):
        box = _engine.objectBounds(self.raw)
        if box is None:
            raise PdfiumError("Failed to locate pageobject.")
        return tuple(box.to_py())


class PdfTextPage:
    def __init__(self, page):
        self.page = page
        self.raw = _engine.text(page.raw)
        if not self.raw:
            raise PdfiumError("Failed to load text page.")

    def count_chars(self):
        n = _engine.count(self.raw)
        if n == -1:
            raise PdfiumError("Failed to get character count.")
        return n

    def get_charbox(self, index, loose=False):
        box = (_engine.looseBox if loose else _engine.charBox)(self.raw, index)
        if box is None:
            raise PdfiumError("Failed to get charbox.")
        if loose:
            left, top, right, bottom = box.to_py()
        else:
            left, right, bottom, top = box.to_py()
        return left, bottom, right, top

    def get_text_bounded(self):
        left, bottom, right, top = self.page.get_bbox()
        data = _engine.bounded(self.raw, left, top, right, bottom).to_bytes()
        return data.decode("utf-16-le", errors="ignore")

    def close(self):
        if self.raw:
            _engine.closeText(self.raw)
            self.raw = 0


class PdfPage:
    def __init__(self, document, index):
        self.raw = _engine.page(document.raw, index)
        if not self.raw:
            raise PdfiumError("Failed to load page.")

    def get_width(self):
        return _engine.width(self.raw)

    def get_height(self):
        return _engine.height(self.raw)

    def get_size(self):
        return self.get_width(), self.get_height()

    def get_rotation(self):
        turns = _engine.rotation(self.raw)
        if turns == -1:
            raise PdfiumError("Failed to get page rotation.")
        return turns * 90

    def get_bbox(self):
        box = _engine.bbox(self.raw)
        if box is None:
            raise PdfiumError("Failed to get page bounding box.")
        left, top, right, bottom = box.to_py()
        return left, bottom, right, top

    def get_textpage(self):
        return PdfTextPage(self)

    def get_objects(self, filter=None, max_depth=15, _form=0, _level=0):
        owner = _form or self.raw
        n = _engine.objects(owner, bool(_form))
        if n < 0:
            raise PdfiumError("Failed to get number of pageobjects.")
        for i in range(n):
            handle = _engine.object(owner, bool(_form), i)
            if not handle:
                raise PdfiumError("Failed to get pageobject.")
            item = PdfObject(handle)
            if not filter or item.type in filter:
                yield item
            if item.type == raw.FPDF_PAGEOBJ_FORM and _level < max_depth - 1:
                yield from self.get_objects(filter, max_depth, handle, _level + 1)

    def get_drawn(self):
        """Not in the original: what was drawn on the page by hand (engines.mjs, drawn)."""
        return _engine.drawn(self.raw).to_py()

    def render(self, scale=1, crop=(0, 0, 0, 0), grayscale=False):
        full_width = math.ceil(self.get_width() * scale)
        full_height = math.ceil(self.get_height() * scale)
        left, bottom, right, top = (math.ceil(c * scale) for c in crop)
        width, height = full_width - left - right, full_height - bottom - top
        if width < 1 or height < 1:
            raise ValueError("Crop exceeds page dimensions")
        flags = 0x01 | (0x08 if grayscale else 0)
        data = _engine.render(self.raw, 1 if grayscale else 2, width, height, -left, -top, full_width, full_height, flags)
        return PdfBitmap(data.to_bytes(), width, height, 1 if grayscale else 3)

    def close(self):
        if self.raw:
            _engine.closePage(self.raw)
            self.raw = 0


class PdfDocument:
    def __init__(self, data):
        self.raw = _engine.open(to_js(memoryview(bytes(data))))
        if not self.raw:
            raise PdfiumError(f"Failed to load document (PDFium code {_engine.lastError()}).")

    def __len__(self):
        return _engine.pages(self.raw)

    def __getitem__(self, index):
        return PdfPage(self, index)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        if self.raw:
            _engine.close(self.raw)
            self.raw = 0

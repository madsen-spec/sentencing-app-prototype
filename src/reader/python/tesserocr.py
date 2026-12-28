"""The part of tesserocr this reader uses, over the WebAssembly build of Tesseract."""

from pathlib import Path

from _colloquy_engines import tesseract as _engine
from pyodide.ffi import JsException, to_js


def tesseract_version():
    return "tesseract " + _engine.version()


class PyTessBaseAPI:
    def __init__(self, path="", lang="eng", oem=1):
        if lang != "eng" or oem != 1:
            raise RuntimeError("Only the packaged English data is supported")
        try:
            _engine.open(to_js(memoryview((Path(path) / "eng.traineddata").read_bytes())))
        except JsException as error:
            raise RuntimeError("Failed to init API") from error

    def SetPageSegMode(self, mode):
        _engine.mode(int(mode))

    def SetVariable(self, name, value):
        return bool(_engine.variable(name, value))

    def SetImage(self, image):
        if image.mode not in {"L", "RGB"}:
            image = image.convert("L")
        _engine.image(to_js(memoryview(image.tobytes())), image.width, image.height, len(image.getbands()))

    def SetSourceResolution(self, value):
        _engine.resolution(int(value))

    def GetUTF8Text(self):
        return _engine.text()

    def MeanTextConf(self):
        return _engine.confidence()

    def GetTSVText(self, page):
        return _engine.table(page)

    def Clear(self):
        _engine.clear()

    def ClearAdaptiveClassifier(self):
        _engine.forget()

    def End(self):
        _engine.end()

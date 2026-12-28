"""The part of onnxruntime this reader uses, over the WebAssembly build of the same engine."""

import json
from pathlib import Path

import numpy as np
from _colloquy_engines import onnx as _engine
from pyodide.ffi import to_js

__version__ = "1.31.1-wasm"


class SessionOptions:
    intra_op_num_threads = 1
    inter_op_num_threads = 1
    log_severity_level = 3


def _varint(data, at):
    value = shift = 0
    while True:
        byte = data[at]
        at += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, at
        shift += 7


def _fields(data):
    at, end = 0, len(data)
    while at < end:
        key, at = _varint(data, at)
        kind = key & 7
        if kind == 0:
            value, at = _varint(data, at)
        elif kind == 2:
            size, at = _varint(data, at)
            value = data[at : at + size]
            at += size
        elif kind == 5:
            value = data[at : at + 4]
            at += 4
        elif kind == 1:
            value = data[at : at + 8]
            at += 8
        else:
            raise RuntimeError("Unreadable model file")
        yield key >> 3, value


def _metadata(data):
    """ModelProto.metadata_props is field 14: pairs of key (1) and value (2)."""
    result = {}
    for number, value in _fields(memoryview(data)):
        if number == 14:
            pair = {n: bytes(v).decode("utf-8") for n, v in _fields(value)}
            result[pair.get(1, "")] = pair.get(2, "")
    return result


class _Value:
    def __init__(self, item):
        self.name = item["name"]
        self.shape = item["dims"]


class _Meta:
    def __init__(self, data):
        self.custom_metadata_map = _metadata(data)


class InferenceSession:
    def __init__(self, path, sess_options=None, providers=None):
        data = Path(path).read_bytes()
        self._meta = _Meta(data)
        self._id = _engine.create(to_js(memoryview(data)))
        about = json.loads(_engine.describe(self._id))
        self._inputs = [_Value(v) for v in about["inputs"]]
        self._outputs = [_Value(v) for v in about["outputs"]]

    def get_inputs(self):
        return self._inputs

    def get_outputs(self):
        return self._outputs

    def get_modelmeta(self):
        return self._meta

    def run(self, names, feeds):
        if names is not None or set(feeds) != {self._inputs[0].name}:
            raise ValueError("Unexpected model input")
        array = np.ascontiguousarray(next(iter(feeds.values())))
        if array.dtype != np.float32:
            raise ValueError("Unexpected model input type")
        out = _engine.run(self._id, to_js(memoryview(array.reshape(-1).view(np.uint8))), to_js(list(array.shape)))
        shape = tuple(out.shape.to_py())
        return [np.frombuffer(out.data.to_bytes(), np.float32).reshape(shape).copy()]

    def __del__(self):
        try:
            _engine.close(self._id)
        except Exception:
            pass

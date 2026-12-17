"""Backend Netbaca (Python). Satu titik masuk `invoke(cmd, args)` dipakai Windows (pywebview)
dan Android (Chaquopy) — perintahnya sama dengan yang dipanggil antarmuka `dist/app.js`."""
from __future__ import annotations

import base64
import json

from . import storage
from .layout import Line, structure
from .page_split import satu_halaman, sesuaikan_lebar

__version__ = "0.2.0"


def _structure_one_page(lines: list[Line], w: float, h: float) -> str:
    """Saring ke 1 halaman (buang halaman sebelah/serpihan), lalu susun strukturnya."""
    kept = satu_halaman(lines, w, h)
    kept, w = sesuaikan_lebar(kept, lines, w)
    return structure(kept, w, h)


def _structure_lines(lines, width, height) -> str:
    # Android: baris + kotak posisi dari ML Kit Text Recognition
    ls = [Line(str(l["text"]), float(l["x"]), float(l["y"]), float(l["w"]), float(l["h"])) for l in lines]
    return _structure_one_page(ls, float(width), float(height))


def _ocr_image(dataBase64: str) -> str:
    # Windows: baris + kotak posisi dari Windows.Media.Ocr (OcrWord.BoundingRect)
    from . import ocr_windows

    data = base64.b64decode(dataBase64.strip())
    lines, w, h = ocr_windows.recognize(data)
    return _structure_one_page(lines, w, h)


def _tts_speak(text: str) -> str:
    from . import tts_piper

    return base64.b64encode(tts_piper.speak_wav(text)).decode("ascii")


COMMANDS = {
    "get_settings": lambda: storage.get_settings(),
    "save_settings": lambda settings: storage.save_settings(settings),
    "list_documents": lambda: storage.list_documents(),
    "save_document": lambda doc: storage.save_document(doc),
    "delete_document": lambda id: storage.delete_document(id),
    "app_version": lambda: __version__,
    "structure_lines": _structure_lines,
    "ocr_image": _ocr_image,
    "tts_speak": _tts_speak,
}


def invoke(cmd: str, args: dict | None = None):
    fn = COMMANDS.get(cmd)
    if fn is None:
        raise ValueError(f"Perintah tidak dikenal: {cmd}")
    return fn(**(args or {}))


def invoke_json(cmd: str, args_json: str) -> str:
    """Versi JSON untuk Android: selalu mengembalikan {"ok": true, "value": ...} atau {"ok": false, "error": "..."}."""
    try:
        args = json.loads(args_json) if args_json else {}
        return json.dumps({"ok": True, "value": invoke(cmd, args)}, ensure_ascii=False)
    except Exception as e:  # pesan error ditampilkan ke pengguna
        return json.dumps({"ok": False, "error": str(e)}, ensure_ascii=False)

"""Penyimpanan Library & Pengaturan sebagai JSON di folder data aplikasi."""
from __future__ import annotations

import json
import os
import time
from pathlib import Path

DEFAULT_SETTINGS = {
    "speed": 1.0,           # 0.5 – 2.0
    "voice": "female",      # "female" | "male"
    "voice_engine": "natural",  # Android: "natural" (Piper, paket unduhan) | "system" (TTS bawaan HP)
    "text_size": "large",   # "normal" | "large" | "xlarge"
    "theme": "yellow",      # "yellow" | "white" | "dark_on_light"
    "camera_guide": True,
    "vibrate": True,
}

_data_dir: Path | None = None


def set_data_dir(path: str | os.PathLike) -> None:
    """Dipanggil Android (folder files aplikasi). Di Windows memakai %APPDATA%."""
    global _data_dir
    _data_dir = Path(path)


def data_dir() -> Path:
    d = _data_dir
    if d is None:
        base = os.environ.get("APPDATA") or str(Path.home())
        d = Path(base) / "id.netbaca.app"  # sama dengan versi lama → data lama tetap terbaca
    d.mkdir(parents=True, exist_ok=True)
    return d


def _now_ms() -> int:
    return int(time.time() * 1000)


def _read_json(name: str, default):
    try:
        return json.loads((data_dir() / name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def _write_json(name: str, value) -> None:
    path = data_dir() / name
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)  # tulis atomik agar file tidak rusak jika aplikasi tertutup


def get_settings() -> dict:
    s = dict(DEFAULT_SETTINGS)
    saved = _read_json("settings.json", {})
    if isinstance(saved, dict):
        s.update({k: v for k, v in saved.items() if k in DEFAULT_SETTINGS})
    return s


def save_settings(settings: dict) -> None:
    s = get_settings()
    s.update({k: v for k, v in (settings or {}).items() if k in DEFAULT_SETTINGS})
    _write_json("settings.json", s)


def _norm_doc(d: dict) -> dict:
    return {
        "id": int(d.get("id") or 0),
        "title": str(d.get("title") or ""),
        "pages": [str(p) for p in (d.get("pages") or [])],
        "updated_ms": int(d.get("updated_ms") or 0),
        "last_page": int(d.get("last_page") or 0),
    }


def _read_docs() -> list[dict]:
    docs = _read_json("library.json", [])
    return [_norm_doc(d) for d in docs if isinstance(d, dict)] if isinstance(docs, list) else []


def list_documents() -> list[dict]:
    return sorted(_read_docs(), key=lambda d: d["updated_ms"], reverse=True)


def save_document(doc: dict) -> dict:
    doc = _norm_doc(doc or {})
    doc["updated_ms"] = _now_ms()
    if doc["id"] == 0:
        doc["id"] = doc["updated_ms"]
    docs = _read_docs()
    for i, d in enumerate(docs):
        if d["id"] == doc["id"]:
            docs[i] = doc
            break
    else:
        docs.append(doc)
    _write_json("library.json", docs)
    return doc


def delete_document(id: int) -> None:
    _write_json("library.json", [d for d in _read_docs() if d["id"] != int(id)])

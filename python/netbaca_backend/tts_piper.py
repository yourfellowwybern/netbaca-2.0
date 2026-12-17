"""Suara bahasa Indonesia offline dengan Piper (Windows). Mengembalikan WAV."""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

MODEL = "id_ID-news_tts-medium.onnx"


def tts_dir() -> Path | None:
    """Folder `tts/` (berisi piper/piper.exe + model suara): di sebelah aplikasi atau di folder proyek."""
    here = Path(__file__).resolve()
    candidates = [
        Path(getattr(sys, "_MEIPASS", "")) / "tts" if getattr(sys, "_MEIPASS", None) else None,
        Path(sys.executable).parent / "tts",
        here.parents[2] / "tts",  # <proyek>/tts
    ]
    for c in candidates:
        if c and (c / "piper" / "piper.exe").exists() and (c / MODEL).exists():
            return c
    return None


def speak_wav(text: str) -> bytes:
    text = " ".join((text or "").split())
    if not text:
        raise ValueError("Teks kosong")
    d = tts_dir()
    if d is None:
        raise RuntimeError("Mesin suara Indonesia (Piper) tidak ditemukan.")
    out = Path(tempfile.gettempdir()) / f"netbaca_tts_{os.getpid()}_{time.time_ns()}.wav"
    try:
        proc = subprocess.run(
            [str(d / "piper" / "piper.exe"), "--model", str(d / MODEL), "--output_file", str(out)],
            input=text.encode("utf-8"),
            cwd=str(d / "piper"),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            timeout=60,
        )
        if proc.returncode != 0 or not out.exists():
            raise RuntimeError("Piper gagal membuat suara.")
        return out.read_bytes()
    finally:
        try:
            out.unlink()
        except OSError:
            pass

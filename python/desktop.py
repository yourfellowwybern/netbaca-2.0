"""Netbaca untuk Windows: jendela pywebview (WebView2) yang menampilkan antarmuka `dist/`
dan meneruskan perintah ke backend Python.

Jalankan:  .venv\\Scripts\\python.exe python\\desktop.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import webview

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import netbaca_backend as backend  # noqa: E402


class Api:
    """Dipanggil dari JavaScript: window.pywebview.api.invoke(cmd, args)."""

    def invoke(self, cmd: str, args: dict | None = None):
        return backend.invoke(cmd, args or {})


def _allow_camera(window) -> None:
    """WebView2 (Windows): izinkan kamera tanpa dialog, karena pywebview tidak menangani izin ini."""
    def on_ready(sender, args):
        from Microsoft.Web.WebView2.Core import CoreWebView2PermissionKind, CoreWebView2PermissionState

        def on_permission(_s, a):
            if a.PermissionKind == CoreWebView2PermissionKind.Camera:
                a.State = CoreWebView2PermissionState.Allow

        sender.CoreWebView2.PermissionRequested += on_permission

    def before_show():
        try:
            window.native.webview.CoreWebView2InitializationCompleted += on_ready
        except AttributeError:
            pass  # bukan WebView2 (mis. platform lain)

    window.events.before_show += before_show


def main() -> None:
    window = webview.create_window(
        "Netbaca",
        url=str(ROOT / "dist" / "index.html"),
        js_api=Api(),
        width=430,
        height=900,
        min_size=(360, 640),
        background_color="#0B0B0F",
    )
    _allow_camera(window)
    # http_server: halaman dilayani dari http://127.0.0.1 (konteks aman → kamera boleh dipakai)
    webview.start(http_server=True, private_mode=False)


if __name__ == "__main__":
    main()

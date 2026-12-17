"""OCR bawaan Windows (Windows.Media.Ocr) — offline, memberi posisi tiap baris."""
from __future__ import annotations

import asyncio

from .layout import Line


async def _recognize(data: bytes):
    from winrt.windows.globalization import Language
    from winrt.windows.graphics.imaging import BitmapDecoder, BitmapPixelFormat, SoftwareBitmap
    from winrt.windows.media.ocr import OcrEngine
    from winrt.windows.storage.streams import DataWriter, InMemoryRandomAccessStream

    # Pilih mesin: Indonesia bila ada, lalu bahasa profil pengguna, lalu bahasa apa pun yang terpasang.
    engine = None
    try:
        lang = Language("id")
        if OcrEngine.is_language_supported(lang):
            engine = OcrEngine.try_create_from_language(lang)
    except Exception:
        engine = None
    if engine is None:
        engine = OcrEngine.try_create_from_user_profile_languages()
    if engine is None:
        for lang in OcrEngine.available_recognizer_languages:
            engine = OcrEngine.try_create_from_language(lang)
            if engine is not None:
                break
    if engine is None:
        raise RuntimeError("OCR Windows tidak punya bahasa terpasang.")

    stream = InMemoryRandomAccessStream()
    writer = DataWriter(stream)
    writer.write_bytes(data)
    await writer.store_async()
    writer.detach_stream()
    stream.seek(0)

    decoder = await BitmapDecoder.create_async(stream)
    bmp = await decoder.get_software_bitmap_async()
    bmp = SoftwareBitmap.convert(bmp, BitmapPixelFormat.BGRA8)
    width, height = float(bmp.pixel_width), float(bmp.pixel_height)

    result = await engine.recognize_async(bmp)
    lines: list[Line] = []
    for line in result.lines:
        rects = [w.bounding_rect for w in line.words]
        if not rects:
            continue
        x0 = min(r.x for r in rects)
        y0 = min(r.y for r in rects)
        x1 = max(r.x + r.width for r in rects)
        y1 = max(r.y + r.height for r in rects)
        lines.append(Line(line.text, x0, y0, x1 - x0, y1 - y0))
    return lines, width, height


def recognize(data: bytes) -> tuple[list[Line], float, float]:
    """Baris + ukuran gambar. Melempar RuntimeError bila OCR tidak tersedia."""
    try:
        return asyncio.run(_recognize(data))
    except ImportError as e:
        raise RuntimeError("OCR Windows tidak tersedia (paket winrt belum terpasang).") from e

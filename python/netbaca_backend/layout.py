"""Deteksi struktur halaman buku dari baris OCR + posisinya.

Hasilnya teks berstruktur:
    "# Judul"            → judul / sub-judul
    paragraf biasa       → dipisah baris kosong
    "- butir" / "1. xx"  → item daftar (satu baris per item)
"""
from __future__ import annotations

from dataclasses import dataclass

BULLETS = "•·▪●*-–—"
HEADING_WORDS = {"bab", "chapter", "bagian", "pasal", "daftar", "kata", "prakata"}


@dataclass
class Line:
    text: str
    x: float
    y: float
    w: float
    h: float


def _median(v: list[float]) -> float:
    s = sorted(v)
    return s[len(s) // 2]


def _percentile(v: list[float], p: float) -> float:
    s = sorted(v)
    return s[int((len(s) - 1) * p + 0.5)]


def _ends_sentence(s: str) -> bool:
    return s.rstrip()[-1:] in ('.', '!', '?', ':', '"', '”', '…', ')', ';')


def list_item(s: str) -> str | None:
    """Penanda butir daftar. Mengembalikan teks item yang sudah dinormalkan."""
    t = s.strip()
    if not t:
        return None
    first = t[0]
    rest = t[1:]
    if first in BULLETS and rest.startswith(" ") and rest.strip():
        return f"- {rest.strip()}"
    digits = ""
    for c in t:
        if c.isascii() and c.isdigit():
            digits += c
        else:
            break
    if 1 <= len(digits) <= 2:
        r = t[len(digits):]
        if (r.startswith(". ") or r.startswith(") ")) and r[2:].strip():
            return f"{digits}. {r[2:].strip()}"
    if first.isalpha() and rest.startswith(") ") and len(t) > 4:
        return f"{first}) {rest[2:].strip()}"
    return None


def _is_page_number(s: str) -> bool:
    t = "".join(c for c in s if c not in "-–—. ")
    return bool(t) and len(t) <= 4 and all(c.isascii() and c.isdigit() for c in t)


def _join(cur: str, nxt: str) -> str:
    nxt = nxt.strip()
    lower = bool(nxt) and nxt[0].islower()
    if cur.endswith("-") and lower and len(cur) > 1:
        return cur[:-1] + nxt  # sambungkan kata yang terpotong di akhir baris
    return f"{cur} {nxt}" if cur else nxt


def structure(lines: list[Line], img_w: float, img_h: float) -> str:
    """Ubah baris OCR + posisi menjadi teks berstruktur."""
    ls: list[Line] = []
    for l in lines:
        text = " ".join(l.text.split())
        if not any(c.isalnum() for c in text):
            continue
        cy = l.y + l.h / 2
        # buang nomor halaman di tepi atas/bawah
        if _is_page_number(text) and img_h > 0 and (cy < 0.1 * img_h or cy > 0.9 * img_h):
            continue
        ls.append(Line(text, l.x, l.y, l.w, l.h))
    if not ls:
        return ""

    mh = max(_median([l.h for l in ls]), 1.0)
    left = _percentile([l.x for l in ls], 0.25)
    right = _percentile([l.x + l.w for l in ls], 0.9)
    col_w = max(right - left, 1.0)
    page_cx = img_w / 2 if img_w > 0 else left + col_w / 2

    def heading_like(l: Line) -> bool:
        t = l.text
        n = len(t.split())
        if list_item(t) is not None or n == 0:
            return False
        letters = [c for c in t if c.isalpha()]
        caps = len(letters) >= 3 and all(c.isupper() for c in letters) and n <= 12
        big = l.h >= 1.3 * mh and n <= 15
        keyword = t.split()[0].lower() in HEADING_WORDS and n <= 8 and not t.endswith(".")
        centered = (
            abs((l.x + l.w / 2) - page_cx) < 0.05 * max(img_w, 1.0)
            and l.w < 0.75 * col_w
            and l.x > left + 0.08 * col_w
            and t[-1:] not in (".", ",", ";", ":")
            and len(t) <= 70
        )
        return caps or big or keyword or centered

    blocks: list[list[str]] = []  # [jenis, teks]; jenis: "h" | "p" | "li"
    open_para = False
    for i, l in enumerate(ls):
        prev = ls[i - 1] if i > 0 else None
        gap = l.y - (prev.y + prev.h) if prev else 0.0
        big_gap = gap > 0.7 * mh
        indent = 1.0 * mh < l.x - left < 0.25 * col_w

        if heading_like(l):
            merge = (
                prev is not None
                and gap <= max(l.h, prev.h)
                and blocks and blocks[-1][0] == "h"
                and heading_like(prev)
            )
            if merge:
                blocks[-1][1] = _join(blocks[-1][1], l.text)
            else:
                blocks.append(["h", l.text])
            open_para = False
            continue

        item = list_item(l.text)
        if item is not None:
            blocks.append(["li", item])
            open_para = False
            continue

        # lanjutan baris item daftar
        if not big_gap and not indent and blocks and blocks[-1][0] == "li":
            blocks[-1][1] = _join(blocks[-1][1], l.text)
            continue

        prev_short = prev is not None and prev.x + prev.w < right - 4.0 * mh
        prev_end = prev is not None and _ends_sentence(prev.text)
        if not open_para or big_gap or (indent and prev is not None) or (prev_short and prev_end):
            blocks.append(["p", l.text])
            open_para = True
        else:
            blocks[-1][1] = _join(blocks[-1][1], l.text)

    out = []
    for i, (kind, text) in enumerate(blocks):
        if i > 0:
            out.append("\n" if kind == "li" and blocks[i - 1][0] == "li" else "\n\n")
        out.append(f"# {text}" if kind == "h" else text)
    return "".join(out)

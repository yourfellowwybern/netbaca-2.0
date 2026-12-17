"""Saring hasil OCR supaya hanya 1 halaman yang dibaca.

Masalah yang ditangani:
  1. Buku terbuka: dua halaman berdampingan ikut terfoto → pilih satu sisi saja.
  2. Serpihan halaman lain (halaman sebelah / tumpukan di bawah) yang menyembul di tepi foto → dibuang.

Hanya memakai library standar. Masukan & keluaran berupa daftar `Line` (teks + kotak posisi dalam piksel).
Urutan baris tidak diubah; baris yang tidak dipilih cukup dibuang.
"""
from __future__ import annotations

from .layout import Line

# Batas-batas (dalam pecahan lebar/tinggi). Dipilih agar halaman tunggal biasa tidak terpotong.
TEPI = 0.02          # baris dianggap "menempel tepi" bila berjarak ≤ 2% dari tepi gambar
SERPIHAN_MAKS = 0.15  # kelompok di tepi dengan isi < 15% dari total huruf dianggap serpihan
CELAH_LEBAR = 0.10    # celah ≥ 10% lebar teks → pasti lipatan buku (dua halaman)
CELAH_SEDANG = 0.05   # celah ≥ 5% lebar teks → lipatan, asalkan area teks melebar (bukan tegak)
DOMINAN = 2.0         # sisi dengan huruf ≥ 2× sisi lain langsung dipilih


def _bobot(ls: list[Line]) -> int:
    """Jumlah huruf/angka — ukuran 'banyaknya isi'."""
    return sum(sum(c.isalnum() for c in l.text) for l in ls)


def _median(v: list[float]) -> float:
    s = sorted(v)
    return s[len(s) // 2] if s else 0.0


def _kelompok(ls: list[Line], sumbu: str, celah_min: float) -> list[list[Line]]:
    """Kelompokkan baris yang saling bersambung pada satu sumbu ('x' = kiri-kanan, 'y' = atas-bawah).

    Dua baris masuk kelompok yang sama bila rentangnya bertumpuk atau berjarak < celah_min.
    """
    def rentang(l: Line) -> tuple[float, float]:
        return (l.x, l.x + l.w) if sumbu == "x" else (l.y, l.y + l.h)

    urut = sorted(ls, key=lambda l: rentang(l)[0])
    grup: list[list[Line]] = []
    ujung = None
    for l in urut:
        a, b = rentang(l)
        if ujung is None or a - ujung >= celah_min:
            grup.append([l])
            ujung = b
        else:
            grup[-1].append(l)
            ujung = max(ujung, b)
    return grup


def _batas(ls: list[Line]) -> tuple[float, float, float, float]:
    """Kotak pembungkus semua baris: (x0, y0, x1, y1)."""
    return (min(l.x for l in ls), min(l.y for l in ls),
            max(l.x + l.w for l in ls), max(l.y + l.h for l in ls))


def _buang_serpihan(ls: list[Line], sumbu: str, ukuran: float, celah_min: float) -> list[Line]:
    """Buang kelompok kecil yang menempel di tepi gambar (potongan halaman lain)."""
    if ukuran <= 0:
        return ls
    grup = _kelompok(ls, sumbu, celah_min)
    if len(grup) < 2:
        return ls
    total = _bobot(ls) or 1
    simpan: list[Line] = []
    for g in grup:
        x0, y0, x1, y1 = _batas(g)
        a, b = (x0, x1) if sumbu == "x" else (y0, y1)
        di_tepi = a <= TEPI * ukuran or b >= (1 - TEPI) * ukuran
        if di_tepi and _bobot(g) < SERPIHAN_MAKS * total:
            continue  # serpihan → buang
        simpan.extend(g)
    return simpan or ls


def _pilih_sisi(ls: list[Line], img_w: float, celah_min: float) -> list[Line]:
    """Jika ada lipatan buku (celah vertikal lebar), pilih satu halaman saja."""
    grup = _kelompok(ls, "x", celah_min)
    if len(grup) < 2:
        return ls
    # cari celah terlebar di antara kelompok yang berurutan dari kiri ke kanan
    best_i, best_gap = -1, 0.0
    for i in range(len(grup) - 1):
        # kelompok sudah urut & tidak bertumpuk → celah = awal kelompok berikut − ujung kelompok ini
        gap = _batas(grup[i + 1])[0] - _batas(grup[i])[2]
        if gap > best_gap:
            best_i, best_gap = i, gap
    x0, y0, x1, y1 = _batas(ls)
    lebar, tinggi = max(x1 - x0, 1.0), max(y1 - y0, 1.0)
    # Pengaman untuk halaman tunggal 2 kolom: celah antar-kolom sempit & area teksnya tegak.
    lipatan = best_gap >= CELAH_LEBAR * lebar or (best_gap >= CELAH_SEDANG * lebar and lebar >= tinggi)
    if not lipatan:
        return ls
    kiri = [l for g in grup[: best_i + 1] for l in g]
    kanan = [l for g in grup[best_i + 1:] for l in g]
    bk, bn = _bobot(kiri), _bobot(kanan)
    if bk >= DOMINAN * bn:
        pilih = kiri
    elif bn >= DOMINAN * bk:
        pilih = kanan
    else:
        # isinya seimbang → pilih halaman yang paling dekat ke tengah bidikan
        tengah = img_w / 2 if img_w > 0 else (x0 + x1) / 2
        ck = (_batas(kiri)[0] + _batas(kiri)[2]) / 2
        cn = (_batas(kanan)[0] + _batas(kanan)[2]) / 2
        pilih = kiri if abs(ck - tengah) <= abs(cn - tengah) else kanan
    keep = {id(l) for l in pilih}
    return [l for l in ls if id(l) in keep]


def satu_halaman(lines: list[Line], img_w: float, img_h: float) -> list[Line]:
    """Kembalikan baris milik satu halaman saja (urutan asli dipertahankan).

    Langkah: buang serpihan di tepi kiri/kanan → pilih satu sisi bila ada lipatan buku →
    buang lagi serpihan kiri/kanan yang tersisa → buang serpihan di tepi atas/bawah.
    """
    ls = [l for l in lines if l.text.strip() and l.w > 0 and l.h > 0]
    if len(ls) < 2:
        return list(lines)
    mh = max(_median([l.h for l in ls]), 1.0)
    celah_x = max(0.5 * mh, 0.01 * img_w)   # jarak minimum antar-kolom/halaman
    celah_y = max(2.0 * mh, 0.03 * img_h)   # jarak minimum ke serpihan atas/bawah (lebih dari jarak paragraf)

    ls = _buang_serpihan(ls, "x", img_w, celah_x)
    ls = _pilih_sisi(ls, img_w, celah_x)
    ls = _buang_serpihan(ls, "x", img_w, celah_x)
    ls = _buang_serpihan(ls, "y", img_h, celah_y)
    keep = {id(l) for l in ls}
    return [l for l in lines if id(l) in keep]


def sesuaikan_lebar(lines: list[Line], asli: list[Line], img_w: float) -> tuple[list[Line], float]:
    """Setelah satu sisi buku dipilih, anggap lebar gambar = lebar halaman itu saja.

    Perlu agar deteksi judul di tengah (layout.structure) tetap benar pada halaman kiri/kanan.
    Hanya diterapkan bila area teks menyempit jauh (tanda ada halaman yang dibuang).
    """
    if not lines or not asli or img_w <= 0:
        return lines, img_w
    x0, _, x1, _ = _batas(lines)
    a0, _, a1, _ = _batas(asli)
    if (x1 - x0) >= 0.75 * (a1 - a0):
        return lines, img_w
    tepi = 0.08 * (x1 - x0)  # perkiraan margin halaman
    geser = max(x0 - tepi, 0.0)
    baru = [Line(l.text, l.x - geser, l.y, l.w, l.h) for l in lines]
    return baru, (x1 - x0) + 2 * tepi

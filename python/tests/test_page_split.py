"""Tes penyaringan 1 halaman (page_split). Jalankan dari folder proyek:
    python -m unittest discover -s python\\tests -v
Semua data di sini buatan (kotak baris sintetis), tidak butuh gambar atau OCR."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import netbaca_backend as backend  # noqa: E402
from netbaca_backend.layout import Line  # noqa: E402
from netbaca_backend.page_split import satu_halaman  # noqa: E402

KALIMAT = "Ini adalah baris teks pada halaman buku yang sedang dibaca"


def halaman(tanda: str, x0: float, y0: float, lebar: float, n: int, tinggi: float = 30, jarak: float = 45):
    """Buat n baris teks berurutan; setiap baris diberi `tanda` agar asal halamannya bisa dicek."""
    return [Line(f"{tanda} {KALIMAT} {i}", x0, y0 + i * jarak, lebar, tinggi) for i in range(n)]


def tanda_tersisa(lines):
    return {l.text.split()[0] for l in lines}


class SatuHalamanTest(unittest.TestCase):
    def test_satu_halaman_tidak_berubah(self):
        # Halaman tunggal + judul di tengah + kepala halaman (tidak menempel tepi) → semua tetap.
        ls = [Line("KIRI BAB 1", 500, 100, 200, 40)] + halaman("KIRI", 150, 200, 900, 25)
        out = satu_halaman(ls, 1200, 1700)
        self.assertEqual(out, ls)

    def test_dua_halaman_seimbang_pilih_yang_dekat_tengah(self):
        # Buku terbuka, isi kedua halaman sama banyak. Halaman kiri lebih dekat ke tengah bidikan.
        kiri = halaman("KIRI", 300, 150, 850, 20)     # pusat x = 725 (jarak 475 dari 1200)
        kanan = halaman("KANAN", 1300, 150, 850, 20)  # pusat x = 1725 (jarak 525 dari 1200)
        out = satu_halaman(kiri + kanan, 2400, 1600)
        self.assertEqual(tanda_tersisa(out), {"KIRI"})
        self.assertEqual(len(out), 20)

    def test_dua_halaman_pilih_isi_lebih_banyak(self):
        # Halaman kanan penuh, halaman kiri hanya sedikit baris → pilih kanan.
        kiri = halaman("KIRI", 100, 150, 850, 6)
        kanan = halaman("KANAN", 1250, 150, 850, 22)
        out = satu_halaman(kiri + kanan, 2400, 1600)
        self.assertEqual(tanda_tersisa(out), {"KANAN"})

    def test_urutan_baris_dipertahankan(self):
        # ML Kit bisa mengirim baris berselang-seling; urutan asli baris yang dipilih tidak boleh berubah.
        kiri = halaman("KIRI", 300, 150, 850, 10)
        kanan = halaman("KANAN", 1300, 150, 850, 10)
        campur = [l for pair in zip(kiri, kanan) for l in pair]
        out = satu_halaman(campur, 2400, 1600)
        self.assertEqual(out, kiri)

    def test_serpihan_di_tepi_kanan_dibuang(self):
        # Potongan kata dari halaman sebelah yang menyembul di tepi kanan foto.
        utama = halaman("UTAMA", 100, 150, 850, 25)
        serpihan = [Line(f"SERPIH ny{i}", 1150, 200 + i * 45, 50, 30) for i in range(4)]
        out = satu_halaman(utama + serpihan, 1200, 1700)
        self.assertEqual(tanda_tersisa(out), {"UTAMA"})

    def test_serpihan_halaman_bawah_dibuang(self):
        # Halaman di tumpukan bawah terlihat sedikit di tepi bawah foto.
        utama = halaman("UTAMA", 150, 150, 900, 20)
        serpihan = [Line("SERPIH dari halaman bawah", 300, 1665, 500, 35)]
        out = satu_halaman(utama + serpihan, 1200, 1700)
        self.assertEqual(tanda_tersisa(out), {"UTAMA"})

    def test_halaman_tunggal_dua_kolom_tidak_dipisah(self):
        # Satu halaman bertata letak 2 kolom (celah sempit, area teks tegak) → kedua kolom tetap dibaca.
        k1 = halaman("KOL1", 100, 150, 470, 30)
        k2 = halaman("KOL2", 630, 150, 470, 30)
        out = satu_halaman(k1 + k2, 1200, 1700)
        self.assertEqual(tanda_tersisa(out), {"KOL1", "KOL2"})

    def test_terlalu_sedikit_baris(self):
        self.assertEqual(satu_halaman([], 100, 100), [])
        one = [Line("A satu baris", 10, 10, 50, 10)]
        self.assertEqual(satu_halaman(one, 100, 100), one)

    def test_lewat_perintah_structure_lines(self):
        # Jalur Android: JS → invoke('structure_lines') → teks hanya dari 1 halaman.
        kiri = halaman("KIRI", 300, 150, 850, 12)
        kanan = halaman("KANAN", 1300, 150, 850, 12)
        rows = [{"text": l.text, "x": l.x, "y": l.y, "w": l.w, "h": l.h} for l in kiri + kanan]
        text = backend.invoke("structure_lines", {"lines": rows, "width": 2400, "height": 1600})
        self.assertIn("KIRI", text)
        self.assertNotIn("KANAN", text)


if __name__ == "__main__":
    unittest.main()

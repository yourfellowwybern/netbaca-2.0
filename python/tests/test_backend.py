"""Tes backend Netbaca. Jalankan:  .venv\\Scripts\\python.exe -m unittest discover -s python\\tests -v
Tes OCR Windows memakai gambar di env NETBACA_TEST_IMG (dilewati jika tidak ada)."""
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import netbaca_backend as backend  # noqa: E402
from netbaca_backend import layout, storage  # noqa: E402

L = layout.Line


class LayoutTest(unittest.TestCase):
    def test_structure(self):
        lines = [
            L("BAB 1", 300, 100, 100, 40),
            L("Pendahuluan", 280, 150, 140, 40),
            L("Ini adalah paragraf pertama yang cukup pan-", 100, 250, 500, 20),
            L("jang dan terbagi dua baris.", 100, 275, 250, 20),
            L("Paragraf kedua dimulai di sini dengan jarak.", 100, 330, 500, 20),
            L("- butir satu", 100, 360, 150, 20),
            L("2. butir dua", 100, 385, 150, 20),
            L("12", 340, 1100, 20, 20),
        ]
        self.assertEqual(
            layout.structure(lines, 700, 1200),
            "# BAB 1 Pendahuluan\n\nIni adalah paragraf pertama yang cukup panjang dan terbagi dua baris."
            "\n\nParagraf kedua dimulai di sini dengan jarak.\n\n- butir satu\n2. butir dua",
        )

    def test_structure_lines_command(self):
        out = backend.invoke("structure_lines", {
            "lines": [{"text": "Halo dunia.", "x": 10, "y": 10, "w": 200, "h": 20}],
            "width": 400, "height": 600,
        })
        self.assertEqual(out, "Halo dunia.")


class StorageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        storage.set_data_dir(self.tmp.name)

    def tearDown(self):
        storage._data_dir = None
        self.tmp.cleanup()

    def test_documents_roundtrip(self):
        d = backend.invoke("save_document", {"doc": {"id": 0, "title": "Uji", "pages": ["a"], "last_page": 0, "updated_ms": 0}})
        self.assertTrue(d["id"] > 0)
        self.assertEqual([x["title"] for x in backend.invoke("list_documents")], ["Uji"])
        d["pages"].append("b")
        backend.invoke("save_document", {"doc": d})
        self.assertEqual(backend.invoke("list_documents")[0]["pages"], ["a", "b"])
        backend.invoke("delete_document", {"id": d["id"]})
        self.assertEqual(backend.invoke("list_documents"), [])

    def test_settings(self):
        self.assertEqual(backend.invoke("get_settings")["theme"], "yellow")
        backend.invoke("save_settings", {"settings": {"theme": "white", "speed": 1.5}})
        s = backend.invoke("get_settings")
        self.assertEqual((s["theme"], s["speed"]), ("white", 1.5))

    def test_invoke_json_error(self):
        self.assertIn('"ok": false', backend.invoke_json("tidak_ada", "{}"))


@unittest.skipUnless(os.environ.get("NETBACA_TEST_IMG"), "set NETBACA_TEST_IMG untuk tes OCR")
class WindowsOcrTest(unittest.TestCase):
    def test_ocr_page(self):
        from netbaca_backend import ocr_windows
        data = Path(os.environ["NETBACA_TEST_IMG"]).read_bytes()
        lines, w, h = ocr_windows.recognize(data)
        text = layout.structure(lines, w, h)
        print("\n" + text)
        self.assertTrue(text.startswith("# BAB 1"))
        self.assertIn("- Majalah dan koran", text)


if __name__ == "__main__":
    unittest.main()

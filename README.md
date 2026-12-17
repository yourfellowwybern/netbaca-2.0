# Netbaca

Aplikasi baca untuk tunanetra: pindai halaman buku dengan kamera → kenali teks (OCR) → susun struktur
(judul, paragraf, daftar) → bacakan dengan suara. Berjalan **100% offline**.

## Struktur proyek
| Folder | Isi |
|---|---|
| `dist/` | Antarmuka (HTML/CSS/JS) — dipakai bersama oleh Windows & Android |
| `python/netbaca_backend/` | Backend Python: Library & Pengaturan (JSON), deteksi struktur halaman (`layout.py`), OCR Windows, suara Piper |
| `python/desktop.py` | Peluncur Windows (pywebview / WebView2) |
| `python/tests/` | Tes backend (`page.png` = halaman uji) |
| `android/` | Proyek Android Studio: WebView + Python (Chaquopy) + ML Kit (OCR) + Piper/sherpa-onnx (suara) dengan cadangan TextToSpeech |
| `tts/` | Piper + model suara Indonesia (khusus Windows) |

## Windows
Prasyarat: Python 3.12 (di sini terpasang di `D:\Python312`).
```
D:\Python312\python.exe -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe python\desktop.py
```
Tes: `.venv\Scripts\python.exe -m unittest discover -s python\tests -v`
(set `NETBACA_TEST_IMG=python\tests\page.png` untuk ikut menguji OCR Windows).

- OCR: Windows.Media.Ocr. Pasang paket bahasa di Windows untuk hasil terbaik.
- Suara: Piper (`tts/`), cadangan suara bawaan Windows.
- Data: `%APPDATA%\id.netbaca.app\` (`library.json`, `settings.json`).

## Android
Lokasinya di folder `android/`.

| Komponen | Teknologi |
|---|---|
| Bahasa | **Kotlin** (1 file `.kt`) dan XML (layout serta resource) |
| Build | **Gradle** (Kotlin DSL, `.gradle.kts`) |
| Tampilan | **Android WebView** (AndroidX WebKit) yang memuat UI dari `dist/` |
| Menjalankan Python di Android | **Chaquopy** (Python 3.12 di dalam APK) |
| Pemindai halaman | **Google ML Kit Document Scanner** (diunduh lewat Google Play services; cadangan: kamera biasa) |
| OCR (pengenalan teks) | **Google ML Kit Text Recognition**, model dibundel sehingga offline |
| Penyaring 1 halaman | `python/netbaca_backend/page_split.py` (buang halaman sebelah & serpihan di tepi) |
| Suara | **Piper** (`id_ID-news_tts-medium`) lewat **sherpa-onnx** — paket suara opsional yang diunduh; cadangan: **Android TextToSpeech** bawaan HP |
| Library pendukung | AndroidX AppCompat, Activity KTX, Material Components, sherpa-onnx (AAR di `android/app/libs/`), Apache Commons Compress (membuka `.tar.bz2`) |

Buka folder `android/` di Android Studio, atau dari terminal:
```
cd android
gradlew.bat :app:assembleDebug        # APK debug
gradlew.bat :app:assembleRelease      # APK release (lalu tanda tangani dengan apksigner)
```
- `app/build.gradle.kts` → `buildPython("D:/Python312/python.exe")`: ubah jika Python 3.12 ada di lokasi lain.
- OCR: Google ML Kit Text Recognition (model dibundel, offline).
- APK **release hanya arm64-v8a**; APK **debug** juga memuat x86_64 (emulator). Atur di `abiFilters` pada `app/build.gradle.kts`.

### Android: Suara
Ada dua suara; pengguna memilihnya di **Pengaturan → Suara → Mesin suara**.

| Suara | Cara kerja |
|---|---|
| **Suara natural** (utama) | Piper `id_ID-news_tts-medium` berjalan offline lewat sherpa-onnx. Modelnya **tidak ada di APK**: pengguna menekan **"Unduh suara natural (±64 MB)"** di Pengaturan (ada progres dan tombol Batal). |
| **Suara bawaan HP** (cadangan) | Android TextToSpeech, nada 1.0 dan kecepatan ×0.9. Dipakai bila paket belum diunduh, gagal dimuat, atau error saat sintesis (aplikasi tidak macet). Pasang data suara Indonesia di Pengaturan HP → Bahasa → Output text-to-speech. |

Detail teknis:
- Internet hanya dipakai **sekali** untuk mengunduh paket (izin `INTERNET` ada di manifest). Setelah itu 100% offline.
- Paket disimpan di `filesDir/voice/piper-id/` (model `.onnx`, `tokens.txt`, `espeak-ng-data/`). Unduhan diperiksa ukuran dan SHA-256-nya sebelum dibuka; bila tidak cocok, ditolak.
- **URL, ukuran, dan hash paket ada di satu tempat:** konstanta di `VoicePack.kt` (`PACK_URL`, `PACK_BYTES`, `PACK_SHA256`). Mengganti model berarti mengubah tiga konstanta itu (dan `MODEL_FILE`).
- Kode: `VoicePack.kt` (unduh/cek/pasang), `PiperBridge.kt` (mesin Piper + jembatan JavaScript `window.NetbacaPiper`). Model dimuat sekali saat pertama dibutuhkan, berjalan di thread terpisah, dan dilepas setelah ±90 detik tidak dipakai atau saat memori HP menipis.
- Di `dist/app.js`, teks dipecah per kalimat sebelum sintesis; hasil disimpan di cache dan kalimat berikutnya disiapkan lebih dulu. Kecepatan baca memakai `playbackRate` + `preservesPitch`.
- **Mengapa sherpa-onnx v1.12.40, bukan v2.x:** sejak v2.0.0 sherpa-onnx membuang espeak-ng, padahal model Piper Indonesia memakainya untuk mengubah teks menjadi fonem. Jangan naik ke v2.x tanpa menyiapkan lexicon/fonemisasi sendiri.
- Windows tidak berubah: tetap memakai Piper dari folder `tts/` lewat backend Python.

## Catatan
- Kode Rust/Tauri lama sudah tidak dipakai (arsip di `D:\Netbaca-share\arsip-rust`).
- Lisensi proyek di layar Lisensi diisi "MIT" sementara; ganti di `dist/app.js` (`viewLicense`).

package id.netbaca.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import com.chaquo.python.Python
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject

/**
 * Wadah Android: WebView menampilkan antarmuka (folder dist/ → assets), backend Python dijalankan
 * lewat Chaquopy. Kotlin hanya menyediakan hal yang butuh API Android: kamera, ML Kit, dan TTS.
 */
class MainActivity : AppCompatActivity() {
  private lateinit var web: WebView
  private var pendingCamera: PermissionRequest? = null

  private val askCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
    pendingCamera?.let { if (granted) it.grant(it.resources) else it.deny() }
    pendingCamera = null
  }

  // ---------- Pemindai dokumen Google (ML Kit Document Scanner) ----------
  // PENTING: HP RAM kecil (mis. Redmi Note 9) sering mematikan aplikasi kita saat layar pemindai Google
  // terbuka. Android lalu membuat ulang Activity & memuat ulang WebView. Karena itu hasil pindai TIDAK
  // boleh bergantung pada data di memori: hasil langsung disalin ke file (filesDir/scan_pending.jpg),
  // lalu JavaScript mengambilnya — baik di halaman yang sama maupun setelah halaman dimuat ulang.

  // Nomor permintaan dari JavaScript yang sedang menunggu (0 = tidak ada / halaman sudah dimuat ulang).
  private var scanId = 0
  // "Pemindai sedang terbuka" — disimpan ke savedInstanceState agar bertahan saat Activity dibuat ulang.
  private var scanning = false
  // Hasil pindai sedang disalin ke file (dibaca JavaScript lewat pendingState()).
  @Volatile private var writing = false

  private val pendingFile by lazy { java.io.File(filesDir, "scan_pending.jpg") }

  // Didaftarkan tanpa syarat saat Activity dibuat → hasil tetap diterima walau Activity dibuat ulang.
  private val scanLauncher = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r ->
    val id = scanId; scanId = 0; scanning = false
    val pages = try { GmsDocumentScanningResult.fromActivityResultIntent(r.data)?.pages } catch (e: Throwable) { null }
    Log.d(TAG, "Hasil pindai diterima: resultCode=${r.resultCode}, halaman=${pages?.size}, " +
      "uri=${pages?.firstOrNull()?.imageUri}, halamanJsMenunggu=${id != 0}")
    if (r.resultCode != RESULT_OK) return@registerForActivityResult scanDone(id, "CANCELED")
    val uri = pages?.firstOrNull()?.imageUri
    if (uri == null) {
      Log.e(TAG, "Hasil pindai kosong (tanpa URI halaman)")
      return@registerForActivityResult scanDone(id, "Tidak ada halaman yang diambil")
    }
    // Salin & kecilkan gambar di luar UI thread, SEBELUM OCR/TTS.
    writing = true
    Thread {
      try {
        savePendingScan(uri)
        runOnUiThread { writing = false; notifyScanReady() }
      } catch (e: Throwable) {
        Log.e(TAG, "Gagal menyalin hasil pindai", e)
        runOnUiThread { writing = false; scanDone(id, "Gambar tidak dapat dibaca (${e.javaClass.simpleName})") }
      }
    }.start()
  }

  /** Dipanggil JavaScript: window.NetbacaScanner.*  */
  inner class ScannerBridge {
    /** Buka pemindai. Hasil: window.__scanReady() (gambar siap di file) atau window.__scanDone(id, error). */
    @JavascriptInterface
    fun start(id: Int) = runOnUiThread {
      // Cek scanId (bukan `scanning`): flag yang dipulihkan setelah Activity dibuat ulang tidak boleh mengunci tombol.
      if (scanId != 0) return@runOnUiThread scanDone(id, "Pemindai sedang dibuka")
      scanning = false
      try {
        GmsDocumentScanning.getClient(scannerOptions()).getStartScanIntent(this@MainActivity)
          .addOnSuccessListener { sender ->
            scanId = id; scanning = true
            try {
              scanLauncher.launch(IntentSenderRequest.Builder(sender).build())
              Log.d(TAG, "Pemindai dibuka (id=$id)")
            } catch (e: Throwable) {
              scanId = 0; scanning = false
              Log.e(TAG, "Pemindai gagal dibuka", e)
              scanDone(id, "UNAVAILABLE: ${e.message}")
            }
          }
          // Modul belum terunduh, tanpa Play services, RAM kurang, dll. → JS kembali ke kamera lama.
          .addOnFailureListener { e -> Log.e(TAG, "Pemindai tidak tersedia", e); scanDone(id, "UNAVAILABLE: ${e.message}") }
      } catch (e: Throwable) {
        Log.e(TAG, "Pemindai tidak tersedia", e)
        scanDone(id, "UNAVAILABLE: ${e.message}")
      }
    }

    /** "ready" = ada hasil pindai di file, "writing" = sedang disalin / menunggu hasil, "none" = tidak ada. */
    @JavascriptInterface
    fun pendingState(): String = when {
      writing || scanning -> "writing"
      pendingFile.exists() -> "ready"
      else -> "none"
    }

    /** Ambil hasil pindai (base64 JPEG) lalu hapus file-nya. String kosong bila tidak ada.
     *  File dihapus SEBELUM diproses, supaya gambar yang bermasalah tidak membuat aplikasi macet berulang. */
    @JavascriptInterface
    fun takePending(): String = try {
      if (!pendingFile.exists()) "" else {
        val bytes = pendingFile.readBytes()
        pendingFile.delete()
        Log.d(TAG, "Hasil pindai diambil JavaScript (${bytes.size / 1024} KB)")
        Base64.encodeToString(bytes, Base64.NO_WRAP)
      }
    } catch (e: Throwable) {
      Log.e(TAG, "Gagal membaca file hasil pindai", e); pendingFile.delete(); ""
    }
  }

  private fun scannerOptions() = GmsDocumentScannerOptions.Builder()
    .setPageLimit(1)                     // hanya 1 halaman
    .setGalleryImportAllowed(false)      // tanpa impor dari galeri
    .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
    .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_BASE) // mode sederhana: tombol lebih sedikit
    .build()

  /** Minta Play services mengunduh modul pemindai sekarang (bila belum ada & ada internet), supaya siap dipakai. */
  private fun requestScannerModule() {
    try {
      val req = ModuleInstallRequest.newBuilder().addApi(GmsDocumentScanning.getClient(scannerOptions())).build()
      ModuleInstall.getClient(this).installModules(req).addOnFailureListener { /* diabaikan: nanti memakai kamera lama */ }
    } catch (_: Throwable) { /* tanpa Play services → diabaikan */ }
  }

  /** Salin hasil pindai ke filesDir/scan_pending.jpg, dikecilkan (sisi terpanjang ≤ MAX_SIDE) agar hemat memori. */
  private fun savePendingScan(uri: Uri) {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
    val side0 = maxOf(bounds.outWidth, bounds.outHeight)
    if (side0 <= 0) throw IllegalStateException("Ukuran gambar tidak terbaca")
    // inSampleSize terbesar yang masih ≥ MAX_SIDE → bitmap resolusi penuh (mis. 48 MP) tidak pernah dibuat.
    var sample = 1
    while (side0 / (sample * 2) >= MAX_SIDE) sample *= 2
    var bmp = contentResolver.openInputStream(uri).use {
      BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply {
        inSampleSize = sample
        inPreferredConfig = android.graphics.Bitmap.Config.RGB_565  // separuh memori; cukup untuk OCR
      })
    } ?: throw IllegalStateException("Gambar tidak dapat dibaca")
    val side = maxOf(bmp.width, bmp.height)
    if (side > MAX_SIDE) {
      val k = MAX_SIDE.toFloat() / side
      val small = android.graphics.Bitmap.createScaledBitmap(bmp, (bmp.width * k).toInt(), (bmp.height * k).toInt(), true)
      if (small !== bmp) bmp.recycle()
      bmp = small
    }
    // Tulis ke file sementara dulu, baru diganti namanya → file tidak pernah setengah jadi.
    val tmp = java.io.File(filesDir, "scan_pending.tmp")
    try {
      java.io.FileOutputStream(tmp).use { bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 90, it) }
    } finally {
      Log.d(TAG, "Hasil pindai disalin: asli ${bounds.outWidth}x${bounds.outHeight}, sample=$sample, jadi ${bmp.width}x${bmp.height}")
      bmp.recycle()
    }
    if (!tmp.renameTo(pendingFile)) { tmp.copyTo(pendingFile, overwrite = true); tmp.delete() }
    Log.d(TAG, "File hasil pindai siap: ${pendingFile.length() / 1024} KB")
  }

  /** Beri tahu JavaScript bahwa hasil pindai sudah ada di file (jika halaman belum siap, JS memeriksanya saat mulai). */
  private fun notifyScanReady() {
    web.post { web.evaluateJavascript("window.__scanReady && window.__scanReady()", null) }
  }

  /** Pindai dibatalkan / gagal. id 0 = halaman sudah dimuat ulang (JS tetap mengumumkannya). */
  private fun scanDone(id: Int, error: String) {
    val js = "window.__scanDone && window.__scanDone($id, ${JSONObject.quote(error)})"
    web.post { web.evaluateJavascript(js, null) }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
    scanning = savedInstanceState?.getBoolean(KEY_SCANNING) ?: false
    if (savedInstanceState != null) Log.w(TAG, "Activity dibuat ulang (pemindai aktif=$scanning, ada hasil=${pendingFile.exists()})")

    VoicePack.init(this)
    // Data Library & Pengaturan disimpan di folder privat aplikasi.
    Python.getInstance().getModule("netbaca_backend.storage").callAttr("set_data_dir", filesDir.absolutePath)

    // Halaman dilayani dari https://appassets.androidplatform.net (konteks aman → kamera boleh dipakai).
    val assets = WebViewAssetLoader.Builder()
      .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
      .build()

    web = WebView(this).apply {
      setBackgroundColor(Color.parseColor("#0B0B0F"))
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.mediaPlaybackRequiresUserGesture = false
      settings.allowFileAccess = false
      webViewClient = object : WebViewClientCompat() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
          assets.shouldInterceptRequest(request.url)
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
          request.url.host != Uri.parse(START_URL).host  // tidak membuka situs luar
      }
      webChromeClient = object : WebChromeClient() {
        // Pesan console.log dari JavaScript ikut tampil di logcat dengan tag "Netbaca".
        override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
          val msg = "JS ${m.messageLevel()}: ${m.message()} (${m.sourceId().substringAfterLast('/')}:${m.lineNumber()})"
          if (m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, msg) else Log.d(TAG, msg)
          return true
        }
        override fun onPermissionRequest(request: PermissionRequest) {
          if (PermissionRequest.RESOURCE_VIDEO_CAPTURE !in request.resources) return request.deny()
          if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
          } else {
            pendingCamera = request
            askCamera.launch(Manifest.permission.CAMERA)
          }
        }
      }
      addJavascriptInterface(PyBridge(), "NetbacaPy")
      addJavascriptInterface(OcrBridge(this), "NetbacaOcr")
      addJavascriptInterface(TtsBridge(this@MainActivity, this), "NetbacaTts")
      addJavascriptInterface(PiperBridge(this), "NetbacaPiper")
      addJavascriptInterface(ScannerBridge(), "NetbacaScanner")
    }
    // WebView mengabaikan padding miliknya sendiri → dibungkus FrameLayout yang diberi padding.
    val root = android.widget.FrameLayout(this).apply {
      setBackgroundColor(Color.parseColor("#0B0B0F"))
      addView(web, android.widget.FrameLayout.LayoutParams(-1, -1))
    }
    setContentView(root)

    // Android 15+ selalu edge-to-edge: beri ruang untuk status bar & tombol navigasi.
    ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (web.canGoBack()) web.goBack() else finish()
      }
    })

    if (savedInstanceState == null) web.loadUrl(START_URL) else web.restoreState(savedInstanceState)
    requestScannerModule()
  }

  // HP RAM kecil: saat memori menipis, lepaskan model suara (dimuat ulang otomatis bila dibutuhkan lagi).
  override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    if (level >= TRIM_MEMORY_RUNNING_LOW) PiperEngine.release()
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    web.saveState(outState)
    outState.putBoolean(KEY_SCANNING, scanning)
  }

  companion object {
    const val TAG = "Netbaca"
    const val START_URL = "https://appassets.androidplatform.net/assets/index.html"
    const val MAX_SIDE = 2000  // ukuran maksimum gambar hasil pindai yang dikirim ke OCR
    private const val KEY_SCANNING = "netbaca_scanning"
  }
}

/** Backend Python: JavaScript memanggil window.NetbacaPy.invoke(cmd, jsonArgs) → JSON {ok, value|error}. */
class PyBridge {
  private val backend by lazy { Python.getInstance().getModule("netbaca_backend") }

  @JavascriptInterface
  fun invoke(cmd: String, argsJson: String): String =
    try {
      backend.callAttr("invoke_json", cmd, argsJson).toString()
    } catch (e: Throwable) {
      JSONObject().put("ok", false).put("error", e.message ?: "Backend gagal").toString()
    }
}

/** Suara Indonesia lewat TextToSpeech bawaan Android (offline bila data suara id-ID terpasang). */
class TtsBridge(ctx: android.content.Context, private val web: WebView) {
  private var ready = false
  private var tts: android.speech.tts.TextToSpeech? = null

  init {
    tts = android.speech.tts.TextToSpeech(ctx.applicationContext) { status ->
      if (status == android.speech.tts.TextToSpeech.SUCCESS) {
        val r = tts?.setLanguage(java.util.Locale("id", "ID"))
        ready = r != android.speech.tts.TextToSpeech.LANG_MISSING_DATA && r != android.speech.tts.TextToSpeech.LANG_NOT_SUPPORTED
        tts?.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
          override fun onStart(utteranceId: String?) {}
          override fun onDone(utteranceId: String?) { done(utteranceId) }
          @Deprecated("Deprecated in Java")
          override fun onError(utteranceId: String?) { done(utteranceId) }
        })
      }
    }
  }

  private fun done(utteranceId: String?) {
    val id = utteranceId?.toIntOrNull() ?: return
    web.post { web.evaluateJavascript("window.__ttsDone($id)", null) }
  }

  @JavascriptInterface
  fun speak(id: Int, text: String, rate: Float, pitch: Float) {
    val t = tts ?: return done(id.toString())
    t.setSpeechRate(rate)
    t.setPitch(pitch)
    android.util.Log.d(MainActivity.TAG, "TTS mulai (id=$id, ${text.length} huruf, bahasa Indonesia siap=$ready)")
    // Jika suara Indonesia belum terpasang, tetap coba bacakan agar alur tidak macet.
    t.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, id.toString())
  }

  @JavascriptInterface
  fun stop() { tts?.stop() }

  @JavascriptInterface
  fun hasIndonesian(): Boolean = ready
}

/** Google ML Kit Text Recognition (model Latin dibundel di APK — berjalan offline di perangkat). */
class OcrBridge(private val web: WebView) {
  private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

  @JavascriptInterface
  fun recognize(id: Int, base64: String) {
    try {
      // Dipanggil di thread JavaBridge (bukan UI thread); ML Kit memproses di thread-nya sendiri.
      val bytes = Base64.decode(base64, Base64.DEFAULT)
      val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        ?: return deliver(id, null, "Gambar tidak dapat dibaca")
      val w = bmp.width; val h = bmp.height  // dicatat sebelum bitmap dilepas
      Log.d(MainActivity.TAG, "OCR mulai (id=$id, ${w}x$h)")
      recognizer.process(InputImage.fromBitmap(bmp, 0))
        .addOnCompleteListener { bmp.recycle() }  // lepaskan memori bitmap setelah OCR selesai
        .addOnSuccessListener { result ->
          val lines = JSONArray()
          // urutan blok → baris mengikuti urutan baca dari ML Kit
          for (block in result.textBlocks) for (line in block.lines) {
            val r = line.boundingBox ?: continue
            lines.put(JSONObject()
              .put("text", line.text)
              .put("x", r.left).put("y", r.top)
              .put("w", r.width()).put("h", r.height()))
          }
          Log.d(MainActivity.TAG, "OCR selesai (id=$id, ${lines.length()} baris)")
          deliver(id, JSONObject().put("lines", lines).put("width", w).put("height", h).toString(), null)
        }
        .addOnFailureListener { e -> Log.e(MainActivity.TAG, "OCR gagal (id=$id)", e); deliver(id, null, e.message ?: "OCR gagal") }
    } catch (e: Throwable) {  // termasuk OutOfMemoryError → pesan jelas, bukan crash
      Log.e(MainActivity.TAG, "OCR gagal (id=$id)", e)
      deliver(id, null, if (e is OutOfMemoryError) "Memori HP tidak cukup untuk membaca gambar" else (e.message ?: "OCR gagal"))
    }
  }

  private fun deliver(id: Int, json: String?, error: String?) {
    val js = "window.__ocrDone($id, ${if (json == null) "null" else JSONObject.quote(json)}, ${if (error == null) "null" else JSONObject.quote(error)})"
    web.post { web.evaluateJavascript(js, null) }
  }
}

package id.netbaca.app

import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

/**
 * Mesin suara Piper (sherpa-onnx). Satu-satunya yang memegang model di memori.
 * - Model dimuat SEKALI saat pertama dibutuhkan (lazy), bukan saat aplikasi dibuka.
 * - Semua sintesis berjalan di 1 thread khusus (bukan UI thread, bukan thread JavaBridge).
 * - Model dilepas otomatis bila tidak dipakai [IDLE_MS], atau saat memori HP menipis.
 */
object PiperEngine {
  private const val TAG = "NetbacaPiper"
  private const val IDLE_MS = 90_000L

  private val exec = Executors.newSingleThreadExecutor { Thread(it, "piper-tts") }
  private val main = Handler(Looper.getMainLooper())
  private var tts: OfflineTts? = null            // hanya disentuh dari thread `exec`
  /** true = model gagal dimuat / sintesis error → JavaScript beralih ke suara bawaan HP. */
  @Volatile var failed = false

  private val idleRelease = Runnable { exec.execute { unload() } }

  /** Sintesis teks → WAV base64. [done] dipanggil di thread piper-tts: (base64, null) atau (null, pesanError). */
  fun synth(text: String, done: (String?, String?) -> Unit) {
    exec.execute {
      main.removeCallbacks(idleRelease)
      try {
        val t = load()
        val t0 = System.nanoTime()
        val audio = t.generate(text, 0, 1.0f)   // kecepatan diatur pemutar (playbackRate), bukan di sini
        if (audio.samples.isEmpty()) throw IllegalStateException("Hasil suara kosong")
        val wav = toWav(audio.samples, audio.sampleRate)
        Log.d(TAG, "Sintesis ${text.length} huruf → ${audio.samples.size * 1000L / audio.sampleRate} md suara, " +
          "butuh ${(System.nanoTime() - t0) / 1_000_000} md")
        done(Base64.encodeToString(wav, Base64.NO_WRAP), null)
      } catch (e: Throwable) {   // termasuk OutOfMemoryError: jangan sampai aplikasi macet
        Log.e(TAG, "Piper gagal", e)
        failed = true
        unload()
        done(null, e.message ?: e.javaClass.simpleName)
      } finally {
        main.postDelayed(idleRelease, IDLE_MS)
      }
    }
  }

  private fun load(): OfflineTts {
    tts?.let { return it }
    if (!VoicePack.isInstalled()) throw IllegalStateException("Paket suara belum terpasang")
    val t0 = System.nanoTime()
    val vits = OfflineTtsVitsModelConfig(
      model = VoicePack.modelPath,
      tokens = VoicePack.tokensPath,
      dataDir = VoicePack.espeakPath,     // data espeak-ng (teks → fonem)
    )
    val cfg = OfflineTtsConfig(model = OfflineTtsModelConfig(vits = vits, numThreads = 2, debug = false))
    return OfflineTts(config = cfg).also {   // assetManager = null → baca dari file di filesDir
      tts = it
      Log.d(TAG, "Model dimuat dalam ${(System.nanoTime() - t0) / 1_000_000} md")
    }
  }

  private fun unload() {
    tts?.let { try { it.release() } catch (_: Throwable) { } }
    tts = null
  }

  /** Lepaskan model dari memori (dan hapus status gagal, supaya bisa dicoba lagi). */
  fun release() {
    main.removeCallbacks(idleRelease)
    failed = false
    exec.execute { unload() }
  }

  /** PCM float (-1..1) → file WAV 16-bit mono. */
  private fun toWav(samples: FloatArray, rate: Int): ByteArray {
    val dataLen = samples.size * 2
    val out = ByteArrayOutputStream(44 + dataLen)
    fun i32(v: Int) { out.write(v and 255); out.write(v shr 8 and 255); out.write(v shr 16 and 255); out.write(v shr 24 and 255) }
    fun i16(v: Int) { out.write(v and 255); out.write(v shr 8 and 255) }
    out.write("RIFF".toByteArray()); i32(36 + dataLen); out.write("WAVEfmt ".toByteArray())
    i32(16); i16(1); i16(1); i32(rate); i32(rate * 2); i16(2); i16(16)
    out.write("data".toByteArray()); i32(dataLen)
    for (s in samples) i16((s.coerceIn(-1f, 1f) * 32767f).toInt())
    return out.toByteArray()
  }
}

/** Jembatan JavaScript: window.NetbacaPiper.*  (hanya ada di Android). */
class PiperBridge(private val web: WebView) {
  /** Paket terpasang dan belum pernah gagal → boleh dipakai. */
  @JavascriptInterface fun available(): Boolean = VoicePack.isInstalled() && !PiperEngine.failed

  /** JSON {installed, state, percent, error, mb} — dibaca JavaScript tiap ±0,5 detik saat mengunduh. */
  @JavascriptInterface fun status(): String = VoicePack.statusJson()

  @JavascriptInterface fun startDownload() { PiperEngine.release(); VoicePack.start() }
  @JavascriptInterface fun cancelDownload() = VoicePack.cancel()
  @JavascriptInterface fun deletePack() = VoicePack.delete()

  /** Minta sintesis. Hasil datang lewat window.__piperDone(id, base64Wav, pesanError). */
  @JavascriptInterface
  fun synth(id: Int, text: String) {
    PiperEngine.synth(text) { b64, err ->
      val js = "window.__piperDone && window.__piperDone($id, ${if (b64 == null) "null" else JSONObject.quote(b64)}, " +
        "${if (err == null) "null" else JSONObject.quote(err)})"
      web.post { try { web.evaluateJavascript(js, null) } catch (_: Throwable) { } }
    }
  }
}

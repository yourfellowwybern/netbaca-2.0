package id.netbaca.app

import android.content.Context
import android.util.Log
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * "Paket suara natural": model Piper Indonesia untuk sherpa-onnx. TIDAK dibundel di APK;
 * diunduh sekali dari internet, disimpan di filesDir, lalu dipakai 100% offline.
 *
 * Untuk mengganti model/sumber unduhan, ubah SEMUA konstanta di bagian "Sumber paket" di bawah.
 */
object VoicePack {
  // ---------- Sumber paket (satu-satunya tempat yang perlu diubah) ----------
  const val PACK_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-id_ID-news_tts-medium.tar.bz2"
  /** Ukuran arsip (byte) dan SHA-256-nya: unduhan yang tidak cocok ditolak. */
  const val PACK_BYTES = 67_243_848L
  const val PACK_SHA256 = "634b0169fe41c368e9fafe128f30647f9e0301e852ce503cd78146db524f1f12"
  /** Nama file model di dalam arsip. Folder paling luar di arsip diabaikan. */
  const val MODEL_FILE = "id_ID-news_tts-medium.onnx"
  // --------------------------------------------------------------------------

  private const val TAG = "NetbacaVoice"
  private const val MARKER = ".ok"                    // ada = paket selesai dipasang & lolos pemeriksaan
  private const val MIN_FREE_BYTES = 260L * 1024 * 1024 // arsip (64 MB) + hasil ekstrak (±100 MB) + cadangan

  private lateinit var root: File
  fun init(ctx: Context) { if (!::root.isInitialized) root = File(ctx.applicationContext.filesDir, "voice") }

  val dir get() = File(root, "piper-id")
  val modelPath get() = File(dir, MODEL_FILE).absolutePath
  val tokensPath get() = File(dir, "tokens.txt").absolutePath
  val espeakPath get() = File(dir, "espeak-ng-data").absolutePath

  /** Paket lengkap? (penanda + file inti ada) */
  fun isInstalled(): Boolean =
    File(dir, MARKER).exists() && File(modelPath).exists() && File(tokensPath).exists() &&
      File(espeakPath, "phontab").exists() && File(espeakPath, "phondata").exists()

  // ---------- status unduhan (dibaca JavaScript lewat PiperBridge.status) ----------
  @Volatile private var state = "idle"        // idle | downloading | verifying | extracting | error
  @Volatile private var percent = 0
  @Volatile private var message = ""
  @Volatile private var cancelled = false
  @Volatile private var worker: Thread? = null

  fun statusJson(): String = JSONObject()
    .put("installed", isInstalled()).put("state", state).put("percent", percent).put("error", message)
    .put("mb", Math.round(PACK_BYTES / 1_000_000.0)).toString()

  fun busy() = worker?.isAlive == true

  fun cancel() { cancelled = true }

  fun start() {
    if (busy() || isInstalled()) return
    cancelled = false; percent = 0; message = ""; state = "downloading"
    worker = Thread {
      try {
        run()
        state = "idle"
      } catch (e: Cancel) {
        Log.d(TAG, "Unduhan dibatalkan"); state = "idle"; percent = 0
      } catch (e: Throwable) {
        Log.e(TAG, "Unduhan paket suara gagal", e)
        state = "error"; message = friendly(e)
      } finally {
        File(root, "pack.tmp").delete(); File(root, "piper-id.tmp").deleteRecursively()
      }
    }.also { it.name = "voice-download"; it.start() }
  }

  fun delete() {
    if (busy()) return
    PiperEngine.release()
    dir.deleteRecursively(); state = "idle"; percent = 0; message = ""
  }

  private class Cancel : Exception()
  private fun check() { if (cancelled) throw Cancel() }

  private fun friendly(e: Throwable): String = when {
    e is java.net.UnknownHostException || e is java.net.ConnectException || e is java.net.SocketTimeoutException ->
      "Tidak ada koneksi internet. Coba lagi."
    e is java.io.IOException && e.message?.contains("ENOSPC") == true -> "Penyimpanan HP penuh."
    else -> e.message ?: "Unduhan gagal."
  }

  private fun run() {
    root.mkdirs()
    if (root.usableSpace < MIN_FREE_BYTES) throw IllegalStateException("Ruang penyimpanan kurang (perlu ±260 MB kosong).")
    val pack = File(root, "pack.tmp")

    // 1) Unduh sambil menghitung SHA-256.
    val md = MessageDigest.getInstance("SHA-256")
    val conn = (URL(PACK_URL).openConnection() as HttpURLConnection).apply {
      connectTimeout = 15_000; readTimeout = 30_000; instanceFollowRedirects = true
    }
    var total = 0L
    try {
      if (conn.responseCode != 200) throw java.io.IOException("Server menjawab ${conn.responseCode}")
      val len = conn.contentLengthLong.takeIf { it > 0 } ?: PACK_BYTES
      conn.inputStream.use { ins ->
        FileOutputStream(pack).use { out ->
          val buf = ByteArray(64 * 1024)
          while (true) {
            check()
            val n = ins.read(buf); if (n < 0) break
            out.write(buf, 0, n); md.update(buf, 0, n); total += n
            percent = (total * 90 / len).toInt().coerceIn(0, 90)   // 0–90% = unduh
          }
        }
      }
    } finally { conn.disconnect() }

    // 2) Cek integritas: ukuran dan hash harus sama persis.
    state = "verifying"; percent = 90; check()
    val hash = md.digest().joinToString("") { "%02x".format(it) }
    if (total != PACK_BYTES || hash != PACK_SHA256)
      throw IllegalStateException("File unduhan rusak atau berbeda dari yang diharapkan. Coba lagi.")

    // 3) Ekstrak ke folder sementara, lalu ganti nama (paket tidak pernah setengah jadi).
    state = "extracting"; percent = 92
    val tmp = File(root, "piper-id.tmp"); tmp.deleteRecursively(); tmp.mkdirs()
    extract(pack, tmp)
    File(tmp, MARKER).writeText(PACK_SHA256)
    check()
    dir.deleteRecursively()
    if (!tmp.renameTo(dir)) throw java.io.IOException("Gagal memasang paket suara.")
    pack.delete()
    if (!isInstalled()) throw IllegalStateException("Paket suara tidak lengkap.")
    percent = 100
    Log.d(TAG, "Paket suara terpasang di ${dir.absolutePath}")
  }

  /** Buka .tar.bz2: hanya model, tokens.txt, dan espeak-ng-data yang disimpan. */
  private fun extract(archive: File, out: File) {
    val outRoot = out.canonicalFile
    TarArchiveInputStream(BZip2CompressorInputStream(BufferedInputStream(FileInputStream(archive), 64 * 1024))).use { tar ->
      var wrote = 0
      while (true) {
        check()
        val e = tar.nextTarEntry ?: break
        if (!e.isFile) continue
        val rel = e.name.substringAfter('/', "")          // buang folder paling luar
        val keep = rel == MODEL_FILE || rel == "tokens.txt" || rel.startsWith("espeak-ng-data/")
        if (!keep) continue
        val dest = File(outRoot, rel).canonicalFile
        // Tolak nama berbahaya ("../") agar tidak menulis di luar folder paket.
        if (!dest.path.startsWith(outRoot.path + File.separator)) continue
        dest.parentFile?.mkdirs()
        FileOutputStream(dest).use { o ->
          val buf = ByteArray(64 * 1024)
          while (true) { check(); val n = tar.read(buf); if (n < 0) break; o.write(buf, 0, n) }
        }
        wrote++
        if (wrote % 20 == 0) percent = (92 + minOf(7, wrote / 60))
      }
    }
  }
}

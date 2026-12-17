# Jembatan JavaScript (OCR ML Kit & TTS) tidak boleh dihapus/diganti nama oleh R8.
-keepclassmembers class id.netbaca.app.OcrBridge { @android.webkit.JavascriptInterface <methods>; }
-keepclassmembers class id.netbaca.app.TtsBridge { @android.webkit.JavascriptInterface <methods>; }
-keep class id.netbaca.app.OcrBridge { *; }
-keep class id.netbaca.app.TtsBridge { *; }

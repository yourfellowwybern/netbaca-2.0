import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.chaquo.python")
}

android {
    compileSdk = 37
    namespace = "id.netbaca.app"
    defaultConfig {
        applicationId = "id.netbaca.app"
        minSdk = 24
        targetSdk = 37
        versionCode = 2
        versionName = "0.2.0"
        ndk {
            // Release: hanya arm64-v8a (HP modern) supaya APK kecil. Python 3.12 hanya mendukung 64-bit.
            abiFilters += listOf("arm64-v8a")
        }
    }
    buildTypes {
        getByName("debug") {
            // Debug: tambah x86_64 agar bisa dijalankan di emulator.
            ndk { abiFilters += listOf("x86_64") }
        }
        getByName("release") {
            // R8 merusak inisialisasi ML Kit → dimatikan agar release stabil.
            isMinifyEnabled = false
        }
    }
    sourceSets {
        // Antarmuka (HTML/CSS/JS) diambil langsung dari folder dist/ proyek.
        getByName("main").assets.srcDir("../../dist")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

chaquopy {
    defaultConfig {
        version = "3.12"
        // Python di komputer build (versi harus sama: 3.12). Ubah jika lokasinya berbeda.
        buildPython("D:/Python312/python.exe")
    }
    sourceSets {
        // Backend Python yang sama dengan versi Windows (folder python/ proyek).
        getByName("main") {
            srcDir("../../python")
        }
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    // Google ML Kit Text Recognition (model Latin dibundel → offline)
    implementation("com.google.mlkit:text-recognition:16.0.1")
    // ML Kit Document Scanner: layar pemindai buatan Google (deteksi tepi & potong 1 halaman).
    // Modulnya diunduh oleh Google Play services; jika tidak tersedia, aplikasi memakai kamera lama.
    implementation("com.google.android.gms:play-services-mlkit-document-scanner:16.0.0")
    // sherpa-onnx v1.12.40 (Piper offline). SENGAJA bukan v2.x: sejak v2.0.0 espeak-ng dibuang, sedangkan model
    // Piper Indonesia butuh espeak-ng untuk mengubah teks → fonem. AAR rilis resmi k2-fsa, onnxruntime sudah menyatu.
    // Sumber: https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.40 (SHA-256 f6c22525…56eea238d)
    implementation(files("libs/sherpa-onnx-static-link-onnxruntime-1.12.40.aar"))
    // Membuka paket suara .tar.bz2 (Android tidak punya pembuka bz2 bawaan). Versi 1.21 tanpa dependensi turunan.
    implementation("org.apache.commons:commons-compress:1.21")
}

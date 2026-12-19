plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "lt.vakaris.pulsas"
    compileSdk = 35
    defaultConfig {
        applicationId = "lt.vakaris.pulsas"
        minSdk = 24
        targetSdk = 34
        versionCode = (System.getenv("PULSAS_CODE") ?: "1").toInt()
        versionName = System.getenv("PULSAS_VERSION") ?: "1.0.0"
    }
    // the same screens as the iPhone app and the browser version
    sourceSets["main"].assets.srcDirs("../web")
    // Release builds are signed with the keystore from the KEYSTORE_BASE64 / KEYSTORE_PASSWORD secrets.
    // Without them, GitHub builds a debug APK instead.
    signingConfigs {
        create("release") {
            storeFile = file(System.getenv("APP_KEYSTORE") ?: "../release.keystore")
            storePassword = System.getenv("APP_KS_PASS") ?: ""
            keyAlias = System.getenv("APP_KS_ALIAS") ?: "vakaris"
            keyPassword = System.getenv("APP_KS_PASS") ?: ""
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

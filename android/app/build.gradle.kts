plugins { id("com.android.application") }

android {
    namespace = "com.nobuyanzi07cell.wholelife"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.nobuyanzi07cell.wholelife"
        minSdk = 26
        targetSdk = 35
        // A new number for each build, so a newer APK installs over the old one and keeps the saves.
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "0.3.0"
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    // A test key, on purpose: every build is signed the same way. Make a private key before going near the Play Store.
    signingConfigs { create("test") { storeFile = file("test.keystore"); storePassword = "android"; keyAlias = "androiddebugkey"; keyPassword = "android" } }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("test") } }
}

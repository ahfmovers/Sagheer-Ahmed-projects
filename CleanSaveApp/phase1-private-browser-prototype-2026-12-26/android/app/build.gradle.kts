plugins{ id("com.android.application"); id("org.jetbrains.kotlin.android") }
android{ namespace="com.cleansave.fbbrowser"; compileSdk=35
 defaultConfig{ applicationId="com.cleansave.fbbrowser"; minSdk=26; targetSdk=35; versionCode=1; versionName="0.1-prototype" } }
dependencies{ implementation("androidx.core:core-ktx:1.15.0"); implementation("androidx.activity:activity-ktx:1.9.3")
 // WireGuard engine integration point (not vendored in prototype):
 // implementation("com.wireguard.android:tunnel:1.0.20230706") }

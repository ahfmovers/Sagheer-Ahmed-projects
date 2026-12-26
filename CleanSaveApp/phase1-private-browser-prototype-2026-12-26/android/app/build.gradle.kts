plugins{ id("com.android.application"); id("org.jetbrains.kotlin.android") }
android{ namespace="com.cleansave.fbbrowser"; compileSdk=35
 defaultConfig{ applicationId="com.cleansave.fbbrowser"; minSdk=26; targetSdk=35; versionCode=2; versionName="0.2-test" }
 compileOptions{ sourceCompatibility=JavaVersion.VERSION_17; targetCompatibility=JavaVersion.VERSION_17 }
 kotlinOptions{ jvmTarget="17" }
 packaging{ jniLibs{ useLegacyPackaging=true } }
}
dependencies{ implementation("androidx.core:core-ktx:1.15.0"); implementation("androidx.activity:activity-ktx:1.9.3")
 implementation("com.wireguard.android:tunnel:1.0.20250531"); testImplementation("junit:junit:4.13.2") }

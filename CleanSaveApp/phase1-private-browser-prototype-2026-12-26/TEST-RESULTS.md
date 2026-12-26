# Test results 26 Dec 2026

node --test tests/core.test.mjs: 6 pass, 0 fail.
Kotlin/Swift compile: NOT RUN (no Java/Android SDK/Xcode here). No APK/IPA/device test.
Secret scan: see commit evidence; no credentials/tokens in source (test key is dummy 'A'*43+'=').

## APK build 26 Dec 2026 (owner: Apk bhej / sare test ker k)
Real WireGuard engine integrated: com.wireguard.android:tunnel:1.0.20250531 (Apache-2.0, Maven Central,
AAR sha256 502ba2d23bfd89704659527f6083fa148b2416eeec5d26b5f0d3168f9856587b verified vs module metadata).
Per-app only: IncludedApplications=com.cleansave.fbbrowser injected/forced, ExcludedApplications stripped;
GoBackend addAllowedApplication. FB WebView blocked until ipapi country=US; non-US/unknown blocked.
Manual sign-in, persistent profile, Logout/Clear, Disconnect. No credentials/tokens/CAPTCHA bypass.
Build: Temurin JDK17 + Android SDK35/build-tools35 + kotlinc 2.0.21 + aapt2/d8/zipalign/apksigner (manual,
Gradle daemon could not connect in this sandbox; gradle files kept for normal build).
Tests: node core 6/6 pass; Kotlin JUnit GateTest 6/6 pass (parse/redact, reject bad, US gate, host restriction,
inject included, override wider). APK: CleanSave-Private-Browser-Test-2026-12-26.apk 15MB
sha256 872078f67f630bc93b5dcb31bd49ea43b4875cb794f57918c0075b311ec1c682, apksigner verify v2+v3 true,
zipalign verify successful, aapt2 badging package com.cleansave.fbbrowser v2/0.2-test min26 target35,
permissions INTERNET+ACCESS_NETWORK_STATE only, native arm64/armeabi-v7a/x86/x86_64 libwg-go,
dex contains MainActivity/Gate/GoBackend/IncludedApplications, secret scan source+APK clean.
No device attached (adb devices empty): install/on-device tunnel/FB login NOT tested. Debug-signed test APK.
Owner imports own Proton free WireGuard config; USA not guaranteed by free plan, app blocks non-US.

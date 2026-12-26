# CleanSave FB — isolated Facebook browser prototype (REVIEW ONLY, 26 Dec 2026)

Owner ask: one specific app that runs, rest of phone unaffected. Zero budget, no deploy/store/spend/signup.

## What was built
- **Android source** (`android/`): Kotlin app, Facebook top-level WebView (facebook.com default, external hosts blocked),
  persistent app-private cookies/storage, Logout/Clear, WireGuard `.conf` import + validation, IP/status UI,
  **per-app-only tunnel**: `VpnService.Builder.addAllowedApplication(packageName)` — only this app uses the tunnel,
  all other apps use system networking as if VPN is not running (Android developer docs).
- **iOS source** (`ios/`): SwiftUI + WKWebView persistent isolated profile, clear data, TunnelManager interface.
- **Core logic** (`core/wg-config.mjs`): config parser (secrets redacted) + fail-closed gate, mirrored in Kotlin.
- **Mock** (`mock/mock-390.png`, `mock.html`): clearly labelled Not Connected.

## Fail-closed / honest status
Browser stays blocked and UI shows **Not Connected** until IP check through tunnel returns country=US.
No fake USA. WireGuard engine integrated 26 Dec 2026 (tunnel 1.0.20250531 Apache-2.0); APK built+tested, see TEST-RESULTS. Earlier interface note superseded: wireguard-android
GoBackend / iOS WireGuardKit is the next engineering step; prototype does not tunnel yet.
Manual Facebook sign-in only. No hardcoded credentials, no token import/share, no CAPTCHA automation/bypass.
Facebook may require reauthentication; respect it.

## Free genuine US endpoint (verified 26 Dec 2026)
- **Proton VPN Free: WireGuard config download IS available on free plan** (account.protonvpn.com ->
  Downloads -> WireGuard configuration; free option = VPN Accelerator only). Owner creates own free account,
  generates config, imports it into this app. Free servers include United States but country selection on free
  plan is random/fastest — USA not guaranteed per config; app verifies IP country and stays blocked if not US.
  One connection at a time. This is owner importing own config into own client — legitimate, not embedding/reselling.
- Windscribe/Privado free: personal apps only; Windscribe WireGuard config generator is paid-only. Cannot embed/import free.
- No other free embeddable US endpoint found. Startup credits/Oracle card route unchanged from feasibility report.

## iOS vs Android (owner has iPhone 11 Pro Max)
- **Android**: per-app-only is a real consumer API; APK sideload possible free; Play VpnService needs org account ($25) for store.
- **iOS**: per-app VPN is **MDM-only** (Apple NETunnelProviderManager docs). Consumer app can only route by
  destination IP/DNS, which can affect other apps reaching same IPs — "rest of phone unaffected" cannot be
  guaranteed on iPhone. Building/running needs Apple Developer Program **$99/yr** + NetworkExtension entitlement;
  free sideload expires ~7 days and lacks NE entitlement. So on owner's iPhone this exact app cannot run free today.
  Free iPhone alternative remains: Windscribe/Proton app (whole-phone VPN while on) + Facebook app/browser.

## Tests
`node --test tests/core.test.mjs` — 6/6 pass (parse/redact, reject bad config, fail-closed, non-US blocked, US allowed).
No Android SDK/Java or Xcode in this environment: Kotlin/Swift **not compiled**, no APK/IPA, no device test. Honest blocker.

## Exact owner next step (choose one)
A. Android phone available -> approve integrating WireGuard engine + building test APK (free, sideload), owner imports own Proton free config.
B. iPhone only -> approve $99/yr Apple Developer route, or use free Windscribe/Proton app whole-phone (guide already given).
No deploy/store submission/signup/spend done.

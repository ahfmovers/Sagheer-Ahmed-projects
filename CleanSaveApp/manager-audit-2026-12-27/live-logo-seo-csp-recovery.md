# CleanSave manager-audit evidence — Batch A (27 Dec 2026)

Scope: live verification, logo, SEO/CSP, recovery imports. Read-only audit.
No deploy/merge/ads/DNS/automation/spend/signup was done by this batch.
Ads OFF (no loader found, see below). Eligible-only reporting.

## 1) Live deployment verification

- Cloudflare connector (read-only, Sharp Drive account, worker
  `cleansave-downloader`): at audit start the latest deployment was
  version `8607e7a3-4492-45ff-b369-581e0c06f8f0` at 100%, created
  2026-12-27T06:07:23Z (10:07 Dubai) — matches the stated deployment.
  Candidate file verified locally: `worker-adsense-candidate.js`
  452,108 bytes, sha256
  `eec3fcb56b5255f31e96fee8fe1a0c3c4db8ae36b159bc7bc89a8795e34be0e6`.
  First live script fetch total length was consistent with that candidate
  (multipart total 452,241 chars).
- **Important timing note:** during this audit, at 2026-12-27T06:49:25Z
  (10:49 Dubai) a newer deployment appeared (version
  `9afc3672-f00f-492e-8700-58aff690296b`, 100%; live script part then
  455,955 chars, sha256
  `6b52278c7acf26e2db5fc46f441e4e3b83fcdc0fc1c0c23fdb3a82d9c48375f2`).
  This batch did not deploy it (parallel work). All content checks below
  were run 06:54 UTC onwards, i.e. against the newer live version, and
  the expanded-content/logo/recovery features are present in it.
  Re-confirm which version the manager should treat as current.
- Live content checks (curl; python-urllib UA received 403, curl 200 —
  WAF/bot filtering, noted honestly). Full data: `live-checks.json`.
  - Sitemap: 200, **29 URLs**; **29/29 pages returned 200**.
  - Visible word counts (script/style stripped): home **1,190**,
    /faq **375**, /video-trimmer **334**, /blog **393**,
    /youtube-video-downloader 1,088, guides 500–570, tools 322–373 —
    consistent with the expanded-content candidate (pre-expansion
    trimmer/blog/faq were ~110–160 in the candidate README).
  - Home logo refs: `cs-final-logo.webp` ×2 (header + footer).
  - robots.txt 200 (178 bytes): Allow /, Disallow /lab, /lab/, /api/lab,
    /lab-dashboard, /owner-, /api/; Sitemap line present.
  - /lab unauthenticated: **403** (122 bytes).
  - Ads: no `adsbygoogle` / `googlesyndication` / `ca-pub-` on any of
    the 29 pages (ads OFF, loader absent).
  - No visible public "Admin"/"Logout" text on any of the 29 pages.

## 2) Logo

Approved final logo asset
(`premium-fix-v2-2026-12-25/logo-final-2026-12-26/assets/cleansave-final-logo.webp`,
= `logo-640.webp`): 30,896 bytes, 640×414 WebP, sha256
`50dff15a68a9ea10f8deff059afcd338b90c2a3156da112bd13c0033aaf1b76b`.

Live fetches (all 200, byte-identical to approved assets):
- `/cs-final-logo.webp` 30,896 B, 640×414, sha256 `50dff15a…b76b` ✓ identical
- `/favicon.ico` 26,655 B, PNG 180×180, sha256 `1479d2da…ad2b99` ✓ (= icon-180)
- `/apple-touch-icon.png` 26,655 B, PNG 180×180, same hash ✓
- `/og-image.jpg` 63,699 B, JPEG 1200×630, sha256 `49725222…d489` ✓ (= og-opt.jpg)
- `/og-image.png` also serves the same JPEG bytes (63,699 B).
- Home head: favicon + apple-touch versioned `?v=final-logo-20261226`;
  og:image = https://cleansaveapp.com/og-image.jpg.
- Finding: `/icon-192.png` and `/icon-512.png` return the 180×180 icon
  bytes (26,655 B), while manifest.webmanifest declares them 192×192 /
  512×512 (plus maskable). Declared sizes do not match actual pixels.

Rendered size (headless Chromium; direct egress from Chromium was
blocked with ERR_TUNNEL_CONNECTION_FAILED, so screenshots render the
live-fetched home HTML + live logo bytes served locally — labelled
`live-html-local-render`, not a direct live screenshot):
- Desktop 1280: header logo 139.1×90 px, footer 188.6×122 px, natural
  640×414, loaded; no horizontal overflow (scrollW = innerW = 1280).
- Mobile 390: header logo 114.4×74 px, footer 160.8×104 px, loaded;
  no overflow (390 = 390). Logo is prominent in both screenshots
  (visually checked).
- Screenshots: `screenshots/home-desktop-1280-*.png`,
  `screenshots/home-mobile-390-*.png` (header + footer each);
  measurements in `logo-render-measurements.json`.
- Logo presence per page: 23/29 sitemap pages reference
  `cs-final-logo.webp` (home/blog/faq/about/contact/privacy/terms/dmca/
  cookie-policy ×2, downloader/tool pages ×1). **Finding: the 6
  /guides/* pages have 0 logo image refs** (text brand only).
- Real iPhone Safari: **unavailable/blocked in this environment** — not
  tested; headless Chromium only. Owner phone check still required.

## 3) CSP + SEO

Headers captured in `headers.txt` (home + /video-trimmer, both 200).
- Home `script-src 'self' 'wasm-unsafe-eval' blob:` + 3 sha256 hashes —
  **no 'unsafe-inline'**, hash-pinned inline scripts; `script-src-attr 'none'`.
- Trimmer `script-src 'self' 'wasm-unsafe-eval' blob:` (no inline script
  hashes needed) — no 'unsafe-inline'.
- `style-src`/`style-src-elem`: 'self' + sha256 hashes (no unsafe-inline).
- **`style-src-attr 'unsafe-inline'` is present** on both pages (inline
  style attributes allowed) — noted as the remaining CSP relaxation.
- Also: default-src 'self', object-src 'none', frame-ancestors 'none',
  base-uri/form-action 'self', HSTS, nosniff, X-Frame-Options DENY,
  Referrer-Policy no-referrer, Permissions-Policy camera/mic/geo/payment off.
- SEO: **self-canonical 29/29** sitemap pages; **titles unique 29/29**
  (full list in `live-checks.json`).

## 4) Recovery imports (eligible routes only)

Live HTML markers present on home, Instagram and Facebook downloader
pages: recovery panel (`cs-rec-*` ids), file input
`#cs-rec-file accept="video/*,.mp4,.mov,.webm,.mkv,.m4v"`, ZIP input
`#cs-rec-zip accept=".zip,application/zip"`, `DecompressionStream`
code, "Accounts Center" / "Export your information" guide text,
"Private Video Help" (home), 300 MB / 500 MB limits text.

Local fixture test against the live-fetched Instagram page HTML in
headless Chromium (`recovery-fixture-test.json`), fixtures from
`premium-fix-v2-2026-12-25/recovery-2026-12-26/fixtures/`:
- Original-file import: `own-reel.mp4` → "Ready: own-reel.mp4 · 29 KB ·
  160×120 · 2s. Processed locally, not uploaded." + save-a-copy + tool links.
- Fake file: `fake.mp4` rejected by header check.
- Instagram export ZIP import: `ig-export.zip` (deflate entries) →
  "Found 1 video(s) and 1 photo(s) in your export… all local."
- `DecompressionStream` available in this Chromium (`typeof` = function).

Mobile ZIP caveat: ZIP deflate extraction depends on the browser's
`DecompressionStream` support; where unsupported (older mobile Safari
in particular), export-ZIP import will fail even though original-file
import still works. Real iPhone Safari was not testable here — this
remains an open verification item, not a proven pass.

Meta API dependency (blocker, no bypass claim): the live panel's
"Connect with Meta — not yet available" button is **disabled**, with
honest status text that CleanSave does not yet have a Meta app approved
for this and no password is ever collected. The official route needs a
Meta app with `instagram_business_basic` for professional
(Business/Creator) accounts the user owns/manages with consent;
personal accounts are unsupported by that API, and serving other
people's accounts would need Advanced Access (App Review + Business
Verification). Until a Meta app is created/approved/connected by the
owner, this route cannot run. No bypass is claimed or implemented.

## Files
- `README.md` (this file), `headers.txt`, `live-checks.json`,
  `sitemap.xml`, `logo-render-measurements.json`,
  `recovery-fixture-test.json`, `screenshots/` (4 PNGs),
  live asset copies (`live-cs-final-logo.webp`, `live-favicon.ico`,
  `live-apple-touch-icon.png`, `live-og-image.jpg/.png`,
  `live-icon-192.png`, `live-icon-512.png`) and live HTML snapshots
  (`live_.html`, `live_faq.html`, `live_blog.html`, `live_video-trimmer.html`).

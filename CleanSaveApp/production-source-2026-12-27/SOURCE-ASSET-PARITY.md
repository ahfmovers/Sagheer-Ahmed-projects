# Source / asset parity manifest — CleanSave (27 Dec 2026)

## Method and limits (honest)

- Live homepage `https://cleansaveapp.com` was fetched as text at packaging time (crawled 2026-12-27 06:40 UTC) and served the current CleanSave home page.
- The packaging environment's web tooling returns page text only; it cannot return HTTP status codes, byte sizes, or SHA-256 hashes for binary assets (images, icons). Those live values are therefore **not claimed** here — no live asset size/hash below is fabricated.
- Live route and asset references below are taken from the deployed worker source itself (the exact bytes in this package, hash-verified), which generates/serves the sitemap routes and references the assets. The live ASSETS binding is production truth for static files.
- Local comparison tree: `~/workspace/projects/video-downloader/public/` (stale; newest files dated 20 Dec 2026 in the listing at packaging). Local sizes/hashes are exact for the local copies only.

## Sitemap/public routes referenced in deployed worker: 29

- `/`
- `/about`
- `/blog`
- `/contact`
- `/cookie-policy`
- `/dmca`
- `/facebook-video-downloader`
- `/faq`
- `/guides/facebook-downloader`
- `/guides/instagram-downloader`
- `/guides/tiktok-downloader`
- `/guides/troubleshooting`
- `/guides/video-splitter`
- `/guides/watermark`
- `/instagram-reels-downloader`
- `/photo-tools`
- `/privacy`
- `/terms`
- `/tiktok-video-downloader`
- `/video-compressor`
- `/video-converter`
- `/video-merger`
- `/video-splitter`
- `/video-thumbnail-extractor`
- `/video-to-gif`
- `/video-to-mp3`
- `/video-trimmer`
- `/video-watermark`
- `/youtube-video-downloader`

## Asset paths referenced in deployed worker: 21

- Present in local `public/`: 18
- Referenced by worker but missing from local `public/`: 3
  - `/cs-final-logo.webp`
  - `/favicon.svg`
  - `/ffmpeg-core/ffmpeg-core.js`

## Known assets: local copy status (live binary hash not fetchable — see method)

| Asset | Local status | Local size (bytes) | Local SHA-256 |
|---|---|---:|---|
| `/cs-final-logo.webp` | missing locally | - | `-` |
| `/favicon.ico` | present locally | 5992 | `a6b2cfbf7ea3cb0d5208c0d7d08dac62ecddaf39f88f8a145ebabd50323a4d18` |
| `/favicon-32x32.png` | present locally | 1776 | `75de723beb2da686808aa3176b230320f006b8e5cbeba9d8ecb62bc6dc9d2bf4` |
| `/favicon.svg` | missing locally | - | `-` |
| `/apple-touch-icon.png` | present locally | 14637 | `340a886961b9a523cbcfa75f7fe044143b7835a445f67ceb0c6fac38cb5ecba0` |
| `/og-image.png` | present locally | 74809 | `63d41f7ff26b2cecf6c68053f655425f56a47c6efb0b7aae6f59e96985c719f7` |
| `/manifest.webmanifest` | present locally | 599 | `ed2e738b33eb4f008d521f07519ca540fc5150422d0e0864ff22c96a929dc505` |
| `/sw.js` | present locally | 2347 | `197323451cd9f1cafe52c3929b877388f773c5e7a2ca5aa52bba1f319a6948e3` |
| `/robots.txt` | present locally | 176 | `db370ce992bb624b360cf298b4241791009ab123520c56582265688d3ecaff2f` |
| `/sitemap.xml` | present locally | 2384 | `2708da862da68dc329cc0e69edd05f897bdea68b31d16f56349b5e9e735ca15a` |

## Local `public/` inventory summary

- Files (recursive): 55
- Total bytes: 557,016
- HTML files: 21 (about.html, contact.html, facebook-video-downloader.html, index.html, instagram-reels-downloader.html, lab-dashboard.html, lab.html, owner-login.html, photo-tools.html, privacy.html, terms.html, tiktok-video-downloader.html, video-compressor.html, video-converter.html, video-merger.html, video-splitter.html, video-thumbnail-extractor.html, video-to-gif.html, video-to-mp3.html, video-trimmer.html, video-watermark.html)

## Parity conclusion

Local `public/` is **not** at parity with production: 3 of 21 worker-referenced asset paths have no local copy (including the final logo `/cs-final-logo.webp` and `/favicon.svg`), and the local HTML set predates the current 29-route live surface. Exact/differ/missing counts above are for worker-referenced paths vs local files; byte-level differ counts for live assets cannot be computed without fetching live binaries, which the available tooling cannot hash. This confirms the keep-assets rule: never redeploy local `public/` over the live ASSETS binding.

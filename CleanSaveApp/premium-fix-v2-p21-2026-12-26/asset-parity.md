# CleanSave P2.1 part B — Production asset parity (read-only)

- **Checked:** 2026-12-26T18:51:33.400660+04:00 to 2026-12-26T18:52:51.687134+04:00 (Asia/Dubai, UTC+4)
- **Live:** https://cleansaveapp.com — read-only GETs only, sequential (~0.3 s apart), `Accept-Encoding: identity`, no credentials, no changes live or local.
- **Local compared:** `~/workspace/projects/video-downloader/public/` (55 files, mtimes 2026-12-18 to 2026-12-20 Dubai).

## Summary counts

| Measure | Count |
|---|---|
| Local files in root `public/` | 55 |
| Exact byte matches (sha256 equal) | 24 |
| Live 200 but bytes differ | 28 |
| Local file, live gated HTTP 403 (lab) | 2 |
| Local file, live HTTP 404 | 1 |
| Live paths fetched (real URLs) | 87 (200×66, 307×18, 403×2, 404×1) |
| Live-only canonical paths (no local file) | 14 |
| Sitemap URLs | 29, all HTTP 200 |

**Headline:** root `public/` is NOT a byte-identical copy of what production serves. All 24 exact matches are untouched static assets (ffmpeg/ffmpeg-util JS, admin icons/manifest, favicon PNGs, og-image, muse-logo, paste.js, premium.css, IndexNow txt). Every HTML page differs because the worker rewrites/injects (home is fully worker-replaced), and manifest/sw/robots/sitemap/icons/favicon/tools.js are worker-generated or worker-served in production, so their local files are stale shadows, not the served bytes.

## Which local dir is the production source? (ambiguity, honestly)

- Root `wrangler.toml` says `main = "src/worker.js"`, `[assets] directory = "./public"`, `run_worker_first = true`, `html_handling = "drop-trailing-slash"`. So nominally root `public/` + `src/worker.js` is the production source.
- But root `public/` files are dated 18–20 Dec and root `src/worker.js` 22 Dec, while live behaviour (home 71,953 B, sw `cleansave-v27-quality`, `/youtube-video-downloader` in sitemap, worker-served `/tools.js`) matches the newer 25–26 Dec worker line (e.g. `premium-fix-v2-2026-12-25/ten-ten/worker-before-ten.js` contains `cleansave-v27`; root `src/worker.js` has `cleansave-v17`). Production was evidently deployed from a newer worker than root `src/`, without root `public/`/`src/` being updated to match.
- No `src/public/` exists. `premium-fix-v2-2026-12-25/` has no `public/` dir (candidate worker JS + preview HTML only). Other full copies (`hardening-2026-12-23/`, `prelaunch-2026-12-23/`, `prod-readiness-2026-12-23/`, `redesign-2026-12-22/`, `preview-postlaunch/`, backups) are dated snapshots; a hash search of every `public/` copy in the project found **zero** files matching the live bytes of the differing assets checked (tools.js, icons, sw.js, manifest, sitemap, robots, favicon). So no local public dir can be certified as the exact production asset source; root `public/` is the closest/canonical one and is used below.
- Consequence: redeploying root `public/` + root `src/worker.js` as-is would roll production back (older home/sw/tools behaviour). Parity can only be restored by syncing local source from the actually-deployed worker/assets first — that decision/change is out of scope here (read-only).

## Method

1. Inventoried root `public/` recursively (55 files), sha256 + size each.
2. GET `/`, parsed `script/link/img` refs + og:image + inline `import()`/service-worker/ffmpeg-core strings; GET `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` (+ its icons).
3. Union of: every local file's canonical live path (`.html` → clean URL, `index.html` → `/`), sitemap paths, home refs, manifest icons, and common assets (sw.js, manifests, favicons, icons, og-image, offline, ffmpeg paths). Fetched each once, sequential GET, identity encoding, hashed response bytes.
4. `.html` URL variants also fetched to record redirects. `/ffmpeg-core/ffmpeg-core.wasm` was capped at 2,000,000 bytes downloaded (status/type confirmed; no local equivalent, full size/hash deliberately not taken). Lab/owner paths fetched unauthenticated only; no login attempted.
5. Worker-vs-static evidence: pure static assets return an ETag equal to sha256[:32] of the served bytes and `cache-control: public, max-age=0, must-revalidate`; worker-generated/rewritten responses have no ETag and their own cache/charset. Root `src/worker.js` (22 Dec) already shows the pattern: home HTML replaced wholesale, manifest/sw/robots/sitemap/offline/guides/blog/faq/dmca/cookie-policy generated in-worker, icons embedded base64, theme/fixes injected into other HTML, ffmpeg-core proxied from jsDelivr. Live is a newer iteration of the same design.

## Home page asset references (live `/`, 71,953 B, sha256 `b9869cd2329d…`)

- Home is **worker-generated/replaced HTML, not the static `public/index.html` asset** (24,231 B, `8d18b9a9b96d…`). Byte diff here is expected by design, not asset drift.
- `link` refs: canonical `https://cleansaveapp.com/`, `/manifest.webmanifest`, favicon as inline `data:image/svg+xml,…` (×2). **No external script, stylesheet, or img files** — CSS/JS inline, hero/logo imagery inline `data:image/webp;base64,…` img.
- `meta` og:image/twitter:image: `https://cleansaveapp.com/og-image.png` (exact match with local).
- Inline JS refs: `import('/ffmpeg/index.js')`, `import('/ffmpeg-util/index.js')`, `coreURL …/ffmpeg-core/ffmpeg-core.js`, `wasmURL …/ffmpeg-core/ffmpeg-core.wasm`, `navigator.serviceWorker.register('/sw.js')`.
- Manifest icons: `/icon-192.png?v=logo1`, `/icon-512.png?v=logo1`, `/icon-maskable-512.png?v=logo1` (fetched without query below; query variant not separately hashed).

## Sitemap (live, worker-generated, 2,738 B vs local 2,384 B)

29 URLs, all 200: `/`, `/tiktok-video-downloader`, `/facebook-video-downloader`, `/instagram-reels-downloader`, `/youtube-video-downloader`, `/video-splitter`, `/video-trimmer`, `/video-compressor`, `/video-to-mp3`, `/video-to-gif`, `/video-thumbnail-extractor`, `/video-merger`, `/video-converter`, `/video-watermark`, `/photo-tools`, `/blog`, `/faq`, `/about`, `/contact`, `/privacy`, `/terms`, `/dmca`, `/guides/tiktok-downloader`, `/guides/facebook-downloader`, `/guides/instagram-downloader`, `/guides/video-splitter`, `/guides/watermark`, `/guides/troubleshooting`, `/cookie-policy`.

Note `/youtube-video-downloader` is in the live sitemap and serves 200 (72,834 B, worker-style page, no local file) even though home/footer text says YouTube downloading is not supported — flagged for owner/manager decision, not changed here.

## Parity table — local `public/` vs live canonical path

| Local file | Live path | HTTP | Verdict | Local B | Live B | Local sha256[:12] | Live sha256[:12] | Class |
|---|---|---|---|---|---|---|---|---|
| `about.html` | `/about` | 200 | DIFF | 3224 | 8196 | `0aa60ccc6faf` | `6a4914ee6b1e` | worker-injected HTML |
| `admin-apple-touch-icon.png` | `/admin-apple-touch-icon.png` | 200 | MATCH | 15447 | 15447 | `3157f11090c5` | `3157f11090c5` | static asset |
| `admin-icon-192.png` | `/admin-icon-192.png` | 200 | MATCH | 13834 | 13834 | `3d21cd4ac094` | `3d21cd4ac094` | static asset |
| `admin-icon-512.png` | `/admin-icon-512.png` | 200 | MATCH | 25484 | 25484 | `976bfb0643c9` | `976bfb0643c9` | static asset |
| `admin-manifest.webmanifest` | `/admin-manifest.webmanifest` | 200 | MATCH | 542 | 542 | `05deff3ca345` | `05deff3ca345` | static asset |
| `apple-touch-icon.png` | `/apple-touch-icon.png` | 200 | DIFF | 14637 | 5070 | `340a886961b9` | `2765488467ee` | worker-embedded icon |
| `contact.html` | `/contact` | 200 | DIFF | 2506 | 7531 | `d6c285ab9fc1` | `adda7ed2d1a9` | worker-injected HTML |
| `facebook-video-downloader.html` | `/facebook-video-downloader` | 200 | DIFF | 5121 | 11697 | `c22a48e647ab` | `4f42f80a326f` | worker-injected HTML |
| `favicon-16x16.png` | `/favicon-16x16.png` | 200 | MATCH | 728 | 728 | `d83e8387f4bd` | `d83e8387f4bd` | static asset |
| `favicon-32x32.png` | `/favicon-32x32.png` | 200 | MATCH | 1776 | 1776 | `75de723beb2d` | `75de723beb2d` | static asset |
| `favicon-48x48.png` | `/favicon-48x48.png` | 200 | MATCH | 2907 | 2907 | `02d15f1c8c36` | `02d15f1c8c36` | static asset |
| `favicon.ico` | `/favicon.ico` | 200 | DIFF | 5992 | 498 | `a6b2cfbf7ea3` | `99d11d7a6aad` | worker SVG (GET); static .ico on HEAD |
| `fc0ea7dae29941c6f6765f1c56781244.txt` | `/fc0ea7dae29941c6f6765f1c56781244.txt` | 200 | MATCH | 32 | 32 | `acdb05c2c93b` | `acdb05c2c93b` | static asset |
| `ffmpeg-util/const.js` | `/ffmpeg-util/const.js` | 200 | MATCH | 53 | 53 | `f08f7b0bf73a` | `f08f7b0bf73a` | static asset |
| `ffmpeg-util/errors.js` | `/ffmpeg-util/errors.js` | 200 | MATCH | 175 | 175 | `3658a446ec7d` | `3658a446ec7d` | static asset |
| `ffmpeg-util/index.js` | `/ffmpeg-util/index.js` | 200 | MATCH | 4775 | 4775 | `0b33f10af680` | `0b33f10af680` | static asset |
| `ffmpeg-util/types.js` | `/ffmpeg-util/types.js` | 200 | MATCH | 11 | 11 | `8e609bb71c20` | `8e609bb71c20` | static asset |
| `ffmpeg-util/utils.js` | `/ffmpeg-util/utils.js` | 200 | MATCH | 68 | 68 | `e5c1432e5e6a` | `e5c1432e5e6a` | static asset |
| `ffmpeg/classes.js` | `/ffmpeg/classes.js` | 200 | MATCH | 9747 | 9747 | `7a829c898bdb` | `7a829c898bdb` | static asset |
| `ffmpeg/const.js` | `/ffmpeg/const.js` | 200 | MATCH | 1016 | 1016 | `9e3bc9dd8478` | `9e3bc9dd8478` | static asset |
| `ffmpeg/errors.js` | `/ffmpeg/errors.js` | 200 | MATCH | 332 | 332 | `619310d7ef5f` | `619310d7ef5f` | static asset |
| `ffmpeg/index.js` | `/ffmpeg/index.js` | 200 | MATCH | 58 | 58 | `cad19572420f` | `cad19572420f` | static asset |
| `ffmpeg/types.js` | `/ffmpeg/types.js` | 200 | MATCH | 295 | 295 | `72f80e6fd44f` | `72f80e6fd44f` | static asset |
| `ffmpeg/utils.js` | `/ffmpeg/utils.js` | 200 | MATCH | 138 | 138 | `8c2e0e16445f` | `8c2e0e16445f` | static asset |
| `ffmpeg/worker.js` | `/ffmpeg/worker.js` | 200 | MATCH | 5085 | 5085 | `feff0ac937ea` | `feff0ac937ea` | static asset |
| `icon-192.png` | `/icon-192.png` | 200 | DIFF | 12507 | 5698 | `5ffd2841e426` | `d19de5e9199b` | worker-embedded icon |
| `icon-512.png` | `/icon-512.png` | 200 | DIFF | 13531 | 29005 | `86dfd50b731a` | `6fda8933054e` | worker-embedded icon |
| `icon-maskable-512.png` | `/icon-maskable-512.png` | 200 | DIFF | 77132 | 29005 | `f0fae7adba07` | `6fda8933054e` | worker-embedded icon (= icon-512 bytes) |
| `index.html` | `/` | 200 | DIFF | 24231 | 71953 | `8d18b9a9b96d` | `b9869cd2329d` | worker-replaced home |
| `instagram-reels-downloader.html` | `/instagram-reels-downloader` | 200 | DIFF | 4904 | 11480 | `c95a83c8cecb` | `862862a0bb88` | worker-injected HTML |
| `lab-dashboard.html` | `/lab-dashboard.html` | 403 | HTTP 403 | 873 | 122 | `04de40d79ec4` | `1c26c5394af6` | gated/not public |
| `lab.html` | `/lab.html` | 403 | HTTP 403 | 47440 | 122 | `80cb663fd889` | `1c26c5394af6` | gated/not public |
| `manifest.webmanifest` | `/manifest.webmanifest` | 200 | DIFF | 599 | 538 | `ed2e738b33eb` | `1134c0ccadfa` | worker-generated |
| `muse-logo.png` | `/muse-logo.png` | 200 | MATCH | 41348 | 41348 | `c470b58877cd` | `c470b58877cd` | static asset |
| `og-image.png` | `/og-image.png` | 200 | MATCH | 74809 | 74809 | `63d41f7ff26b` | `63d41f7ff26b` | static asset |
| `owner-login.html` | `/owner-login.html` | 404 | HTTP 404 | 2952 | 9 | `e6dd6462929f` | `e3ebaa16dd9d` | gated/not public |
| `paste.js` | `/paste.js` | 200 | MATCH | 4079 | 4079 | `fa158b0b0451` | `fa158b0b0451` | static asset |
| `photo-tools.html` | `/photo-tools` | 200 | DIFF | 25189 | 31820 | `8c6f0efd07c4` | `5f5dc5ba7373` | worker-injected HTML |
| `premium.css` | `/premium.css` | 200 | MATCH | 5519 | 5519 | `8202a8c94778` | `8202a8c94778` | static asset |
| `privacy.html` | `/privacy` | 200 | DIFF | 3232 | 8182 | `24df68d152b2` | `bdcf9901c77b` | worker-injected HTML |
| `robots.txt` | `/robots.txt` | 200 | DIFF | 176 | 178 | `db370ce992bb` | `aa93ae26ed83` | worker-generated |
| `sitemap.xml` | `/sitemap.xml` | 200 | DIFF | 2384 | 2738 | `2708da862da6` | `0d4b24185f01` | worker-generated |
| `sw.js` | `/sw.js` | 200 | DIFF | 2347 | 1428 | `197323451cd9` | `839e4ce94068` | worker-generated |
| `terms.html` | `/terms` | 200 | DIFF | 2717 | 7659 | `5c5e2c2ab43d` | `39252faa01db` | worker-injected HTML |
| `tiktok-video-downloader.html` | `/tiktok-video-downloader` | 200 | DIFF | 5291 | 11867 | `76d1e34ff291` | `93510ab0709a` | worker-injected HTML |
| `tools.js` | `/tools.js` | 200 | DIFF | 8435 | 8449 | `a7767fa78fa0` | `cbfcb946e92a` | worker-served/rewritten (no ETag, charset) |
| `video-compressor.html` | `/video-compressor` | 200 | DIFF | 5239 | 11495 | `537d23ffd5ff` | `36eb1da71000` | worker-injected HTML |
| `video-converter.html` | `/video-converter` | 200 | DIFF | 5448 | 11649 | `55cb43bfa228` | `cc78e2049cb3` | worker-injected HTML |
| `video-merger.html` | `/video-merger` | 200 | DIFF | 5148 | 11386 | `236fc4c6e5cc` | `a820977dc3ce` | worker-injected HTML |
| `video-splitter.html` | `/video-splitter` | 200 | DIFF | 23082 | 29299 | `0dbb143845ba` | `8f31befa6f04` | worker-injected HTML |
| `video-thumbnail-extractor.html` | `/video-thumbnail-extractor` | 200 | DIFF | 5224 | 11469 | `936da6aa613b` | `3d7066f8c019` | worker-injected HTML |
| `video-to-gif.html` | `/video-to-gif` | 200 | DIFF | 5175 | 11420 | `0eb4e23f6097` | `b8b889edb595` | worker-injected HTML |
| `video-to-mp3.html` | `/video-to-mp3` | 200 | DIFF | 5156 | 11397 | `45e515c5a636` | `65c68d026907` | worker-injected HTML |
| `video-trimmer.html` | `/video-trimmer` | 200 | DIFF | 5146 | 11382 | `2df74b0c1a22` | `74b4363bb1d9` | worker-injected HTML |
| `video-watermark.html` | `/video-watermark` | 200 | DIFF | 23720 | 30032 | `b6c2029a7e17` | `7ea572aceb99` | worker-injected HTML |

## Live-only paths (served 200, no file in root `public/`)

| Live path | HTTP | Live B | Live sha256[:12] | Content-Type | Likely source |
|---|---|---|---|---|---|
| `/blog` | 200 | 4535 | `6766f49b29e3` | text/html; charset=utf-8 | worker-generated page |
| `/cookie-policy` | 200 | 3012 | `7757c46fd3b6` | text/html; charset=utf-8 | worker-generated page |
| `/dmca` | 200 | 2613 | `83cad717c56b` | text/html; charset=utf-8 | worker-generated page |
| `/faq` | 200 | 2694 | `79f8a79524f0` | text/html; charset=utf-8 | worker-generated page |
| `/ffmpeg-core/ffmpeg-core.js` | 200 | 111804 | `67a48f11645f` | text/javascript; charset=utf-8 | worker proxy of jsDelivr @ffmpeg/core (per local worker code) |
| `/ffmpeg-core/ffmpeg-core.wasm` | 200 | not fully downloaded | `-` | application/wasm | worker proxy, capped fetch — size/hash not taken |
| `/guides/facebook-downloader` | 200 | 1734 | `32702813d84c` | text/html; charset=utf-8 | worker-generated page |
| `/guides/instagram-downloader` | 200 | 1705 | `90c5c6497f29` | text/html; charset=utf-8 | worker-generated page |
| `/guides/tiktok-downloader` | 200 | 1784 | `97d5c7e7d406` | text/html; charset=utf-8 | worker-generated page |
| `/guides/troubleshooting` | 200 | 1732 | `42d6766f4c64` | text/html; charset=utf-8 | worker-generated page |
| `/guides/video-splitter` | 200 | 1705 | `6de0fa533c60` | text/html; charset=utf-8 | worker-generated page |
| `/guides/watermark` | 200 | 1637 | `ad43e4b9ee17` | text/html; charset=utf-8 | worker-generated page |
| `/offline` | 200 | 735 | `6dec91313bf5` | text/html; charset=utf-8 | worker-generated page |
| `/youtube-video-downloader` | 200 | 72834 | `a1fade07ebb7` | text/html | worker-generated page |

## Redirects / gated / missing

- All 18 public `.html` URLs (`/index.html`, `/about.html`, tool pages, …) return **307** to the clean URL — consistent with `html_handling = "drop-trailing-slash"`. Not missing content.
- `/lab.html` and `/lab-dashboard.html`: **403** unauthenticated (122 B body). Local files exist (47,440 B / 873 B) but served bytes cannot be verified without owner auth — parity unknown, correctly gated.
- `/owner-login.html`: **404** (9 B). Local file exists (2,952 B) but is not served at that path; login is evidently at a worker-controlled path. Do not treat local owner-login.html as live.
- Nothing else local was missing live: every other local file's canonical path returned 200.

## Key diffs worth acting on

1. **`/tools.js` functional diff:** live 8,449 B `cbfcb946e92a…` vs local 8,435 B `a7767fa78fa0…`. One line differs: live WebM encode uses `libvpx`/`-b:v 1M`/`-crf 10`/`-threads 1`/`libvorbis`; local uses `libvpx-vp9`/`-b:v 0`/`-crf 32`/`libopus`. Live has no ETag + `charset=utf-8`, i.e. worker-served/rewritten — root `public/tools.js` is not what users run.
2. **Icons/favicon replaced by worker:** `/favicon.ico` GET returns 498 B SVG (`image/svg+xml`) vs local 5,992 B ICO (a HEAD request still returns the static ICO type/ETag — GET/HEAD inconsistency). `/icon-192.png` 5,698 vs 12,507 B; `/icon-512.png` and `/icon-maskable-512.png` both serve identical 29,005 B (`6fda8933054e…`) vs local 13,531 / 77,132 B — maskable is no longer a distinct asset live. `/apple-touch-icon.png` 5,070 vs 14,637 B. Admin icons, by contrast, match exactly.
3. **PWA:** live `/sw.js` 1,428 B, version `cleansave-v27-quality`, vs local 2,347 B file; live manifest 538 B (icons `?v=logo1`) vs local 599 B; admin manifest matches exactly (542 B). Live robots 178 B adds `/lab/` + `/api/lab` disallows vs local 176 B.
4. **HTML pages:** small tool/info pages serve ~6.2–6.6 KB more than local files (worker theme/fixes injection); splitter/watermark/photo-tools similar (+6.2–6.6 KB). Underlying asset drift cannot be separated from injection by byte hash alone — would need the deployed worker to de-inject, out of read-only scope.
5. **ffmpeg:** all 12 local `ffmpeg/` + `ffmpeg-util/` JS files match live exactly. Core JS/WASM are not local assets: `/ffmpeg-core/ffmpeg-core.js` 111,804 B `67a48f11645f…`, WASM 200 `application/wasm` (capped fetch).
6. **Exact-match static set (24):** admin-apple-touch-icon, admin-icon-192/512, admin-manifest, favicon-16/32/48, IndexNow txt, all ffmpeg + ffmpeg-util JS (12), muse-logo, og-image, paste.js, premium.css.

## Limitations

- Single snapshot; Cloudflare cache (`cf-cache-status: HIT` on many assets, home `max-age=300, s-maxage=3600`) means a just-deployed change could lag — hashes are of bytes actually served at check time.
- Query-string variants (`?v=logo1`) not separately hashed; plain paths fetched.
- WASM full size/hash not taken (2 MB cap, no local equivalent). Lab bytes unverifiable unauthenticated. HTML underlying-asset parity inseparable from worker injection (above).
- No other local snapshot dir was byte-compared file-by-file; only hash-searched for the differing live assets (zero hits) and dated.


# CleanSave P2.2 — assets / FFmpeg mux / tools spot (review-only, 2026-12-26)

Candidate `../worker-p22-candidate.js` sha256
`83893d69f410602463bcfad3f0aabe4c86ed018b9d3bd551709d7407a5b816f9`
(326,818 B, `node --check` OK, hash unchanged before/after this check).
**No candidate edit, no deploy, no preview.** Live = read-only sequential GETs
to cleansaveapp.com (~0.3 s apart, identity encoding) at 2026-12-26T15:02Z.
Local = candidate in Node with a recording mock `env.ASSETS` serving root
`video-downloader/public/` — a mock, **not** production assets.
Evidence: `check.mjs` + `results.json` + `check-run.txt`, `no-assets-probe.txt`,
`mux/`, `imgly-test.mjs` + `imgly-results.json` + `photo-bg-p22.png`.

## 1) Asset source-of-truth reconcile

### Deploy invariant (exact)
Production assets are the **live Cloudflare ASSETS binding already attached to
`cleansave-downloader`**, preserved by a content-only worker PUT. Batch1 method
(`batch1-2026-12-26/deploy/deploy-final.py`): `PUT
/accounts/<id>/workers/scripts/cleansave-downloader/content`, multipart
metadata `{main_module:"worker.js"}` + `worker.js` only — no assets part;
result `has_assets:true`. **Deploy of P2.2 must be that same content-only
keep-assets PUT. Never `wrangler deploy` / never redeploy local `public/`**
(root `wrangler.toml` points `[assets] directory="./public"`, `main="src/worker.js"`
— both stale vs live; redeploying them would roll production back, per
`p21-2026-12-26/asset-parity.md`). Local `public/` is **not certifiable** as the
production asset source: no local copy hash-matches all live-served bytes.

### Candidate ASSETS usage (code + recording mock)
`env.ASSETS.fetch` at candidate lines 1271 (owner-login), 1628 (`/paste.js`),
1641 (`/tools.js`), 1653 (fallthrough for everything else). Without ASSETS
(`no-assets-probe.txt`): `/`, `/youtube-video-downloader`, `/photo-tools`,
`/premium.css`, `/tools.js`, `/paste.js`, `/ffmpeg/index.js`, `/og-image.png`
all **404**; only worker-generated routes survive. So ASSETS is load-bearing
even for the worker-replaced home page (home/YT HTML is substituted only after
a 200 HTML asset response; YT fetches the `/` asset).

Route classes (GET; 70 routes run = 41 p2 test-routes + 29 extra, 68×200,
`/lab` 403 unauth, `/nonexistent-xyz` 404):

| Class | Routes | ASSETS call |
|---|---|---|
| Worker-generated, no ASSETS | `/blog` `/faq` `/dmca` `/cookie-policy`, `/guides/*` (6), `/offline`, `/sw.js`, `/manifest.webmanifest`, `/robots.txt`, `/sitemap.xml`, `/icon-192.png` `/icon-512.png` `/icon-maskable-512.png` `/apple-touch-icon.png` (embedded base64), `/favicon.ico` `/favicon.svg` (embedded SVG), `/lab` 403 | none |
| Worker proxy, no ASSETS | `/ffmpeg-core/ffmpeg-core.js` (+`.wasm` same code path) → `cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/…` (upstream stubbed locally to prove routing) | none |
| ASSETS + worker patch | `/paste.js` (runtime `<style>` injection stripped), `/tools.js` (`libvpx-vp9`→`libvpx`, `libopus`→`libvorbis`) | same path |
| ASSETS-gated, worker-replaced HTML | `/`, `/index.html`, `/youtube-video-downloader` (fetches `/` asset) | `/` resp. `/index.html` |
| ASSETS HTML + worker transform/inject | FB/IG/TT downloaders, 9 video/photo tool pages, `/about` `/contact` `/privacy` `/terms`, `/owner-login` (mock env only — production login path depends on env; not certified here) | same path |
| ASSETS static passthrough | `/premium.css`, `/ffmpeg/*.js` (7), `/ffmpeg-util/*.js` (5), `/og-image.png`, `/muse-logo.png`, admin icons + `/admin-manifest.webmanifest`, favicon PNGs 16/32/48, IndexNow txt | same path |

### Live vs local public/ static hashes (30 paths, fresh GETs)
**24/30 exact sha256 matches**: all 12 `ffmpeg/`+`ffmpeg-util/` JS, `og-image.png`
(`63d41f7f…`), `muse-logo.png`, admin icons/manifest, favicon 16/32/48,
IndexNow txt, `paste.js` (`fa158b0b…`, 4,079 B), `premium.css` (`8202a8c9…`,
5,519 B). Candidate served bytes = live bytes for 28/30.

6 live-vs-local diffs, all explained, none a candidate regression:
- `/icon-192/512/maskable-512/apple-touch-icon.png`, `/favicon.ico`: worker-embedded
  in candidate; candidate served sha = live sha exactly (e.g. icon-512/maskable
  both `6fda8933…` 29,005 B live and candidate). Local files differ — irrelevant
  if assets are kept, fatal only if `public/` were redeployed *without* the worker.
- `/tools.js`: live served 8,449 B `cbfcb946…` (already vp8/vorbis, no
  `libvpx-vp9`/`libopus`); local asset 8,435 B vp9/opus; candidate patching the
  local asset yields 8,433 B `b95afda1…` — **not byte-identical to live served**
  (live patch also changed `-b:v/-crf/-threads`; candidate only swaps encoder
  names, keeping `-b:v 0 -crf 32`). Functionally verified in batch1 fixes
  (below); underlying production asset bytes are unknowable from outside —
  patch is a no-op-safe string swap either way.
- `/paste.js` candidate-served 4,034 B vs live 4,079 B: intentional P2 strip of
  runtime style injection (CSS injected into pages as `cs-paste-css` instead).

### No-regression status check
Candidate sitemap = live sitemap: **29 URLs, identical set**, candidate
`/sitemap.xml` 2,738 B = live 2,738 B. All **29 sitemap paths: candidate-local
status = live status = 200 (29/29)**. Byte sizes differ on HTML pages
(candidate larger: P2 CSP hashes/guides/touch CSS) — expected, not a status
regression. Caveat: local HTML comes from mock root `public/`; production HTML
asset bytes may differ, so this certifies routing/status, not final page bytes.
HEAD note: live HEAD on `/sitemap.xml` returns the static asset (ETag =
local file hash) while GET returns worker-generated — pre-existing live
behaviour; candidate worker-generated routes are likewise GET-only.

## 2) Local real FFmpeg mux + imgly

### Mux (PASS, CLI with candidate's exact args)
Candidate UI mux code present in served home HTML: `needsMux` handling,
`writeFile('v.mp4')`/`writeFile('a.m4a')`, and
`ff.exec(['-i','v.mp4','-i','a.m4a','-c','copy','-shortest','-movflags','+faststart','out.mp4'])`
against self-hosted `/ffmpeg-core/ffmpeg-core.wasm`.
Local proof (`mux/`): split batch1 `tools/media/clip-a.mp4` (h264 320×240 30fps
+ aac 44.1kHz, 6.000 s) into video-only `v.mp4` (31,191 B) + audio-only
`a.m4a` (53,673 B) with `-c copy`, then muxed with the exact candidate args →
`out.mp4` 87,697 B: h264 320×240 start 0.000 dur 6.000 (180 frames counted),
aac start 0.000 dur 5.991, format dur 6.000, full decode OK (`-f null`).
Sync/duration correct. This proves the mux *recipe*; in-browser ffmpeg.wasm
execution of it was already exercised by batch1 downloader E2E (YT muxed
320×240 h264+aac 18.93 s).

### Photo-tools @imgly removal (BLOCKED locally — AI path still unverified)
Candidate `/photo-tools` 200; body imports
`cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm`, `removeBackground`
present; candidate CSP allows jsdelivr (script+connect) and `staticimgly.com`
(connect) on `/photo-tools` only. Headless Chromium attempt (`imgly-test.mjs`,
candidate local + mock public, photo.png upload, download click):
`ERR_TUNNEL_CONNECTION_FAILED` on the jsdelivr import (same as batch1), even
with the VM egress proxy configured for Chromium; curl to the same CDN URL
returns 200, so this is the VM/browser network path, not CSP and not the CDN.
Result was the honest simple fallback: status text "AI model could not load on
this device, so the simple fallback was used…", download `photo-bg-p22.png`
320×240, 29,798 B. **Blocker: AI removal needs a real-network browser/phone or
a preview deploy — neither done here (no preview per task). Do not claim AI
bg-removal works until that check passes.** Fallback path re-verified.

## 3) Tools spot
- Batch1 tools E2E (`batch1-2026-12-26/tools/results.json`): **11/12 runs pass**
  (trimmer, compressor, mp3, gif, thumbnail, converter-MP4, merger, splitter,
  watermark, photo enhance+passport, photo bg fallback); sole fail was
  converter WebM on the pre-fix candidate. Batch1 fixes then verified WebM:
  converter + splitter outputs ffprobe **vp8+vorbis** (2.023 s/27,115 B;
  2.003 s/26,352 B, re-probed here), browser suite 13/13.
- Candidate now: all 10 tool pages 200 locally (`/video-splitter`,
  `/video-converter`, `/video-watermark`, `/video-trimmer`,
  `/video-compressor`, `/video-to-mp3`, `/video-thumbnail-extractor`,
  `/video-merger`, `/video-to-gif`, `/photo-tools`).
- WebM vp8/vorbis code present: candidate `/tools.js` contains `'libvpx'` +
  `libvorbis`, no `libvpx-vp9`/`libopus`; splitter/watermark pages likewise
  patched (vorbis present, vp9/opus absent); converter page has no vp9/opus
  strings (args live in tools.js). Watermark WebM still not E2E-run (batch1
  limit, unchanged).

## Blockers / limits (exact)
1. **Imgly AI path unverified** — VM headless Chromium cannot tunnel to
   jsdelivr/staticimgly; needs real-network browser/phone or preview. Fallback OK.
2. **Production ASSETS bytes not certifiable from outside** — local `public/`
   ≠ production (24/30 static exact; HTML/tools.js/paste served bytes differ by
   worker design). Deploy must be content-only keep-assets PUT; never redeploy
   `public/`. Final page-byte verification only possible post-deploy/preview.
3. `/tools.js` candidate patch ≠ live served bytes (encoder-name swap only);
   functionally batch1-verified, byte-parity not claimed.
4. Watermark WebM + compressor-enlarges-small-files: pre-existing, unchanged.

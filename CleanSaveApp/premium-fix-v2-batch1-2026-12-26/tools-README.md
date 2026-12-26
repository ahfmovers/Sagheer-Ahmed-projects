# CleanSave batch1 track B — every-tool E2E (26 Dec 2026)

REVIEW only. Candidate `worker-premium-v2-candidate.js` sha256
`3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a` (verified before + after; not edited).
No deploy/merge/ads/DNS/spend.

## Method
- Candidate served locally via node harness (`tools-e2e.mjs`, port 8793), mock env.
  Tool pages are NOT embedded in the candidate — they come from `env.ASSETS`; mock ASSETS =
  `prelaunch-2026-12-23/CleanSave-Source/public/` (newest local assets; live assets may differ — caveat).
  `/ffmpeg-core/*` served by candidate from jsDelivr `@ffmpeg/core@0.12.10` (real network fetch).
- Headless Chromium (Playwright, 390×844, service workers blocked), real UI drive:
  upload owned test media (`media/`: clip-a 6s 320×240 h264+aac, clip-b 4s, photo.png 320×240),
  run, capture browser download, ffprobe-validate (`out/`, probes in `results.json`).
- Downloader: candidate `/api/resolve` + token `/api/download` full file + ffprobe
  (files deleted after probe to keep evidence small). No login/cookies/bypass.

## Results — tools 11/12 runs (10 routes)
| Tool | Result | Output evidence |
|---|---|---|
| /video-trimmer (1–4s, default copy) | PASS | h264+aac 320×240, 4.09s (keyframe cut), 61,128B |
| /video-compressor (Balanced) | PASS | h264+aac 320×240, 6.01s, 90,993B (> tiny 87,934B input) |
| /video-to-mp3 | PASS | mp3 6.01s, 146,223B |
| /video-to-gif (3s) | PASS | gif 480×360, 2.99s, 748,821B |
| /video-thumbnail-extractor | PASS | jpg 320×240, 9,713B |
| /video-converter → MP4 | PASS | h264+aac 320×240, 6.01s, 94,211B |
| /video-converter → WebM | **FAIL** | see P1 below (3 attempts) |
| /video-merger (6s+4s) | PASS | h264+aac 320×240, 10.02s, 130,268B |
| /video-splitter (custom 2s) | PASS | 3 parts; part1 h264+aac 2.09s, 33,236B |
| /video-watermark (text) | PASS | h264+aac 320×240, 6.0s, 105,005B |
| /photo-tools enhance + passport | PASS | enhance png 320×240; passport png 413×531 (35×45 preset) |
| /photo-tools bg-remove | PASS* | png 320×240 via **simple fallback**; @imgly AI model CDN unreachable in this env (ERR_TUNNEL_CONNECTION_FAILED) — AI path unverified locally |

All tool pages HTTP 200 with file input + controls present; no page JS errors except the photo-tools CDN failures above.

## Results — downloader 4/4 eligible + gated honest
| Platform | Result | Evidence |
|---|---|---|
| Facebook reel 2288203735376232 | PASS | 360p 360×640 h264+aac, 61.54s, 1,242,513B, label match |
| TikTok vt.tiktok.com/ZSte5UvB5 | PASS | 576p 576×1024 h264+aac, 33.8s, 4,413,801B, label match |
| Instagram DhEj4E2vDun | PASS | 720p 720×1280 h264+aac, 61.65s, 2,910,823B, label match |
| YouTube jNQXAC9IVRw | PASS | 240p video 433,081B + audio 309,288B, muxed 320×240 h264+aac 18.93s, label match |
| Instagram DhXWht8xV19 (gated, excluded) | honest 422 | "age/audience-restricted… never ask for your password or cookies. Private Video Help…" |

Frozen matrix unchanged: **9/10, 9/9 eligible-accessible** (this batch re-ran 1/platform + gated only; not inflated).

## Defects
- **P1 — Converter WebM option always fails.** 320×240/6s and 160×120/2s: tab crash in headless-shell Chromium (×2);
  full Chromium: graceful "Failed: this could not finish on this device" on the tiny file.
  Likely `libvpx-vp9`/`libopus` unavailable or invalid args in the `@ffmpeg/core@0.12.10` build.
  User-facing: a listed format that never works; error message is honest, no fake success.
  Fix options (not applied): verify encoder list in core, switch WebM to vp8/vorbis if present, or remove/hide WebM option.
  Same WebM path exists in splitter/watermark `outfmt` — not run, presumably same failure.
- **P2 — Photo-tools AI bg-removal unverified in this env** (CDN tunnel failure); fallback works and produces a file.
  Needs a real-network/phone check before claiming AI removal works.
- **P2 — Compressor can output larger than input** for already-small files (no "already optimized" guard/message).
- No P0. Trimmer copy-mode duration drift (4.09s for 1–4s) is expected keyframe behaviour, accurate mode exists.

## Files
`tools-e2e.mjs` (harness; `ONLY=tool1,tool2` reruns subset), `results.json` (merged, annotated),
`run.log` (full first run), `run-retry.log` (splitter selector fix + webm), `run-webm-tiny.log`,
`run-webm-fullchromium.log`, `media/` (owned inputs), `out/` (tool outputs, 1.6MB total).
Note: first splitter failure was a harness selector bug (`#parts a` vs `button[data-dl]`), not a product defect.

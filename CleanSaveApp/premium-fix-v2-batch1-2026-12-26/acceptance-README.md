# CleanSave batch1 Track D — acceptance UI download testing (2026-12-26)

REVIEW only. Candidate `../../worker-premium-v2-candidate.js` sha256
`3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a` (verified before+after, not edited).
Nothing deployed/merged; no ads/DNS/spend. No login/cookies/bypass; public links only.

## Method
`run-acceptance.mjs` serves the candidate locally (node harness, mock `ASSETS=../../../public`,
no owner env = public view, `publicMaxQuality=1080`) and drives headless Chromium
(HeadlessChrome/161.0.8219.4) via CDP: paste URL into `#url`, click `#btn` (Download), wait for
`#result .rchip` chips, click best ≤1080p chip (for YouTube chips see defect D1 — harness clicked
the primary/first chip, which is the highest variant), capture the real browser download via
`Browser.setDownloadBehavior`, ffprobe it (video+audio+duration+format), then delete the file
(sizes recorded; `downloads/` left empty). A passive blob recorder was armed as fallback but
never used — every file came through CDP download. YouTube muxed on-device via ffmpeg.wasm in
the UI in all 4 YouTube runs (no substitute needed). Run at 2026-12-26T04:56:35.014Z.

Pool selection: `pool-probe.json`/`pool-probe.txt` (resolve-only probe of 16 public links incl.
backups; all 15 eligible resolved 200, gated IG 422). Suite B below uses 3 distinct videos per
platform at mobile 390 + 1 desktop-1280 repeat per platform = 16 UI downloads.

## Suite B — eligible acceptance (16/16 PASS)
| Case | Platform | URL | Viewport | Chip clicked | HTTP (UI network) | Downloaded size | ffprobe | Result |
|---|---|---|---|---|---|---|---|---|
| fb1-390 | facebook | https://www.facebook.com/reel/2288203735376232/ | 390 | ⬇ 360p | /api/resolve=200 /api/download?i=0=200 | 1,242,513 B | h264 360x640 + aac, 61.54s, mp4 | PASS |
| fb2-390 | facebook | https://www.facebook.com/reel/1696280765329796/ | 390 | ⬇ 360p | /api/resolve=200 /api/download?i=0=200 | 3,943,592 B | h264 360x640 + aac, 71.7s, mp4 | PASS |
| fb3-390 | facebook | https://www.facebook.com/reel/3254732211389305/ | 390 | ⬇ 360p | /api/resolve=200 /api/download?i=0=200 | 4,392,373 B | h264 360x640 + aac, 144.5s, mp4 | PASS |
| tt1-390 | tiktok | https://www.tiktok.com/@kitchenresturaint/video/7723242069229194497 | 390 | ⬇ 576p | /api/resolve=200 /api/download?i=0=200 | 4,413,801 B | h264 576x1024 + aac, 33.8s, mp4 | PASS |
| tt2-390 | tiktok | https://www.tiktok.com/@discovery/video/7166508391266045230 | 390 | ⬇ 576p | /api/resolve=200 /api/download?i=0=200 | 4,857,995 B | h264 576x1024 + aac, 59.07s, mp4 | PASS |
| tt3-390 | tiktok | https://www.tiktok.com/@nbcchicago/video/7623927089581788430 | 390 | ⬇ 720p | /api/resolve=200 /api/download?i=0=200 | 3,686,291 B | h264 720x1280 + aac, 98.33s, mp4 | PASS |
| ig1-390 | instagram | https://www.instagram.com/reel/DhEj4E2vDun/ | 390 | ⬇ 720p | /api/resolve=200 /api/download?i=0=200 | 2,910,823 B | h264 720x1280 + aac, 61.65s, mp4 | PASS |
| ig2-390 | instagram | https://www.instagram.com/reel/DhUOXsPM3x-/ | 390 | ⬇ 720p | /api/resolve=200 /api/download?i=0=200 | 11,812,634 B | h264 720x1280 + aac, 88.3s, mp4 | PASS |
| ig3-390 | instagram | https://www.instagram.com/reel/Dfc1mYxFevS/ | 390 | ⬇ 720p | /api/resolve=200 /api/download?i=0=200 | 12,241,227 B | h264 720x1280 + aac, 63.57s, mp4 | PASS |
| yt1-390 | youtube | https://www.youtube.com/watch?v=jNQXAC9IVRw | 390 | ⬇ MP4 | /api/resolve=200 /api/download?i=0=200 /api/download?i=2&part=audio=200 | 742,760 B | h264 320x240 + aac, 18.95s, mp4 | PASS |
| yt2-390 | youtube | https://youtu.be/35l5UYqahKw | 390 | ⬇ MP4 | /api/resolve=200 /api/download?i=0=200 /api/download?i=6&part=audio=200 | 27,567,394 B | h264 1920x1080 + aac, 37.2s, mp4 | PASS |
| yt3-390 | youtube | https://www.youtube.com/shorts/k5Z7sFwFF7Q | 390 | ⬇ MP4 | /api/resolve=200 /api/download?i=0=200 /api/download?i=4&part=audio=200 | 6,222,452 B | h264 480x854 + aac, 63.48s, mp4 | PASS |
| fb1-1280 | facebook | https://www.facebook.com/reel/2288203735376232/ | 1280 | ⬇ 360p | /api/resolve=200 /api/download?i=0=200 | 1,242,513 B | h264 360x640 + aac, 61.54s, mp4 | PASS |
| tt1-1280 | tiktok | https://www.tiktok.com/@kitchenresturaint/video/7723242069229194497 | 1280 | ⬇ 576p | /api/resolve=200 /api/download?i=0=200 | 4,413,801 B | h264 576x1024 + aac, 33.8s, mp4 | PASS |
| ig1-1280 | instagram | https://www.instagram.com/reel/DhEj4E2vDun/ | 1280 | ⬇ 720p | /api/resolve=200 /api/download?i=0=200 | 2,910,823 B | h264 720x1280 + aac, 61.65s, mp4 | PASS |
| yt1-1280 | youtube | https://www.youtube.com/watch?v=jNQXAC9IVRw | 1280 | ⬇ MP4 | /api/resolve=200 /api/download?i=0=200 /api/download?i=2&part=audio=200 | 742,760 B | h264 320x240 + aac, 18.95s, mp4 | PASS |
| igGated-390 | instagram | https://www.instagram.com/reel/DhXWht8xV19/ | 390 | — | /api/resolve=422 | — | — | PASS (correctly handled, separate) |

Notes: Facebook variants offered only 360p in all 3 owner reels (file matches chip label).
TikTok/Instagram files match chip labels exactly. YouTube yt2 best chip delivered true
1920x1080+aac (27,567,394 B) after on-device mux; yt3 NASA Short delivered 480x854+aac.
Total UI time per case 6.8–77.2s (YouTube slowest: download + ffmpeg.wasm mux).

## Suite A — frozen 10-case reference (separate, not re-scored here)
Prior evidence `../../ten-ten/README.md`: **9/10** original denominator (9 playable +
gated IG `DhXWht8xV19` documented age/audience-restricted, gating_type 3), 9/9
accessible-eligible. **Never 10/10.** Only the gated case was retested here, UI-only:
`igGated-390` → `/api/resolve` 422, no chips, message "Instagram has age/audience-restricted
this reel, so it only plays for a logged-in account that passes its age check — no public
download link exists for our server, and we never ask for your password or cookies…"
+ Private Video Help shown (`privHelp` display:block). Correctly handled; counted separate,
not as an eligible-suite failure. Restricted/private items are excluded from Suite B by design.

## Defects for parent to fix + retest (candidate not edited here)
- **P0: none.** Every eligible UI download produced a playable file with audio.
- **P1 D1 — YouTube quality chips are indistinguishable:** every YouTube chip renders
  "⬇ MP4" (yt1: 2 chips, yt2: 6 chips, yt3: 4 chips) although variants are
  240p/144p, 1080p…144p, 854p…256p. Cause visible in UI code: `qBadge` uses
  `v.resolution`, which is null for YouTube variants, falling back to "MP4"; the quality is
  only in `v.label`. Users cannot choose quality/size — a core-path labelling failure.
  Fix chip text from label/quality, then retest yt1–yt3 chip texts + a non-best chip click.
- **P1 D2 — Locked "🔒 1080p · Coming soon" chip is wrong in both directions:** shown when
  the source max is far below 1080p (all FB 360p, TT 576p, IG 720p, yt1 240p, yt3 854p —
  implies a locked 1080p exists), and shown *alongside* a free downloadable 1080p on yt2
  (first chip = 1080p, locked chip also 1080p — contradictory). It also sorts first, before
  the primary download chip. Only show it when a real >publicMax variant exists and is withheld.
- **P2 D3 — Quality semantics inconsistent:** YouTube Short variant labelled 854p for
  480x854 (height-based) vs TikTok/IG/FB min-side labels (720p = 720x1280, 360p = 360x640).
  If D1 is fixed from `label`, vertical YouTube will read inflated vs other platforms;
  normalise to min-side (480p) or show dimensions on chips.
- **P2 D4 — YouTube on-device mux latency:** 31–77s total in headless desktop-class CPU;
  real phones likely slower. Progress text exists; consider keeping the size/quality visible
  (see D1) so users can pick a smaller chip knowingly.

## Evidence files
- `ui-results.json` — full per-case record (chips, network HTTP, sizes, ffprobe, timings; tokens stripped)
- `ui-run.txt` — console log of the 17-case UI run (16 eligible + 1 gated)
- `pool-probe.json` / `pool-probe.txt` — resolve-only eligibility probe (selection, not acceptance)
- `cases.json`, `run-acceptance.mjs` — case list + reproducible harness (`node run-acceptance.mjs ui`)
- `ui-smoke.txt` — initial 2-case smoke (fb1+yt1) before the full run
- `downloads/` — empty by design (files deleted after ffprobe, sizes above)

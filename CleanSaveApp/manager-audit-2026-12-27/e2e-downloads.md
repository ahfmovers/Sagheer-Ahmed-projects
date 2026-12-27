# CleanSave manager-audit evidence — Batch B: fresh E2E eligible public downloads

- Live target: https://cleansaveapp.com
- Date: 2026-12-27, main run ~10:38-10:43 Asia/Dubai; supplemental retries ~10:43-10:49 Asia/Dubai
- Method: `POST /api/resolve` -> tokenised `GET /api/download` full-file download -> `ffprobe` (bytes/codec/dimensions/duration/audio). YouTube split audio fetched via `part=audio` and muxed locally with `ffmpeg -c copy` before probe, mirroring the on-device mux.
- Variant chosen: smallest video variant >=360p where available (else largest), except the labelled facebook-highest supplemental check.
- Lawful public links only; no login/cookies/bypass. No deploy/merge/ads/DNS/automation/spend/signup. Tokens are not recorded anywhere in this evidence. Downloaded media deleted after probe (see `media_deleted` in results.json; downloads/ is empty).

## Main run (12 cases: 3 per platform)

| Platform | Sample URL | Resolve HTTP | Download HTTP | Result | ffprobe metadata |
|---|---|---|---|---|---|
| facebook | https://www.facebook.com/reel/2288203735376232/ | 200 | 200 | PASS playable | 1242513 B, h264/aac, 360x640, 61.541s |
| facebook | https://www.facebook.com/reel/1696280765329796/ | 200 | 200 | PASS playable | 3943592 B, h264/aac, 360x640, 71.7s |
| facebook | https://www.facebook.com/reel/3254732211389305/ | 200 | 200 | PASS playable | 4392373 B, h264/aac, 360x640, 144.5s |
| tiktok | https://www.tiktok.com/@kitchenresturaint/video/7723242069229194497 | 200 | 200 | PASS playable | 4413801 B, h264/aac, 576x1024, 33.8s |
| tiktok | https://www.tiktok.com/@discovery/video/7166508391266045230 | 200 | 200 | PASS playable | 4857995 B, h264/aac, 576x1024, 59.07s |
| tiktok | https://www.tiktok.com/@nbcchicago/video/7623927089581788430 | 200 | 200 | PASS playable | 3686291 B, h264/aac, 720x1280, 98.325s |
| instagram | https://www.instagram.com/reel/DhEj4E2vDun/ | 200 | 200 | PASS playable | 2910823 B, h264/aac, 720x1280, 61.648s |
| instagram | https://www.instagram.com/reel/DhUOXsPM3x-/ | 200 | 200 | PASS playable | 11812634 B, h264/aac, 720x1280, 88.304s |
| instagram | https://www.instagram.com/reel/Dfc1mYxFevS/ | 422 | - | FAIL resolve | - |
| youtube | https://www.youtube.com/watch?v=jNQXAC9IVRw | 422/200 | 502 | FAIL download | - |
| youtube | https://youtu.be/35l5UYqahKw | 422/422/422 | - | FAIL resolve | - |
| youtube | https://www.youtube.com/shorts/k5Z7sFwFF7Q | 200 | 200 | PASS playable | 2524638 B, h264/aac, 240x426, 63.53s |

## Supplemental retries + Facebook highest-variant check

Transient failures in the main run were retried once with a fresh resolve; all three then passed end-to-end (below). One extra public YouTube link and a highest-variant Facebook re-download were also run.

| Platform | Sample URL | Resolve HTTP | Download HTTP | Result | ffprobe metadata |
|---|---|---|---|---|---|
| instagram-retry | https://www.instagram.com/reel/Dfc1mYxFevS/ | 422/200 | 200 | PASS playable | 12241227 B, h264/aac, 720x1280, 63.572s |
| youtube-retry | https://www.youtube.com/watch?v=jNQXAC9IVRw | 200 | 200 | PASS playable | 744413 B, h264/aac, 320x240, 19.064s |
| youtube-retry | https://youtu.be/35l5UYqahKw | 200 | 200 | PASS playable | 1965610 B, h264/aac, 640x360, 37.245s |
| youtube-alt | https://www.youtube.com/watch?v=dQw4w9WgXcQ | 200 | 200 | PASS playable | 9516517 B, h264/aac, 640x360, 213.04s |
| facebook-highest | https://www.facebook.com/reel/2288203735376232/ | 200 | 200 | PASS playable | 1242513 B, h264/aac, 360x640, 61.541s |

## Findings

- Facebook: 3/3 main cases PASS playable (all h264/aac, 360x640), plus highest-variant re-download of the first reel PASS (that reel only offered a 360p variant). The owner-reported Facebook 403 (~10:27 Dubai) was NOT reproduced on these three varied public reels; the exact owner link was not supplied in this task, so that specific link remains untested here.
- TikTok: 3/3 PASS playable (h264/aac).
- Instagram: 2/3 PASS in main run; third returned HTTP 422 `IG_PRIVATE` on first resolve, then PASS playable on fresh retry (720x1280, 12,241,227 B) — transient upstream/resolve flakiness, not a persistent failure.
- YouTube: 1/3 PASS in main run. `jNQXAC9IVRw` resolved but download returned HTTP 502 with body `{"error":"This video could not be downloaded right now (source returned 403)..."}` across 3 download attempts; fresh retry PASS. `35l5UYqahKw` returned HTTP 422 `YT_PRIVATE` ("This video is not available") on 3 resolve attempts; fresh retry PASS. Extra public link `dQw4w9WgXcQ` PASS. Pattern: intermittent source-403 / not-available responses that clear on a later fresh resolve — worth a REVIEW look at retry/backoff and error messaging; no fix deployed (owner gate).
- Overall eligible coverage after retries: Facebook 3/3, TikTok 3/3, Instagram 3/3, YouTube 3/3 distinct public links PASS playable with audio; first-attempt success was 9/12, so transient-failure rate is the regression signal to track, not a hard platform break.

## Reproducible commands (tokens redacted)

```bash
# 1) Resolve (example: Facebook)
curl -s -H 'Content-Type: application/json' \
  --data '{"url":"https://www.facebook.com/reel/2288203735376232/"}' \
  https://cleansaveapp.com/api/resolve

# 2) Download chosen variant (token from resolve response; redacted here)
curl -s -o out.mp4 'https://cleansaveapp.com/api/download?src=<urlencoded-source>&i=<variant-index>&t=<REDACTED>'
#    YouTube split audio: same URL with &part=audio, then:
ffmpeg -y -i out.mp4 -i out.m4a -c copy mux.mp4

# 3) Probe
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height \
  -show_entries format=duration,size -of json out.mp4

# Full harness used for the main run:
python3 run-batch-b.py   # writes results.json; deletes media after probe
```

Raw per-case data (resolve attempts, variant, HTTP codes, bytes, probe output, error bodies): `results.json`. Harness: `run-batch-b.py` (adapted from `possible-work-2026-12-27/matrix/run-matrix.py`).

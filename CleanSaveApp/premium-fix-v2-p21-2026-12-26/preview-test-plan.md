# CleanSave — authorised preview test plan: FFmpeg audio mux + imgly bg removal

Date: 2026-12-26. **Plan only. No preview was deployed for this document, and
nothing here authorises one.** It exists so that, if/when the owner approves a
preview deploy, the two flows that local headless testing cannot prove (real
FFmpeg.wasm mux of YouTube adaptive streams, real @imgly background removal —
both need network/CDN/WASM under the new hash CSP) are tested once, properly,
before any production decision. Candidate under test would be the then-current
reviewed worker (P2 `3ddb594f…` + P2.1 bookmarklet patch, plus the
old-browser option B/C patch if adopted — record the exact sha256 in the test
report; do not test an unrecorded build).

Why these two: P2 narrowed CSP tokens by audit (jsdelivr/staticimgly now only
on `/photo-tools`; FFmpeg routes keep `'wasm-unsafe-eval'`, `script-src blob:`,
`worker-src 'self' blob:`, `connect-src 'self' blob:`). Page-load tests pass,
but a token that is only exercised mid-conversion could still be missing.
These are the only two user flows that load WASM/workers/CDN code at runtime.

## Approvals needed before anyone deploys a preview

1. **Owner explicit approval for a preview deploy of the exact candidate
   sha256** (a general "deploy" for another package does not cover this).
   Manager (ChatGPT via GitHub) review of candidate + this plan first, per
   standing workflow; manager approval does not replace owner's.
2. Preview must be **non-production**: `*.workers.dev` preview/version URL or
   a preview environment, **no production route/domain attached**, no DNS or
   Cloudflare production setting changed, ads OFF (no ad code exists; verify
   `.ad-slot` still `display:none` on preview home), `noindex` if the preview
   hostname is crawlable.
3. **No production secrets copied to preview.** Public flows only; lab/admin
   not tested on preview. If the worker needs env vars to boot, use
   throwaway preview-only values approved by owner, never the real
   `LAB_*` secrets.
4. Test-media rights confirmed (below) — no third-party copyrighted video or
   photo used as test input.
5. Stop/rollback owner named in advance (who deletes the preview / rolls back
   the version, and by when — preview deleted after the test window, not
   left running).

## Test media (owned / public-domain only)

- **YouTube mux:** a short video **uploaded by the owner to his own channel,
  set Public** (private/unlisted will not resolve as public), containing an
  audible sync marker: e.g. 20–30 s, colour bars or a clap/flash + tone at
  start and end, speech or music bed in between. Must be uploaded at ≥720p so
  YouTube creates adaptive (video-only + audio-only) formats above 360p —
  that is what triggers `needsMux` in the home script. A second, longer
  (2–4 min) own video for the 1080p/memory case if available. Do not use
  anyone else's video, even a popular one, as the mux test input.
- **Imgly:** owner's own photo (person or object with clear edges, busy
  background), plus one synthetic graphic (product-style shot on solid
  background). One large image (~12 MP phone photo) for the memory case.
  No downloaded stock/celebrity images.
- Keep the originals; record filenames, sizes, dimensions, duration in the
  report so ffprobe results are comparable.

## Devices / browsers (record exact versions in report)

| # | Device | Why |
|---|---|---|
| 1 | Desktop Chrome (current) | Primary FFmpeg + imgly path, console/CSP capture |
| 2 | Desktop Firefox (current) | Second engine; CSP `-elem/-attr` + WASM/worker behaviour |
| 3 | Owner iPhone (Safari) | Real Safari CSP behaviour (see old-browser-decision.md), memory limits, 150 MB mux cap, no view-source/bookmarklet-on-mobile message |
| 4 | Android Chrome (mid-range if available) | Largest downloader audience class; clipboard + download-to-device behaviour |

Minimum to pass the gate: 1 + 3. Firefox/Android failures are recorded as
bugs with severity, not silently skipped.

## Test A — YouTube adaptive audio mux (home + /youtube-video-downloader)

Code path being proven: resolve → variant chip with `data-mux` → download
video part → `fetch /api/download?…&part=audio` → `muxAudio()` imports
`/ffmpeg/index.js` + `/ffmpeg-util/index.js`, loads
`/ffmpeg-core/ffmpeg-core.{js,wasm}`, runs
`-i v.mp4 -i a.m4a -c copy -shortest -movflags +faststart out.mp4` in a
worker → blob saved. Combined size cap in code: 150 MB
(`blob.size+audioBlob.size>157286400` → "too large to mux on phone").

Steps per device:
1. Open preview `/`, paste own public YouTube URL, resolve. Record variants
   offered (expect progressive 360p + adaptive 720p/1080p with mux).
2. Download **720p** (mux path). Keep screen open as instructed. Record:
   progress text/bar behaviour, time to complete, any error message verbatim.
3. Repeat for **1080p** on desktop; on iPhone attempt 1080p only with the
   short video, and record memory behaviour (tab reload/crash = fail with
   evidence, not a retry loop).
4. Download **360p** (progressive, no mux) as control — must not load FFmpeg.
5. Repeat step 2 once on `/youtube-video-downloader` (CSP class unified with
   home in P2 — prove it, don't assume).
6. Failure cases (desktop only): go offline mid-mux → clear error, no hang,
   no partial file saved as if good; background the tab during mux on phone
   → record behaviour; oversized case only if an own video legitimately
   exceeds the cap (do not manufacture via third-party content) — otherwise
   mark cap message "code-inspected, not exercised".

Pass criteria (all required):
- Output file plays with sound in the device's native player; A/V sync:
  start/end markers within ~200 ms by ear/eye, no drift over the clip.
- `ffprobe -show_streams -show_format -of json` on the saved file (desktop
  copy) shows exactly one `h264` video stream at the requested resolution
  and one `aac` audio stream; container duration within 0.5 s of the source;
  audio stream present for the full duration (not truncated by `-shortest`
  beyond source A/V difference).
- Faststart: `moov` box before `mdat` (check with ffprobe box listing or a
  small Python box-order read) — proves `+faststart` survived.
- Zero CSP violations in console during the whole flow; network requests only
  to the preview origin (resolve/download/`/ffmpeg*` core) — **no jsdelivr,
  no staticimgly on home/YT** (that narrowing is the point of the test).
- No silent failure: every failure above produced the in-page error message,
  never a stuck spinner >60 s without progress.

## Test B — imgly background removal (/photo-tools)

Code path: choose image → "Remove background with AI" → dynamic
`import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm')`,
model/assets from `staticimgly.com`, ONNX Runtime WASM + blob workers,
`model:'small'`, PNG output, result composited on canvas. CSP photo class is
the only route allowed jsdelivr (script+connect) + staticimgly (connect).

Steps per device:
1. Open preview `/photo-tools`, load own photo, run AI removal **cold**
   (first time: model download + progress % + "keep this screen open").
   Record time, data downloaded if visible, result quality screenshot.
2. Download/save the result PNG. Inspect: dimensions unchanged, subject
   opaque and complete (hair/edges sane), background transparent (checker/
   alpha), no white halo box.
3. Run again **warm** (same image / second image) — model should be cached,
   materially faster, no re-download of full model.
4. Large ~12 MP image on desktop + iPhone; record time/memory, any crash.
5. Failure case: offline before first run (fresh profile/private window) →
   clear error in `#bgStatus`, page still usable, retry after reconnect
   works. Also confirm non-AI photo tools still work with network to
   jsdelivr blocked (they must not depend on it).

Pass criteria (all required):
- Result PNG has an alpha channel (verify desktop copy: `ffprobe`/
  ImageMagick `identify` shows RGBA; corner pixels alpha 0, subject centre
  alpha 255), same pixel dimensions as input.
- Zero CSP violations; network only to preview origin +
  `cdn.jsdelivr.net` + `staticimgly.com`, and **only on /photo-tools**
  (spot-check home/tool page network in same session: neither host appears).
- Cold run completes on desktop and iPhone without tab crash; warm run
  completes and is faster; progress/status text updates (aria-live
  `#bgStatus`) rather than freezing silently.
- Image never leaves the device except the model download: no upload of the
  photo to any host in the network log (privacy claim on the page depends on
  this).

## Evidence to capture (attach to report, no secrets in screenshots)

- Candidate sha256, preview URL, date/time (Dubai), device/browser versions.
- Console log export or screenshots showing CSP violations (expect none);
  network host list per flow.
- ffprobe JSON for each mux output; PNG alpha check output.
- Timings (resolve, download, mux, cold/warm imgly), file sizes.
- Screenshots: variant chips, mux progress, saved-file playback, bg-removal
  before/after. Numbered, descriptive filenames per standing file rules.

## Rollback / cleanup

- Preview is disposable: delete the preview deployment/version after the
  test window (same day unless owner extends), confirm the preview URL no
  longer serves the candidate, and confirm production (`cleansaveapp.com`)
  was never pointed at it (check production home headers/sha of served HTML
  unchanged before vs after).
- If a later production deploy is separately approved and then fails these
  flows in production: roll back to the previous recorded worker version,
  purge/expire cached HTML (HTML is `max-age=300, s-maxage=3600,
  stale-while-revalidate` + service-worker precache — allow for stale shells
  and bump SW version if the rollback build requires it), and re-run Test A
  step 2 + Test B step 1 as smoke checks on production with the same own
  media.
- Any CSP token change made to fix a preview failure goes back through
  review + headless suite; do not hot-edit the preview into a different
  policy than the one that would ship (e.g. do not "fix" by re-adding
  `'unsafe-inline'` or jsdelivr to home).

## Gate

Production approval may be *requested* only when: Test A and B pass on
desktop Chrome + iPhone Safari, evidence above is filed, old-browser
decision (option B/C + iPhone style check) is resolved, and ASSETS-vs-public
verification from the P2 blockers is done. A pass here does not itself
approve production, AdSense, or any ad enablement — those remain separate
owner decisions.

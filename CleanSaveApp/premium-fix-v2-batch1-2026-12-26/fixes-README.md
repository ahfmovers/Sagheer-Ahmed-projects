# CleanSave batch1 P1 fixes + retest (2026-12-26)

REVIEW only — **not deployed by this agent**. Parent deploys only if gates pass.
Candidate: `../../worker-premium-v2-candidate.js`
- Before: `3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a`
  (backup `../worker-before-batch1-fixes.js`, unchanged)
- **After: `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac`**
- Diff vs backup: 77 changed lines, all in the 6 fixes below. Design/backend
  otherwise preserved; AdSense still absent/hidden (0 adsbygoogle/syndication
  strings); secret-pattern scan **0 hits**; `node --check` OK.

## Fixes (6/6)

1. **Slash canonicalization** — at `handle()` entry, repeated slashes in
   `url.pathname` collapse to one before auth/ASSETS; canonical URL is used for
   the ASSETS fetch on GET/HEAD. `//lab`, `///lab`, `//lab-dashboard`,
   `//api/lab/info` now hit the exact-path auth checks (403 unauthenticated);
   with a hidden `LAB_OWNER_LOGIN_PATH`, `//owner-login` 404s instead of
   serving the login page; public routes unaffected (`//youtube-video-downloader` 200).
2. **Session 7-day absolute + logout revocation** — `SESSION_TTL` 400d → 7d
   (`Max-Age=604800`, `exp-iat=604800`); sliding reissue in `slideSession`
   disabled (absolute expiry). Sessions carry a `jti`; logout adds jti + token
   hash to an in-isolate denylist checked in `sessionInfo()` (called by
   `labAuthMethod`). Copied cookie rejected after logout in the same isolate;
   re-login works. **Honest limits:** denylist is per-isolate (KV not bound) —
   a copied cookie may still work on another isolate until expiry (≤7d); the
   legacy `lab_auth` owner-token cookie is deterministic and not revocable
   without token rotation (unchanged pre-existing behaviour).
3. **Downloader mobile overflow** — `cs-premium-v2` + `cs-design-a` CSS now
   also injected for `/youtube-video-downloader` (home-clone page that was
   rendering unstyled), plus a targeted `cs-dl-mobile-fix` style (box-sizing,
   chips grid `minmax(0,1fr)`, card/input `min-width:0`, wrap) on all four
   downloader pages. @390: **0 elements past viewport** on YT/FB/IG/TT/home
   (was 8 elements to x=587 on YT). Screenshot: `youtube-downloader-390-fixed.png`.
4. **YouTube chips + locked chip** — `qBadge`/`qOf` now derive quality from
   min-side dimensions, else label (`720p…`), else resolution/quality; Short
   480×854 reads **480p** (min-side, consistent with other platforms). Server
   adds `withheldQuality` = max real variant quality actually withheld by the
   1080 cap (null otherwise); locked "Coming soon" chip renders only when
   `withheldQuality > publicMaxQuality` — never when max ≤1080 or free 1080p
   is shown. Live DOM: yt2 chips `1080p 720p 480p 360p 240p 144p` (no locked),
   NASA Short `480p 360p 240p 144p` (no locked, no 854p).
5. **Converter WebM** — root cause confirmed fixable: `@ffmpeg/core` lacks
   `libvpx-vp9`/`libopus`; worker patches encoder args to `libvpx` (vp8) +
   `libvorbis`. Converter args live in `/tools.js`, so the worker intercepts
   `GET /tools.js` and string-patches it (no-op if strings differ);
   splitter/watermark inline args patched in their page HTML. E2E headless
   with local `public/` assets: converter WebM **Done**, ffprobe
   `video:vp8, audio:vorbis, 2.02s, 27,115B` (`converter-webm-out.webm`);
   splitter WebM part also vp8+vorbis 2.00s (`splitter-webm-part1.webm`).
   Watermark WebM string-patched, not E2E-run.
6. **Photo-tools a11y** — worker HTML patch adds `aria-label` to all inputs
   by id (14/14 in local assets, incl. the 6 flagged) and
   `role="status" aria-live="polite"` on `#bgStatus`; no-op if markup differs.

## Retest counts (all local, candidate + `public/` mock ASSETS, nothing deployed)

| Suite | Result | Evidence |
|---|---|---|
| `retest.mjs` security/session/pages/chips-unit | **43/43 pass** | `retest-results.json` |
| `browser-retest.mjs` 390 layout, YT chips DOM, photo DOM, converter WebM | **13/13 pass** | `browser-results.json`, screenshot |
| `spot-downloads.mjs` 1 playable/platform + gated IG | **14/14 pass** | `spot-results.json` |
| Splitter WebM E2E (extra) | pass vp8+vorbis | `splitter-webm-part1.webm` |
| `node --check`, secret scan | OK, 0 hits | — |

Spot downloads (token + ffprobe): FB h264 360×640+aac 61.5s; TT h264
576×1024+aac 33.8s; IG h264 720×1280+aac 61.6s; YT h264 320×240 18.9s +
audio part aac 19.1s (mux source). Gated IG `DhXWht8xV19` unchanged: honest
422 age/audience-restricted. Frozen matrix unchanged (not re-scored).

## Remaining defects / limits

- Session revocation per-isolate only (above); cross-isolate copied cookie
  valid ≤7d. Proper fix needs KV/D1 binding — deploy decision for parent.
- Watermark WebM not E2E-verified (same patched args as converter/splitter).
- Pre-existing batch1 P2s untouched: photo-tools AI bg-removal unverified in
  this env, compressor can enlarge small files, YT mux latency, prelaunch
  hardening package not in candidate (regression P1-3, out of this task's scope).
- Live Cloudflare ASSETS behaviour still unverified until parent deploys and
  re-checks `//lab` etc. on production.

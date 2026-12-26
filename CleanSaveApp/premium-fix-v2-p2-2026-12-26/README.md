# CleanSave P2 integration — REVIEW ONLY, NO DEPLOY (2026-12-26)

Base (deployed, untouched): `../worker-premium-v2-candidate.js`
sha256 `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac` (284,058 B, re-verified after).
Candidate: **`worker-p2-candidate.js`**
sha256 **`3ddb594feafc18bc55cdb1e57963435ae060611f3f0d81401d6bfc3f508fb2be`** (321,848 B, 1,821 lines).
Rebuild: `python3 build-p2.py` (asserts base sha, applies all edits below to a copy).
Tests: `test-routes.mjs` (+`test-routes-results.json`), `test-headless.mjs`
(+`test-headless-results.json`, `screens/home-390.png`, `screens/home-1280.png`),
`test-downloads.mjs` (+`test-downloads-results.json`). Local harness only:
mock `env.ASSETS` = `../../public/`, fake local test token for admin/lab, no owner
secrets, nothing deployed, no GitHub push (parent does that).

## 1. Touch / focus (input: touch-focus/, patch verified 0 small)

Before: home/YT 31 small @390, 22 @1280; photo-tools 14 @390, 11 @1280; zero
`:focus-visible` rules on home/YT, URL input focus invisible.
After: Block A + Block B from `touch-focus/patch.css.txt` injected by the worker as
last `<style id="cs-p2-touch">` on **every transformed page** (home/YT, platform,
premium tools — `premium.css` is an asset, so equivalent is worker-injected, asset
untouched) and on embedded blog/faq/dmca/cookie/guides/offline. Not injected on
lab/login/owner pages. Extras: guide-link 44px, paste.js button 36→44px.
Recount (headless, same method): **home 0/48 @390, 0/51 @1280; YT 0/48, 0/51;
photo-tools 0/30, 0/26**; also splitter/watermark/converter 0 small both widths;
no horizontal overflow anywhere. Focus Tab probe (12 stops): **12/12 solid 3px
`#a21caf` ring** home/YT/photo both widths (URL input ring on `.input-wrap` via
`:focus-within`); splitter 11/12 + paste button's own 2px blue ring.
Visual costs (from touch audit, accepted in patch): clear × 44px shrinks URL input
~165→142px @390; footer columns taller; 44px checkbox glyphs on photo-tools.

## 2. Guides (input: guides/, 6 drafts 457–527 words)

Before: 6 embedded guides 31–53 words, orphaned (sitemap only), source canonical
all `…/guides/` (runtime replace already fixed served canonical; drafts fix source).
After: embedded `pages` replaced with the 6 drafts (review comment stripped):
tiktok 527w, facebook 517w, troubleshooting 513w, instagram 486w, watermark 471w,
video-splitter 457w (recounted served); each self-canonical
`https://cleansaveapp.com/guides/<slug>`, 14–19 internal links.
Inbound links added: `/blog` links all 6 (new guides nav); worker injects
"Read the … guide" into `/tiktok-video-downloader`, `/facebook-video-downloader`,
`/instagram-reels-downloader`, `/video-splitter`, `/video-watermark` (asset pages,
worker transform, before `</footer>`). Sitemap unchanged (already lists all 6).

## 3. Latency (input: latency/ fast-fail proposal)

Implemented, eligibility-preserving:
- **Shape tiers pre-network** (`classifyShape`): non-video → instant 422, zero
  upstream fetches — IG explore/profile/reels-feed/accounts/direct/stories, TT
  profile/home/discover, FB root/login/search/events/marketplace/gaming/watch-no-id,
  YT non-video (existing id check, message now maps to "does not look valid").
  Fixes `instagram.com/explore/` returning unrelated 200 media. Known video/share
  forms unchanged (IG reel/p/tv/share, FB reel/watch/share/fb.watch/plugins, TT
  video/vm/vt/`/t/`). Unknown supported-host shape → **1 attempt** (verified:
  `facebook.com/somepage/` = 1 upstream fetch, was ~8–14).
- **Overall resolve deadline 12s** (YT too) + per-attempt cap `min(4s, remaining)`;
  `safeFetch` now combines caller + per-hop signals (`AbortSignal.any` + fallback;
  was: caller signal discarded the 8s cap); body read streamed with 4MB cap under
  the attempt deadline (was untimed full `r.text()`).
- **IG early stop**: gated/login-wall/404 evidence from 2 distinct surfaces → stop
  (deterministic gated message). Attempt list itself NOT trimmed (all 11 surfaces
  kept for eligible reels; deadline+early-stop bound the cost).
- **YT terminal break**: private/age/members immediate (as before);
  unavailable/removed/deleted after 2 distinct clients agree (was 3 rounds×3);
  4s timeouts on `ytPlayer`/`ytVisitorData` (were untimed).
- **FB fragment repeats dropped** (`#cs2`/`#cs3` — fragments never reach the server);
  one plain Googlebot-UA attempt kept for the id branch which lacked that UA.
- **Negative cache 90s** for `*_PRIVATE` outcomes keyed by canonical platform:id
  (yt/ig/tt/fb), **in-flight coalescing**; transient errors never cached; `force`
  bypasses both. Probe-budget and observability logging from the proposal NOT
  implemented (not in task scope; probe metadata risk noted in proposal).
Measured (candidate local; before = live single samples from latency audit, not
same environment): explore/profile/etc 422 in 0–4ms, 0 upstream; gated IG
`DhXWht8xV19` 422 gated message **2,017ms** (live before: 1.59–4.06s, once
disconnected, message flip-flopped), repeat **1ms** (neg-cache); nonexistent YT
**762ms** (live before 4.11s), repeat 0ms.

## 4. CSP (input: csp/README.md) — hash route implemented and fully tested

Before (exact, only two policies):
- Default: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' https://api.ipify.org https://ipapi.co; frame-src https://www.tiktok.com https://www.instagram.com https://www.facebook.com; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
- Tool (home + 9 tools + ffmpeg paths, **not** `/youtube-video-downloader` ⚠): `default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self' blob: https://cdn.jsdelivr.net https://staticimgly.com; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`

After (hashes computed per-response on final HTML; `…` = `'sha256-…'` list):
- Default: `default-src 'self'; script-src 'self' …; script-src-attr 'none'; style-src 'self'; style-src-elem 'self' …; style-src-attr 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; frame-src 'none'; media-src 'self' blob:; font-src 'self' data:; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
- FFmpeg class (`/`, `/index.html`, **`/youtube-video-downloader` unified**, 8 `video-*`
  tools, `/ffmpeg*/`): same except `script-src 'self' 'wasm-unsafe-eval' blob: …`,
  `connect-src 'self' blob:`, `worker-src 'self' blob:`, no `upgrade-insecure-requests`
  (as tool policy before).
- Photo class (`/photo-tools` only): FFmpeg class + `https://cdn.jsdelivr.net`
  (script+connect) + `https://staticimgly.com` (connect). jsdelivr/staticimgly
  removed from home and all other tool pages.
- Removed: script/style-elem `'unsafe-inline'` everywhere, frame-src hosts →
  `'none'` (0 iframes), ipify/ipapi connect (0 references). Added
  `script-src-attr 'none'` (0 `on*=`), `font-src`/`manifest-src 'self'`.
- Coverage: transformed ASSETS pages (hash after admin-fragment injection),
  embedded blog/faq/dmca/cookie/guides/offline, owner-login, lab/lab-dashboard
  (non-transformed ASSETS HTML), HEAD/non-HTML get tight hashless policy.
- `paste.js` runtime `<style>` fixed in worker scope: `/paste.js` served with the
  `createElement('style')` injection stripped; its exact CSS injected as
  `<style id="cs-paste-css">` into pages using it (splitter, lab) with 44px button
  override; exact-text hash (`sha256-Zt6baCHRYmic4BMaWP/ZsrFnXpHilsvvgTlcfxx6cNg=`,
  matches CSP audit) also allow-listed on those routes as belt-and-braces.
- **Kept: `style-src-attr 'unsafe-inline'`** — `style="…"` attributes are pervasive
  (home 32, photo/splitter 15–17, lab 19+16 in JS templates); removing is a separate
  refactor, low XSS value vs script. This is the only remaining `unsafe-inline`.

Headless proof: **0 CSP violations on all 29 public routes + owner-login + lab 403,
and admin-variant `/`, `/video-splitter`, `/photo-tools`, `/lab`, `/lab-dashboard`**
(fake local token), external https blocked. Route test also verifies every inline
script/style hash is present in each served CSP, jsdelivr/staticimgly only on
photo-tools, YT page has wasm token.

### CSP decisions / blockers for manager+owner
1. **Bookmarklet**: home `#bmLink` `javascript:` href can no longer be clicked on
   CleanSave itself (hash CSP never allows it). Drag-to-bookmarks-bar flow unaffected
   (governed by the target page). Accept, or keep script `unsafe-inline` on home/YT
   (not recommended).
2. **Old browsers** without `style-src-elem/-attr` (pre-2022) fall back to
   `style-src 'self'` and would be unstyled. Option B (audit): add
   `style-src 'self' 'unsafe-inline' …` fallback line — modern browsers ignore it,
   scanner noise only. Not taken; decide before deploy.
3. **ASSETS ≠ public/**: all non-home proof rests on local `public/` matching deployed
   ASSETS. Hash computation auto-covers extra inline blocks, but any live-only
   `on*=`/`javascript:`/external host would break. Verify live HTML (or exact deploy
   bundle) + live `paste.js` text before enforcing. Real FFmpeg conversion / imgly
   background-removal under new CSP not run (CDN blocked locally); token set only
   narrowed where audit proved unused — run one conversion + one photo AI removal
   on a preview deploy before production.
4. No CSP report collector exists; production violations would be silent.

## Preserved / regression
- **Ads OFF**: ad-slot placements identical to base (2 on home), `.ad-slot{display:none!important}` intact; no ad code added.
- **Admin/logout**: admin fragment injects + hashes correctly, `x-cleansave-admin:1`,
  no-store; `POST /owner-logout` 303 clearing both cookies (verified); touch/guide
  injection excluded from lab/login/owner pages.
- **`/lab` unauthenticated = 403** (verified); lab auth 200.
- Downloads via patched candidate locally (resolve → token download → ffprobe):
  FB reel 2288203735376232: 200, 3,029ms resolve, 360p 360×640 h264+aac 61.5s 1.24MB;
  TT vt.tiktok.com/ZSte5UvB5: 200, 5,057ms, 576p 576×1024 h264+aac 33.8s 4.41MB;
  IG DhEj4E2vDun: 200, 4,251ms, 720p 720×1280 h264+aac 61.6s 2.91MB;
  YT dQw4w9WgXcQ: 200, 805ms, 6 variants 144–1080p (mux), 1080p download 80.9MB
  h264 1920×1080 213s, video-only by design ("sound added on your device").
  All resolve times well inside the 12s deadline; validate deadline against
  production p95 before deploy (raise to 15s if eligible p95 needs it).
- Tools spot: splitter paste button 44px + file input + guide link; trimmer fields
  populate; photo-tools checkbox 44px; home menu toggles, URL input present.
- `node --check` pass. Secret scan: no matches (key/token/private-key patterns).
  Screenshots: `screens/home-390.png`, `screens/home-1280.png` (clean, pre-Tab).

## Not done
No deploy, no secrets touched, no GitHub (parent), premium.css/paste.js assets not
edited (worker-side equivalents only), IG attempt-list trim + probe budget +
observability logging deferred (above), real FFmpeg/imgly conversion under CSP
pending preview (blocker 3).

# CleanSave Batch 1 Track A — regression / security / SEO / perf / automation

Date: 2026-12-26 (Asia/Dubai). REVIEW only. Candidate not edited, nothing deployed/merged, no ads/DNS/spend.
Candidate: `premium-fix-v2-2026-12-25/worker-premium-v2-candidate.js`
sha256 before and after: `3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a` (278,299 bytes)
Node v24.22.1. Harness imports candidate default fetch handler with mock `ASSETS`
serving real root `public/` files and invented local-only test credentials
(random salt/secret per run, never real). Resolve cases hit public platforms
unauthenticated only; no bypass/cookies/passwords.

## Evidence files (this directory only)

- `README.md` — this report
- `node-check.txt` — `node --check` exit 0
- `harness.txt` / `harness-results.json` — 104-check candidate harness (raw)
- `harness.mjs.txt` — harness source (copy to `.mjs` to rerun; writes JSON to argv path)
- `probes.txt` — path-variant / session / logout / hidden-entry probes
- `existing-tests-root-src.txt` — root suite vs root `src/worker.js` (NOT candidate)
- `existing-tests-prelaunch-src.txt` — prelaunch suite vs prelaunch `src/worker.js` (NOT candidate)
- `existing-tests-adapted-candidate.txt` — prelaunch suite adapted in /tmp, `src/worker.js` = candidate copy, prelaunch `public/` assets (caveats below)
- `automation-dryrun.json` — prelaunch automation runner, local dry-run (targets prelaunch src, NOT candidate)

## Headline counts (with denominators)

| Suite | Target | Result |
|---|---|---|
| `node --check` candidate | candidate | PASS (exit 0) |
| Custom harness | candidate | **103/104 pass, 1 fail** (fail reclassified, see below) |
| Root `test/*.test.mjs` (26 files) | root `src/worker.js` + root public | 8/26 files exit 0; 339 PASS lines / 61 FAIL lines — stale expectations vs newer root src (SW version, sitemap 18 vs 29, etc.). **Not candidate coverage.** |
| Prelaunch `CleanSave-Source/test` (33 files) | prelaunch `src/worker.js` + its public | 33/33 files exit 0; 641 PASS / 0 FAIL lines. **Not candidate coverage.** |
| Adapted prelaunch suite | candidate code + prelaunch public | 14/33 files exit 0; 331 PASS / 102 FAIL lines + 3 files crash on missing exports. Mixed signal: real gaps (below) + asset/string-check mismatch because candidate injects its own home and is a bundle. Do not read as 102 candidate defects. |
| Automation dry-run | prelaunch src | exit 0, `ok:true`, local mode, nothing sent/scheduled |

Harness 1 fail = "public home no owner-login link": the string is the intended
hidden 5-quick-tap owner entry (`location.href='/owner-login'`), no visible
Admin Tools/Logout/login link. With `LAB_OWNER_LOGIN_PATH` set, candidate
rewrites it to the custom path and `/owner-login` 404s (probes.txt). Not a defect.

## What passed on candidate (harness, 103/104)

- Routes: all 35 PUBLIC_ROUTES GET 200 (`/`, 4 downloaders, 9 tools, blog/faq/dmca/
  cookie/about/contact/privacy/terms, offline, manifest, sw.js, robots, sitemap, 6 guides).
- Public home: 0 "Admin Tools", 0 logout, no `/lab` link. Admin session home: Admin
  Tools + Logout present; `/lab` 200, `/api/lab/info` 200 owner.
- Unauth 403: `/lab`, `/lab/`, `/lab-dashboard`, `/api/lab/info`, `/api/lab/stream`,
  `/api/lab/resolve`, `/lab/automation`, `/api/lab/automation` (403 + noindex).
  `/admin-manifest.webmanifest` unauth 200 but `x-robots-tag: noindex…`, content is
  only name/start_url/icons; linked only from login page.
- Login: wrong password → 303 `?error=1`, no cookie; correct (case-insensitive email)
  → 303 `/`, `lab_session` HttpOnly+Secure+SameSite=Strict; tampered cookie → 403;
  no env secrets → fail-closed 403 / no cookie.
- Logout POST same-origin → 303, both `lab_session` and `lab_auth` cleared `Max-Age=0`.
- CSRF: cross-origin `Origin: https://evil.example` POST → 403 on `/api/resolve`,
  `/api/splitter/fetch`, `/owner-logout`, `/owner-login`, `/api/lab/resolve` (admin),
  `/lab-login`; `Sec-Fetch-Site: cross-site` → 403. No-Origin non-browser POST is not
  CSRF-blocked (422 on invalid URL) — normal for non-browser clients; browsers send Origin.
- Validation: wrong content-type 415, invalid JSON 400, empty URL 400, GET resolve 405,
  unknown API 404, unknown page 404, oversized URL 400.
- Resolve invalid/gated (7/7 clear 422, no variants): TikTok/Facebook/Instagram/YouTube
  invalid IDs, unsupported domain ("Only public TikTok, Facebook, Instagram or YouTube
  links are supported."), not-a-url, and gated IG `DhXWht8xV19` →
  "Instagram has age/audience-restricted this reel… Private Video Help…" (no bypass).
- Headers home/lab403/api: CSP, HSTS `max-age=31536000; includeSubDomains`, nosniff,
  `x-frame-options: DENY`, `referrer-policy: no-referrer`, permissions-policy,
  COOP same-origin. CSP has `object-src 'none'`, `base-uri 'self'`,
  `frame-ancestors 'none'`, `form-action 'self'` (see P2 for unsafe-inline).
- Ads inert: home `ad-slot` mentions 6, YouTube page 5, other downloaders 1 each —
  all with `.ad-slot{display:none!important}`; 0 `<ins class=adsbygoogle>`,
  0 `adsbygoogle`, 0 `googlesyndication`, 0 `ca-pub-`, 0 `data-ad-slot` on all 5 pages
  and in candidate source (ad-slot occurrences in source: 7).
- Secret scan candidate (counts only, no values printed): AIza 0, AKIA 0, ghp_ 0,
  github_pat_ 0, private-key header 0, sk_live 0, sk- 0, JWT-shape 0, ca-pub 0.
  (Earlier flagged YouTube public client key is not present in this candidate.)
- SEO 5/5 pages (home + 4 downloaders): title, meta description (89–161 chars),
  self-referencing canonical, OG title/desc/url/image/type, twitter card
  `summary_large_image`, exactly 1 H1. Schema: home WebSite; TikTok/FB/IG
  WebPage+FAQPage; YouTube WebSite only (P2).
- Sitemap: 29 URLs, includes `/youtube-video-downloader`, no lab/owner, no duplicates.
  Robots: disallows `/lab`, `/lab/`, `/api/lab`, `/lab-dashboard`, `/owner-`, `/api/`,
  Sitemap line present.
- Perf (localhost handler + mock ASSETS, NOT network/Cloudflare): home median 13.8 ms
  (runs 5.7–73.9 ms). Page weight: home 71,805 B (gzip 34,962), YouTube 67,475 B
  (gzip 34,095), TikTok 11,130 B (3,379), Facebook 10,960 B (3,372), IG 10,743 B (3,315).
- Automation in candidate: `scheduled(` 0, `cron` 0, `automation` 0, `CS_ADS` 0,
  `CS_AUTOMATION` 0, `lab/automation` 0. Nothing scheduled/activated in candidate.
  Root `wrangler.toml` has no triggers/crons. Prelaunch wrangler crons are commented out;
  prelaunch `config/automation.json`: ads enabled=false, loaderPresent=false,
  publisherId="", automation enabled=false, cronRegistered=false, all jobs enabled=false,
  alerts deliveryEnabled=false. Dry-run `scripts/automation/run-all.mjs` (local, no
  `--url`) exit 0 ok:true (health/seo/performance/backup dry-run; seo warning: no
  ads.txt, correctly absent without publisher ID). That runner targets prelaunch src.

## Defects

### P0
None confirmed. (P1-1 becomes P0-class if production ASSETS normalizes `//lab`.)

### P1
1. **Double-slash auth bypass in routing** — `//lab`, `///lab`, `//lab-dashboard`
   return 200 with private Admin Panel HTML unauthenticated in harness, and
   `//owner-login` serves login page (defeats hidden login path). Candidate auth
   check matches exact `/lab` / `/lab/` prefix, then passes raw request to ASSETS;
   mock ASSETS (file-path join, like existing tests) normalizes `//lab`→`lab.html`.
   Lab APIs still 403, so impact is private-UI disclosure + hidden-path defeat,
   but whether Cloudflare Static Assets normalizes the same way is unverified —
   canonicalize pathname (collapse slashes / reject) before auth + asset fetch.
   Evidence: probes.txt. Other variants (`/LAB`, `/%6cab`, `/lab%2ehtml`, `/lab%00`,
   `/api%2flab%2finfo`, `/owner-login/`) correctly 404, dot-segments 403.
2. **Session lifetime/revocation** — `SESSION_TTL = 400*86400`; login cookie
   `Max-Age=34560000` (400 days); copied cookie still opens `/lab` (200) after
   logout (stateless, no revocation). Prelaunch branch had 24h idle / 7d absolute /
   server-side revocation — not in candidate. Evidence: probes.txt,
   adapted owner-session failures (12).
3. **Prelaunch hardening/ads/automation package not in candidate** — candidate is
   built from root src line: no `CS_ADS_CONFIG`/`CS_AUTOMATION_JOBS`/automation
   dashboard/scheduled handler (3 adapted test files crash on missing exports:
   ads-automation, prelaunch-download, prelaunch-security), no hash-pinned CSP.
   Safe (nothing activated) but if manager expects the 23 Dec prelaunch package
   merged before launch, this candidate does not contain it. Decision needed,
   not silently assumable either way.

### P2
4. CSP `script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net`,
   `style-src 'unsafe-inline'`, connect-src jsDelivr/staticimgly on home/tool pages
   (prelaunch had hash-pinned/no-unsafe-inline). Adapted hardening/security-residual
   failures cluster here.
5. Home/YouTube page weight ~72/67 KB HTML (gzip ~35/34 KB) vs ~11 KB other
   downloaders — inline premium home duplicated on YouTube route; YouTube schema
   is WebSite only (no WebPage/FAQPage), meta description 161 chars.
6. Invalid-resolve latency 7.9–13.7 s per platform (FB 13.7s, YT 12.9s, TikTok 9.4s,
   IG invalid 7.9s, gated IG 8.1s) before clear 422 — upstream retry cost; unsupported/
   not-a-url fast (110/107 ms). No timeout messaging tested in browser.
7. Thin SEO pages: guides 1,637–1,784 B, faq 2,694 B, dmca 2,613 B, blog 4,535 B
   (adapted prod-readiness word-count failures). Sitemap itself correct (29).
8. Adapted-suite clusters needing triage before any fix claim (asset mismatch may
   explain some): convert-only/resolution string checks, dl-resume Range checks,
   owner-interface premium-home exact-match checks, splitter/watermark home-card
   checks. Root suite stale failures (61 FAIL lines) likewise need test updates
   against current root src — tests currently cannot gate a release as-is.
9. `lab-login` token fallback + `dlSecret` fallback string when `LAB_SESSION_SECRET`
   unset (source inspection): download tokens would use a known fallback secret if
   env secret missing, while lab login fail-closes. Verify production secret is set
   (32+ chars) before deploy; consider fail-closed token signing.

## Not tested / limits
Live Cloudflare ASSETS normalization (P1-1), real download file proof/quality labels,
browser/PWA rendering, rate-limit thresholds beyond CSRF/validation, valid-link
resolve matrix (other tracks), production env secret presence. Timing is localhost.

# CleanSave Premium v2 — Batch 1 (26 Dec 2026)

Manager comments 8084788277 / 8084831616 / 8084843035 / 8084867656. Owner 09:00 Dubai "Do as he say" = conditional deploy approval if gates pass.

## Scores (honest)
- Suite A frozen 10-case: **9/10** (9 playable + 1 gated IG correctly handled), 9/9 eligible-accessible. Never 10/10.
- Suite B eligible UI acceptance: **16/16** (3 distinct public videos/platform @390 + desktop repeat/platform, paste→click→download→ffprobe).
- Tools E2E: 11/12 runs pass pre-fix; converter WebM fixed + retested vp8/vorbis pass.
- Regression harness 103/104 pre-fix (1 reclassified); fixes retest harness 43/43, browser 13/13, spot downloads 14/14.
- Live smoke post-deploy: FB/TT/IG/YT 4/4 playable ffprobe h264+aac; gated IG honest 422 + Private Video Help.

## Defects found / fixed (candidate-only, then deployed)
P0: none. P1 fixed 6/6: //lab canonicalization (403 unauth), session 400d→7d + logout denylist (per-isolate limit documented), downloader-page mobile overflow, YouTube chip labels + false locked-1080, converter/splitter WebM vp9/opus→vp8/vorbis, photo-tools aria labels/live region.
P2 remaining: touch targets <44px, focus-visible, placeholder truncation, CSP unsafe-inline, invalid-resolve latency, thin guides, compressor already-optimized guard, photo bg-remove CDN unverified locally, prelaunch hardening/automation package not merged into candidate (manager decision), revocation per-isolate (KV unbound).

## Candidate / deploy
- Candidate before batch: 3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a
- Candidate deployed: a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac (284,058 B)
- Live backup before deploy: deploy/live-worker-backup-2026-12-26.js sha256 75f704e983a3200486d42ce420bfcbffe8da836ef05c8582a09608cd939547b4 (previous version d8274e35-e612-47f4-8f17-f89d385e04b0)
- Deploy: content-only PUT /content main_module only (config/assets/bindings untouched), 2026-12-26T06:03:53Z, deployment e8cb54f3-f045-4ce6-83b9-c3b55f7ee1aa, version 73ec9f3b-ac58-4ff0-9658-4c4301331928, has_assets true, bindings verified ASSETS + 4 LAB secrets (names only). Temporary chunk workers used for upload size limits, all deleted.
- Live checks: home 200 premium CSS present, no public Admin/Logout, /lab 403, //lab 403, /youtube-video-downloader 200, sitemap 200, robots 200, photo-tools 200. Ads OFF, no loader/ID. No DNS/automation/spend/merge/bypass.
- Rollback: PUT live-worker-backup-2026-12-26.js content-only same method, verify home/lab/sitemap/bindings.

## Alternatives (review-only, not restricted-URL success)
Original-file import (low) > Accounts Center export local ZIP import (medium) > Instagram API professional accounts (high/policy-gated). See alternatives-rollback/README.md.

Track evidence: regression/ tools/ screens/ acceptance/ alternatives-rollback/ fixes/ deploy/

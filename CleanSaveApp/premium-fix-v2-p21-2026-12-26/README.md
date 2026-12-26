# CleanSave P2.1 — REVIEW ONLY, NOT DEPLOYED (26 Dec 2026)

Manager Issue #1 comments 8095713311 + 8095735875. No deploy/merge/preview, ads OFF, both hidden ad slots preserved, frozen suite honest 9/10 (9/9 eligible), no gated bypass.

Candidate: worker-p21-candidate.js sha256 753e5d1c87ec9204be47c531a89e22ba062cd5d576fb154300824cadfcd29749 (325,834 B), base P2 3ddb594f untouched. Pure insertion +61/-0.

## Bookmarklet UX — fixed
Drag-to-bookmarks unchanged (javascript: href, no dragstart handler). Click on CleanSave intercepted: clear instructions (drag to bookmarks bar, click on Facebook tab; mobile options 1/2), Copy bookmarklet code button 44px, Clipboard API + textarea fallback, aria-live feedback. Hash CSP auto-hashed, script-src no unsafe-inline (only style-src-attr remains). Headless ALL PASS, 0 CSP violations, ads OFF slots x2, secret scan clean, node --check pass. Screenshot p21-home-bookmarklet-390.png local.

## Old-browser / Safari — BLOCKER, do not deploy as-is
Style hashes only in style-src-elem, bare style-src 'self'. Safari 15.4-26.1 reportedly parses but does not apply style-src-elem (WebKit 276931) — inline styles likely blocked on most iPhones today, ad-slot hiding lost. Recommendation: real iPhone Safari check first, then option B mirror style hashes into style-src (no modern weakening), option C unsafe-inline style fallback only if attrs also blocked. Not tested on Safari/old browsers. See old-browser-decision.md.

## Asset parity (read-only)
87 live paths: 66x200, 18x307, 2x403 lab, 1x404. Vs root public/ 55 files: 24 exact, 28 differ, 2 gated unverifiable, 1 missing; 14 live-only. No local dir certifiable as exact production source; redeploying root source would roll back. Sitemap 29 URLs all 200. See asset-parity.md.

## Preview test plan
Document only, no preview deployed: FFmpeg adaptive mux + imgly removal, approvals, owned media, pass criteria ffprobe/sync/alpha/CSP, devices, rollback. See preview-test-plan.md.

## Latency eligible (equivalent links, 5 interleaved rounds)
All 40 resolves 200 both sides, variants identical. Candidate cold local overall median 3,665ms p90 5,050 max 7,356 (12s deadline held). Live as-served median 1,105 p90 2,593 max 2,660. Gap confounded cold-cache/VM egress vs cache-warm/CF egress — not P2 regression evidence; true A/B needs authorized preview. See latency-regression.md.

## Share-link regression + frozen case
Valid links 20/20 candidate 200 (FB reel 360p, TikTok vt share 576p, IG 720p, YT 144-1080 mux), spot downloads ffprobe playable FB+IG h264+aac.
Frozen case IG DhXWht8xV19: expected restricted refusal; actual live+candidate 422, zero variants, Private Video Help, no bypass. Classification: restricted correctly refused (age/audience gating_type 3 proven earlier), separate restriction-handling PASS, frozen baseline unchanged 9/10 NOT 10/10. Residual defect: age-specific wording inconsistent (generic withheld message this run both sides). Separate public control IG DhEj4E2vDun 200 720p. Blocker: creator removes restriction or owner uploads own permitted file. See frozen-case.md.

## Blockers before approval/deploy
1. Safari/iPhone style-src-elem real-device check + option B/C patch review.
2. Authorized preview FFmpeg mux + imgly test.
3. Asset source-of-truth reconciliation (no certifiable local production source).
4. Gated-message wording consistency.
5. CSP report collector (P2 carry-over).

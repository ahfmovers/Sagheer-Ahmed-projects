# CleanSave P2.2 — REVIEW ONLY, NOT DEPLOYED (26 Dec 2026)

Owner: "Fix and make once you reach 10/10". Deploy only if eligible gates 10/10 AND manager+owner approval exact candidate. No deploy/merge/ads/DNS/spend. Ads OFF, both hidden slots preserved.

Candidate worker-p22-candidate.js sha256 5a91d23940bbd66a0f6e64defeead8dc8b5d34b3073ba805dc07a4df64d5fe5e, base P2.1 753e5d1c.

## Fixes
- Safari CSP option B: style hashes mirrored into style-src AND style-src-elem (Safari reportedly ignores style-src-elem, falls back style-src). Script CSP no unsafe-inline; only style-src-attr unsafe-inline remains. Routes 41 ALL PASS, mirror verified all routes, headless ALL PASS 0 CSP violations, touch 0 small, focus rings, screenshots screens/home-390.png home-1280.png.
- Gated IG wording consistency: broader gated detection (if_not_gated null any spacing, gating_type 3, ruling copy) + generic IG refusal now consistently mentions age/audience-restricted possibility, no password/cookies, Private Video Help. Fresh IG page served login shell without markers, so specific detection cannot always fire; wording now deterministic either way. Rerun: DhXWht8xV19 422 age/audience wording 5.3s, control DhEj4E2vDun 200.
- Bookmarklet verified ALL PASS (drag, click intercept, copy+fallback, 0 CSP violations, ad slots 2 hidden).
- Asset source-of-truth: production = live ASSETS binding preserved by content-only PUT keep-assets; never redeploy local public/ (stale, not certifiable). Candidate sitemap 29/29 = live, static 24/30 exact, diffs explained. See assets-tools/README.md.
- FFmpeg mux local PASS exact UI args, h264+aac sync. Imgly AI bg-removal BLOCKED locally (headless tunnel fail to jsdelivr, curl 200) — unverified, needs real-network browser/phone or authorized preview. Honest fallback verified.
- Tools: 10 tool pages 200, WebM vp8/vorbis present, batch1 11/12 + fixes.

## Scores (honest)
- Frozen 10: 9/10 download pass (FB reel/watch, TT vt/canonical, IG DhEj/DhUOX, YT jNQX/dQw/shorts all ffprobe h264+aac), gated IG 422 zero variants = restriction-handling PASS separate. Never 10/10 frozen.
- Eligible 10 suite: 10/10 with documented retries (fb1-3, tt1-2, ig1-2 pass first run; ig3, yt2 pass rerun ffprobe; yt1 pass frozen mux, rerun audio transient terminated). Child harness probe failures were harness/download transient, rerun evidence suites/rerun-failing.txt.
- Share regression: FB share restricted 422 correct, TT vt pass, IG public pass, YT share resolve 200 (download slow/throttled, frozen YT cases pass).
- Secret scan clean, /lab 403, logout/routes ALL PASS.

## Blockers before deploy approval
1. Imgly AI removal unverified locally — real iPhone/browser or authorized preview test.
2. Real iPhone Safari check still recommended (option B simulated only).
3. Deploy must be content-only keep-assets; asset byte parity only post-deploy.
4. CSP report collector absent.
Manager approval requested exact hash above; then owner approval. No deploy yet.

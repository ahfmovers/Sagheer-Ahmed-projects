# CleanSave 10/10 attempt — 25 Dec 2026
NO DEPLOY. Manager+owner approval gate.
Candidate sha256 de949fc47985af0beb7dae3d467b2b59d15ded5ac16c8fbf024d9855f3f71a3e (node --check OK)
Changes: IG extra public surfaces (/p/embed Googlebot, /tv Googlebot) + honest withheld-from-server message with Private Video Help. YT client bounded recovery already present (4 attempts, Range resume, integrity total check); verified repeat runs.
## IG DhXWht8xV19 — ineligible documented, denominator unchanged
Shortcode media_id 4059812663201717629. 40 surface/UA combos (reel/p/embed/captioned/__a=1/api-v1 www+i/oembed x googlebot/fbext/iPhone/desktop): reel/p/embed 200 with og:title @camel.1736589 "Christmas Special Behind the Scenes" + og:image only; NO og:video/video_versions/video_url/contentUrl/.mp4/.mpd anywhere; __a=1 404; api/v1 www 401, i 200 empty 106B; oembed returns page HTML no video. Public metadata, video withheld from unauthenticated server. No bypass/login/cookie collection. Counted FAIL in original 10.
## YT 35l5UYqahKw — PASS 3/3 repeat
Each run resolve 200, 720p video 15,130,837B attempt1, audio 603,551B, mux 15,755,436B h264 1280x720+aac 37.18s ffprobe. Bounded recovery in client: 4 attempts Range resume.
## Full frozen matrix
FB reel PASS, FB watch PASS, FB share exclusion restricted 422, TikTok vt PASS, TikTok canonical PASS, IG DhX FAIL/ineligible-documented, IG DhEj PASS, IG DhUOX PASS, YT jNQX PASS mux, YT dQw PASS mux, YT shorts form PASS, YT35 PASS x3 separate repeat (e2e harness timed out on duplicate large shorts before YT35; YT35 evidence yt-test 3/3).
Original denominator: 9/10. Excluding documented inaccessible IG: 9/9 eligible-accessible. NOT claimed 10/10.

## 26 Dec 2026 follow-up — root cause proven: age/audience-restricted
Owner said "Fix it". New lawful routes tested (no login cookies/session/password/fake accounts/proxies):
- api/v1/media/{id}/info/ www+i with public web x-ig-app-id + X-Requested-With/X-IG-WWW-Claim, with and without guest (csrftoken/mid) session: www 401 require_login, i 200 empty/fail or timeout. No video URL.
- GraphQL /graphql/query doc_id 8845758582119845, 10015901848480474, 24368985919464652 (401 require_login), 25981206651899035 (400), query_hash b3055c01 (401) / 2b0673e0 (400).
- yt-dlp current extractor (2026.12.12, read locally): logged-out flow = homepage LSD + get_ruling_for_content + POST /api/graphql doc_id 27130156389949648 PolarisLoggedOutDesktopWWWPostRootContentQuery variables {media_id}. Tested exactly: api/graphql returned login HTML, no media. get_ruling_for_content returned 200 {"title":"This content isn't available to everyone","description":"It can't be seen by certain audiences.","gating_type_thrift":3}.
- gallery-dl current (1.32.23) PolarisPostActionLoadPostQueryShortcodeQuery doc_id 29484480264496033 via /api/graphql: login HTML, no media.
- Page RelayPrefetchedStreamCache (Googlebot /reel + /p): xig_polaris_media present, "if_not_gated_logged_out":null, gating_ruling {gating_type:3, title:"Age-restricted content", description:"This content is age-restricted based on your age or account settings."}. Passing reel DhEj4E2vDun by contrast has if_not_gated_logged_out object + video_versions.
- Actual yt-dlp run logged-out: ERROR [Instagram] DhXWht8xV19: This content isn't available to everyone: It can't be seen by certain audiences.
- oembed graph.facebook.com 400, api/v1/oembed 400, embed cr/v/wp 200 no video, threads invalid_post, /clips 200 no video, instagr.am 404. Third-party mirrors rejected: unreliable/ToS/abuse risk for production, not used.
Conclusion: reel is age/audience-gated; only a logged-in age-passing account can play it. No lawful public route exists; using login cookies would be the prohibited bypass. Count stays 9/10 original, 9/9 accessible-eligible. NOT 10/10.
Candidate improvement (REVIEW only, NOT deployed): detect gated IG page (if_not_gated_logged_out:null + gating_ruling/Age-restricted) and return specific age-restricted message + Private Video Help steps (save in app/upload own file, or creator removes restriction/shares original). Verified locally via candidate /api/resolve harness x2: target 422 with new message; regression DhEj4E2vDun 200 720p and DhUOXsPM3x- 200 720p; full files ffprobe h264 720x1280 + AAC (2,910,823B 61.65s; 11,812,634B 88.30s). node --check OK. Secret scan: no AIza, no hardcoded IG app id added.
Candidate sha256 3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a (was de949fc4...).
Owner action that would make it work: creator removes age restriction, or owner uploads own/permitted saved file to free tools. Deploy still requires manager approval then owner approval of exact candidate.

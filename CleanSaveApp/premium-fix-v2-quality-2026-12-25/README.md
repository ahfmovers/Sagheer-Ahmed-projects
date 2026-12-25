# CleanSave Premium v2 quality push — 25 Dec 2026 (manager 8072429800 / 8072677453)
NO DEPLOY. Gate: manager approval AND owner approval.

## Hashes
- Package CleanSave-Premium-Fix.zip sha256 be80359604bbe3b33e43bb6b35a44158dc8ae7e8df8260efb9b639b4223d9160
- hero.webp sha256 607f7c84a0c1ed2073997854f80a358bc33f50afb2cdc262e6e79b4fcc28a1b7 (490x265, exact package asset, embedded data URI, rendered)
- Candidate BEFORE 4476f12e884030fbb166e8e0d6292a7299170d1a30ca8f8fc94f83fc0740f187
- Candidate AFTER 67d59d1e12a1e76a0c42fe4d56bcd8367f7aa4ce5b3ee895196f7c6ddc762891 (worker-candidate.js in this folder, node --check OK)

## Fixes
1. Facebook labels from actual media: og/hd claimed dims no longer assigned; probeVariantDimensions probes ALL non-YouTube variants (head+tail range, largest tkhd), overrides claimed dims, dedupes by verified dims, clears unverified FB resolution (no false label). dimsVerified in API.
2. YouTube: muxed + adaptive merged (muxed preferred per height, adaptive needsMux up to 1080); audio token (au) issued only for needsMux variants; part=audio without authorized token = 403 before resolve; audio content-type audio/mp4; fresh re-resolve retry is audio-aware and exact-quality (no silent quality downgrade; same-quality fallback only).
3. TikTok download 502 fixed: safeFetch collects guest cookies across redirects (vt short-link cookie was lost); fresh retry probes variants. Owner vt now 200 full 4,413,801B x3.
4. Instagram: added /p/<code>/embed/captioned/ + ?__a=1&__d=dis surfaces and JSON-LD contentUrl extraction. Owner reel DhXWht8xV19 investigated: reel/embed/p surfaces 200 but no og:video/video_versions/video_url served to unauthenticated server; __a=1 404. Honest private/inaccessible to server, no bypass/login/cookie collection.
5. Favicon: old logo favicon/apple-touch replaced with premium SVG brand (exact package cloud-download gradient); /favicon.ico and /favicon.svg serve same SVG 200 image/svg+xml. Hero replace regex fixed (aria-hidden attr) so hero.webp actually renders; mobile hero visible 108px; input height fixed 52px. SW v27.
6. Preserved: hidden ad slot (display:none), backend/tokens/Private Help, Admin pill admin-only, logout.

## E2E (local candidate, full file + ffprobe, no cherry-pick)
Eligible pass 8/10, plus shorts-form pass, exclusions separate:
- FB reel PASS label 360p·360x640 dimsVerified, file h264 360x640+aac 61.5s 1,242,513B labelMatch (was false 1080p)
- FB watch PASS same file/label
- FB share 1QGfZv1qH7 EXCLUSION restricted 422 clear Private Help message
- TikTok vt PASS after cookie fix 200 4,413,801B 576x1024 (initial run 502, fixed, retest x3 200)
- TikTok canonical resolve 576p dimsVerified; PASS after fix retest 200 4,413,801B x3
- IG DhXWht8xV19 FAIL 422 (investigation above, counted fail, not excluded)
- IG DhEj4E2vDun PASS 720x1280+aac 61.6s labelMatch
- IG DhUOXsPM3x- PASS 720x1280+aac 88.3s labelMatch
- YT jNQXAC9IVRw PASS 240p needsMux, audio token 200 audio/mp4, muxed h264 320x240+aac
- YT dQw4w9WgXcQ PASS 720p needsMux 26,455,880B + audio 3,449,447B, muxed 1280x720+aac 213s labelMatch
- YT shorts form PASS same 720p muxed
- YT 35l5UYqahKw resolve PASS 1080/720/480/360/240/144+audio; download socket terminated (googlevideo intermittent) — counted FAIL/incomplete, retry needed
Counts: strict first run eligible 7/10; after TikTok cookie fix + retest vt and canonical both pass = eligible 8/10, failures IG DhXWht8xV19 and YT35 download socket.

## Widths / admin / logout
Screenshots home-320/375/390/430/1280 (screenshots-b64), scrollWidth 305/360/375/415/1265 vs inner 320/375/390/430/1280 = overflow 0.
Home: premium assets true, brand SVG true, hero webp true, favicon SVG true, old favicon false, public admin/logout false, ad slot present hidden.
Admin (test cookie): pill true, logout true. POST /owner-logout 303 to /, clears lab_session+lab_auth Max-Age=0 (code + handler test; local http harness merges duplicate set-cookie).
/lab 403. part=audio no token 403.

## Blockers
- IG DhXWht8xV19: IG serves no video source unauthenticated; needs owner to make public/check audience or upload own file. No bypass.
- YT 35l5UYqahKw download intermittent googlevideo socket; resolve OK, retry.
- Deploy blocked until manager + owner approve exact candidate hash above.

## Secret-scan sanitization 2026-12-25
GitHub secret scanning flagged line 506 of worker-candidate.js as a possible Google API key. Verified kind only: it was YouTube's public InnerTube client key (exact match in youtube.com public page HTML), not a private owner credential; no rotation applicable. Hardcoded value removed anyway: candidate now fetches the public client key at runtime from youtube.com (ytPublicClientKey), never hardcoded. Sanitized candidate sha256 dfb22c5085cb27789ee419dd2b1b0c5385840d25526aeaa01fe943b1f16f1ff7, node --check OK. Local scan of all pushed premium-fix-v2 evidence files: 0 hits for Google/GitHub/AWS/private-key/Slack/Stripe/JWT patterns. History rewrite NOT done (owner approval required); old commit still contains the public key.

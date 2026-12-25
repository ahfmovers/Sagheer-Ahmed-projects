# CleanSave Premium Fix v2 — reviewer evidence (25 Dec 2026)

NO DEPLOY. Deployment on hold until manager approves AND owner approves.

## Exact package received
- File: CleanSave-Premium-Fix.zip (owner upload 25 Dec 2026 21:19 Dubai)
- Size: 22 KB (22528 bytes on disk; contents index.html 7351 B + hero.webp 18264 B)
- ZIP sha256: `be80359604bbe3b33e43bb6b35a44158dc8ae7e8df8260efb9b639b4223d9160`
- index.html sha256: `0c1d22e642919c043be3a378032afe4e5db874f22571d60c1728a01daa4f1be9`
- hero.webp sha256: `607f7c84a0c1ed2073997854f80a358bc33f50afb2cdc262e6e79b4fcc28a1b7` (490x265, 18264 B)

## Logo / hero verification (manager point 1)
- Package brand = inline SVG cloud-download, purple #7335ef -> pink #e52b89, path `M11 30a8 8 0 0 1-1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13H11Z` + "CleanSave" text. Package hero = hero.webp 3D platform tiles.
- FINDING: first worker candidate still embedded the OLDER owner logo (webp 16652 B, sha256 476c53377e66a32377c35a327ea2ae4439dcc0cc5f814237d736fd9cd2fabe1c) and CSS tiles — manager was right.
- FIXED in candidate (not deployed): `cs-premium-v2-assets` injection replaces every old `cs-logo-img` with the exact package SVG brand, and replaces `.platform-art` tiles with `<img>` whose data URI decodes to hero.webp bytes identical to package (18264 B, sha256 607f7c84... above, verified by decoding candidate data URIs). node --check OK.
- Rendered proof: `review.html` in this folder embeds 320/375/390/430/desktop screenshots, logo crop, hero crop, admin logout mock (PNGs also as base64 text in `screenshots-b64/` with sha256 in review.html captions; GitHub connector push is UTF-8-only, so binary PNG/WebP are committed as base64 text + embedded in review.html/preview.html).
- `preview.html` = integrated preview, standalone (hero embedded as data URI). `package-index.html` = untouched package index. `hero.webp.b64.txt` decodes to exact hero.webp.

## Measurements
Overflow 0 at 320/375/390/430/1280; input height 50px; field right 293/348/363/403/998; brand 154px mobile; tools order YouTube/TikTok/Facebook/Instagram; no public Admin Login/Logout; hidden ad slot preserved (display:none, no ad loader/ID); backend/tokens/Private Help untouched.

## Admin / Logout (owner 21:21 Dubai)
Logout in Admin Tools dropdown, admin-only injection after auth; public home has no Logout/Admin/Login. Premium restyle: pink/purple icon, pink label, divider. POST /owner-logout clears lab_session + lab_auth (Max-Age=0, HttpOnly/Secure/SameSite=Strict), 303 to /. Local test: public 200 logout=false admin=false; admin 200 logout=true; logout POST 303 both cookies cleared. Mock screenshot in review.html; `admin-preview.html` standalone.

## Playable download results (live backend unchanged, 25 Dec 2026 ~21:27-21:32 Dubai)
Full file download via resolve + signed token, ffprobe verified:
- TikTok https://vt.tiktok.com/ZSte5UvB5/ — PASS. 4,413,801 B, h264 576x1024 + AAC, 33.80s. sha256 b62326d810552691246dc647e20afe5e97bba360a3e2ee71f92dba1a43fdb3d7
- Facebook https://www.facebook.com/reel/2288203735376232/ — PASS playable, LABEL MISMATCH: variant labelled 1080p 1080x1920, actual file h264 360x640 + AAC, 1,242,513 B, 61.54s. sha256 1a8692cec60b8ba628a89db0079ed2dadeb03ea090c5b3e4f22109413854ff67
- YouTube https://www.youtube.com/watch?v=dQw4w9WgXcQ 720p — PASS after mux: video-only 26,455,880 B h264 1280x720 213.04s + audio part 3,449,447 B AAC (via &part=audio) -> muxed 29,968,068 B h264+AAC 213.04s. sha256 86193e90e48f69c9bb80cc830fdb7c95a9178fd770099df28e9d6aeebec3c4c5. Note: direct Audio token without part=audio returned 403 "Choose one of the direct quality options shown." — UI mux path uses part=audio.
- Instagram owner https://www.instagram.com/reel/DhXWht8xV19/ — FAIL 3/3, 422 private/login-walled (known limitation, no login/cookie bypass).
- Instagram alt https://www.instagram.com/reel/DhEj4E2vDun/ — PASS. 2,910,823 B, h264 720x1280 + AAC, 61.65s. sha256 bed496fec7e30a0ed7c6e6b24fe62aea17d753b8cc23fae491caa864e0363ef6
Count: 4/5 full playable files (TikTok/Facebook/YouTube-muxed/IG-alt); 1/5 fail (IG owner reel). Per platform: TikTok 1/1, Facebook 1/1 playable (quality label wrong), YouTube 1/1 after mux, Instagram 1/2.

## Explicit blockers
1. Manager approval of this evidence + owner approval — required before any deploy. Deployment ON HOLD.
2. Facebook quality label mismatch (1080p label, 360x640 file) — backend defect, not fixed in this design candidate.
3. Instagram owner reel DhXWht8xV19 still 422 (IG serves no video_versions to server; lawful paths only).
4. YouTube adaptive = video-only + on-device mux; direct Audio token 403 without part=audio.
5. Binary screenshots committed as base64/embedded HTML because connector push_files is UTF-8-only.
6. Favicon still older logo (package contained no favicon); home/header/footer brand + hero are exact package assets.

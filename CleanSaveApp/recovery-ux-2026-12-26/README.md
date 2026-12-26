# CleanSave restricted-video recovery UX — REVIEW ONLY (2026-12-26)

Manager Issue #1 comment 8096367970. Not deployed, not merged, no preview,
ads OFF, hidden ad slots preserved, zero budget. Base: P2.2 candidate
`5a91d239…` copied to a separate folder (fix batch untouched).

Candidate: `worker-recovery-candidate.js`
SHA-256 `6fda84d55865e88920e0fb3bed60edd5f24ee2046b5349508a7fafc93d32c960`
(342 KB — exceeds connector push limit, hash recorded; panel + tests pushed.)

## Implemented (working, not a report)
1. **Structured 422 + actionable choices.** `/api/resolve` restricted errors
   now return `{error, code:"IG_PRIVATE"|…, restricted:true,
   recovery:{choices:[import-original-file, import-instagram-export,
   meta-api-own-account, creator-remove-restriction], directDownload:false}}`.
   Consistent "restricted for our server" wording. Home + 4 downloader pages
   show a recovery panel next to Private Video Help on 422.
2. **Direct original-file import (local only).** Pick MP4/MOV/WebM ≤300 MB;
   extension + magic-header validation (ftyp/EBML/RIFF), fake files rejected;
   in-browser preview with dimensions/duration, save-a-copy, links to
   Converter/Trimmer/Splitter/MP3/GIF tools. Nothing uploaded.
3. **Accounts Center export guide + import (local only).** Step-by-step
   Meta export guide (Accounts Center → Your information and permissions →
   Export your information → Create export → Export to device; Meta may take
   time, download within 4 days). ZIP parsed in-browser (central directory,
   stored + deflate via DecompressionStream, ≤500 MB), videos listed,
   extracted, previewed, saved. Nothing uploaded.
4. **Meta API own-account route — capability/consent check, honest blocker.**
   Official API reads media only for professional (Business/Creator) accounts
   the user owns/manages with consent (`instagram_business_basic`, Standard
   Access, no App Review for own/managed accounts). Personal accounts
   unsupported; serving others needs Advanced Access = App Review + Business
   Verification. Panel checks all three and reports eligibility, but the
   Connect button stays disabled: **CleanSave has no Meta app
   created/approved/connected yet** — that is the blocker, not hidden.
   No password/credential fields anywhere; future flow = Meta OAuth only.
5. **Creator route:** remove restriction / make public / share original,
   then retry or import.

## Scores (kept separate, never merged)
- Frozen direct-download baseline: **9/10** (9/9 eligible) — unchanged.
  Gated IG `DhXWht8xV19` still correctly refused 422, no bypass.
- Recovery workflows: **3/4 working now** (original-file import ✓,
  export import ✓, creator/retry ✓; Meta API check ✓ but connect blocked
  on Meta app approval). Recovery is never counted as direct-link success.
- Eligible regression this run: **4/4** platforms resolve (FB/TikTok/IG/YT).

## Test evidence (`test-recovery.mjs`, ALL PASS)
- Routes `/`, 4 downloaders, photo-tools, blog, faq: 200, inline-script
  CSP hashes present, ads OFF (no loader), ad slots preserved, `/lab` 403.
- Gated IG live resolve: 422, `IG_PRIVATE`, restricted, 4 choices,
  `directDownload:false`, restriction wording.
- Browser (headless Chromium, iPhone Safari UA simulated — real Safari
  untested): panel hidden → shows on restricted, no overflow 390/1280,
  0 CSP violations; file import Ready 160×120 2s + preview/save; fake
  `.mp4` rejected by header check; export ZIP fixture parsed (1 video,
  1 photo), extracted + preview; Meta checks → eligible + blocker text,
  connect disabled. Screenshots `screens/recovery-390.png`, `-1280.png`.
- Secret scan (Google/GitHub/AWS/Stripe/private-key patterns): 0 hits.

## Remaining blockers / decisions
- Meta app creation + `instagram_business_basic` setup (owner Meta developer
  account), then OAuth wiring; Advanced Access/App Review/Business
  Verification only if serving accounts not owned/managed. No spend known.
- Real iPhone Safari test (DecompressionStream + file picker) before deploy.
- Deploy/merge: manager + owner explicit approval of exact hash above.
  Candidate must be reconciled with the P2.2 fix batch before any deploy.

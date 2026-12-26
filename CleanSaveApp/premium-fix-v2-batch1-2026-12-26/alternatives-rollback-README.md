# CleanSave Batch 1 Track E — Alternatives + Rollback Readiness (REVIEW ONLY)

Date: 2026-12-26. Candidate: `worker-premium-v2-candidate.js`, 278,299 B,
sha256 `3834ed9c08c5f484d7250bb8ec1c269904539e0bb95b60db31829fce28466e6a` (re-verified locally).
No deploy/merge/ads/DNS/spend/secrets/passwords/cookies/bypass done or proposed here.
All three alternatives below are **new features, review-only, and explicitly NOT
counted as restricted-URL success** (they do not make a gated/private/age-restricted
pasted URL resolve; the honest matrix stays 9/10 with the gated IG reel excluded
from eligible links).

Source note: official pages `https://help.instagram.com/181231772500920` and
`https://developers.facebook.com/docs/instagram-api` were opened 2026-12-26 and
returned HTTP 403 to the text fetcher, so statements below rest on web-search
evidence quoting/summarising Meta's docs (checked 2026-12-26), not on a live read
of the official pages. Re-verify on the official pages before building anything.

## 1) Alternatives research

### (a) Official Instagram API for consenting eligible creators

- Two configurations: **Instagram API with Instagram Login** (host
  `graph.instagram.com`, no Facebook Page needed) and **Instagram API with
  Facebook Login** (host `graph.facebook.com`, IG professional account must be
  linked to a Facebook Page). A newer Unified Login also exists; check current
  Meta docs before choosing, as setups/permissions are migrating.
- **Eligibility: professional accounts only** (Business or Creator). Personal
  (consumer) accounts cannot be read; the old Instagram Basic Display API that
  covered personal accounts was shut down 4 Dec 2024. So this never helps a
  personal-account owner, and never helps with someone else's restricted URL.
- **Scopes (Instagram Login):** `instagram_business_basic` (profile + media;
  required base), plus only-if-used `instagram_business_content_publish`,
  `instagram_business_manage_comments`, `instagram_business_manage_messages`
  (insights scope naming is inconsistent across Meta docs — verify).
  Facebook Login equivalents: `instagram_basic`, `pages_show_list`,
  `pages_read_engagement` (+ publish/insights scopes only if used).
- **Media access:** `GET /{ig-user-id}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,...`
  returns the consenting account's own media (reels as `media_type=VIDEO`),
  capped at the 10,000 most recent posts. `media_url` is a signed CDN link that
  **expires** (fetch promptly, never store as permanent) and is omitted for
  copyright-flagged media. Whether an age/audience-gated item owned by the
  consenting creator returns a usable `media_url` is **untested — do not claim it**.
- **Access levels:** new apps get Standard Access (only accounts with a role on
  the app — enough for owner-only testing). Serving other creators needs
  **Advanced Access = App Review (per permission: use-case description,
  screencast, test credentials/instructions, ≥1 successful API call) + Business
  Verification**. Long-lived tokens expire after 60 days (refresh flow needed);
  app secret must stay server-side (Worker secret, never in client code).
- **Terms:** Meta Platform Terms / developer policies restrict Platform Data to
  the permitted, explained purpose with valid user consent; no selling/licensing
  Platform Data, no profiling without consent, privacy policy + data-deletion
  handling required, automated collection outside the API prohibited without
  Meta's written permission. A "download your media" purpose is exactly the kind
  of use App Review may question — approval is not guaranteed and must be argued
  as creator managing/downloading **their own** content with consent.
- **Zero-cost feasibility:** API itself is free; cost is effort + verification
  documents + ongoing token/review maintenance. Feasible at $0 only if Business
  Verification passes with existing documents and no paid service is added.
- **Effort/risk: HIGH.** OAuth flow, token storage/refresh, review screencasts,
  privacy/deletion pages, policy-change risk, professional-account-only reach.
  Recommendation: last priority; only if creator-consented download becomes a
  deliberate product feature with its own approval.

### (b) Official owner media export (Accounts Center) + local import

- Official route (help article `https://help.instagram.com/181231772500920`):
  Instagram → menu → Accounts Center (some accounts: Meta Account) → Your
  information and permissions → Download/Export your information → choose the
  Instagram account → all or specific types → export to device → format
  HTML or JSON, media quality (choose High), date range → Create files.
  Meta prepares one or more ZIP files; preparation can take from minutes up to
  30 days per help-page summaries, and finished files are downloadable for
  **4 days** only.
- **Contents (depending on chosen types):** posts/reels/stories media files,
  captions/dates, profile info, and — if "all" is chosen — messages, comments,
  followers etc. That sensitivity is the main design constraint: guide users to
  pick **specific types (content/media only)** and High quality, JSON if CleanSave
  import is intended (HTML is for human browsing).
- **Privacy-preserving local import design (review-only):**
  1. File picker accepts the export ZIP(s) on the user's device; **nothing is
     uploaded** — parse in-browser (bundled ZIP reader / `DecompressionStream`),
     no server endpoint, no analytics on file contents.
  2. Index only media entries (video extensions under media/posts/reels/stories
     paths), show a local list with dates/sizes, extract chosen videos via
     Blob URLs for save/share or hand-off into existing on-device tools.
  3. Guardrails: multi-ZIP support, large-file streaming/memory limits (phone
     RAM), zip-bomb/path-traversal limits (entry count, uncompressed size caps,
     sanitised names), clear "this file contains private data — CleanSave never
     sees it" copy, and a wipe/close action that drops all Blob URLs.
  4. Honest limits: export quality is what Meta provides (not guaranteed
     original), preparation delay + 4-day window make it a backup route, not an
     instant downloader; deleted/expired content may be absent.
- **Effort/risk: MEDIUM.** No Meta app/review/tokens, works for personal
  accounts, fully lawful owner route. Risks are UX (big ZIPs on phones, menu
  labels change) and support burden, not policy. Good second priority.

### (c) Direct original-file import with creator permission

- User uploads/selects **their own original file** (or a file they have the
  creator's permission to use) into the existing CleanSave tools
  (compress/convert/trim/MP3/thumbnail/photo tools) instead of pasting a URL.
- Best quality (true original, no platform recompression), instant, works for
  any account type and any gated item the owner already has as a file.
- Design: prominent "Have the original file? Use it directly" path from the
  Private Video Help / gated-URL message; permission attestation wording
  ("only upload files you own or have permission to use"); prefer on-device
  processing where tools already do it; if any server processing exists, state
  retention plainly (ideally none) and enforce size/format limits.
- **Effort/risk: LOW** (mostly UX copy + routing into existing tools). Risk is
  misuse for third-party content — mitigated by attestation + DMCA/terms pages,
  never by collecting credentials. **First priority.**

### Summary

| Route | Who it helps | Cost | Effort | Main risk |
|---|---|---|---|---|
| (c) Original-file import | Anyone with the file + permission | $0 | Low | Misuse attestation only |
| (b) Export ZIP local import | Account owner (incl. personal) | $0 | Medium | Big/sensitive ZIP handling, delay |
| (a) Instagram API | Consenting Business/Creator only | $0 API, verification effort | High | App Review/Business Verification, policy change, 60-day tokens |

None of (a)/(b)/(c) changes the restricted-URL result or the 9/10 matrix.
Each needs its own manager + owner approval before any build/deploy.

## 2) Rollback readiness prep (no fetch/deploy performed)

### Current live vs backups — exact live code is NOT proven backed up

Last recorded live deploys (25 Dec 2026 evening, `DESIGN-REFERENCE-LOGO-2026-12-25.md`):
Design A `28b00313a3e64df88b329cfc8d05e12c`, reference
`7d230d617ca547868d611daa89918ddb`, logo `ec164b8fa2644910b38a05d1a800e05b`,
logo tweak `d8274e35e61247f48f17f89d385e04b0` (SW `cleansave-v26-logo2`).
Premium v2 candidate above is review-only and **not** live.

Relevant files in `~/workspace/projects/video-downloader/backup/`:

| File | Date (UTC) | Size | sha256 (short) | What it is |
|---|---|---|---|---|
| `design-a-20261225/live-worker-backup-2026-12-25-2054.js` | 2026-12-25 16:55 | 217,432 | `1edb90d4…` | Live **before** Design A (pre-design rollback point) |
| `design-a-20261225/worker-design-a-2026-12-25.js` | 2026-12-25 16:55 | 220,062 | `abf846ee…` | Design A build |
| `design-a-20261225/worker-reference-2026-12-25.js` | 2026-12-25 17:05 | 221,728 | `29e91ef3…` | Reference-style build |
| `design-a-20261225/worker-logo-2026-12-25.js` | 2026-12-25 17:07 | 244,813 | `57c30530…` | Logo build (deployment `ec164b8f…`) |
| `tt-matrix-20261225/worker-patched-2026-12-25.js` | 2026-12-25 16:47 | 217,431 | `5dca275e…` | Matrix/layout deploy `32612584…` |
| `tt-matrix-20261225/worker-before-2026-12-25.js` | 2026-12-25 16:34 | 209,160 | `66383899…` | Live before matrix deploy |

Gap: **no saved worker file for the final logo tweak `d8274e35…`** was found in
`backup/` (only `deploy-tweak-result.json` + home HTML/PNGs). Therefore the
exact current live code must be **fetched and backed up before any future
deploy or rollback** — do not assume `worker-logo-2026-12-25.js` equals live.
Older backups (17–22 Dec ZIPs/workers) exist but are superseded rollback points
only for archaeology, not for restoring current live behaviour.

### Fetch steps (documented only — not executed; needs owner approval if a card appears)

1. Cloudflare connector, account **Sharp Drive** (never the AHF account),
   worker **`cleansave-downloader`**.
2. Read current deployment/version ID + settings (bindings **names only**).
3. GET the live script content; save as
   `backup/live-before-<yyyymmdd-hhmm>/live-worker-<deployment-id>.js`;
   record size + sha256; diff against `worker-logo-2026-12-25.js` and against
   the candidate; confirm the diff is only the expected tweak/candidate changes.
4. If the connector demands an approval card, stop and batch it for the owner
   (purpose: read-only live backup of `cleansave-downloader` on Sharp Drive).

### Rollback / deploy steps (only after manager + owner approval of exact hash)

1. Re-verify candidate sha256 equals the approved hash
   (`3834ed9c…e6a` for this candidate); any byte change = new review.
2. Content-only PUT to `cleansave-downloader` (Sharp Drive) with
   `keep_assets=true` and `keep_bindings=["secret_text","assets"]` — the exact
   pattern used for the 25 Dec deploys; no DNS, no binding edits, no secret
   reads/writes, ads stay OFF.
3. Record immediately: date/time (Dubai), approved candidate hash + size,
   previous live deployment ID + backup path/hash, new deployment ID returned
   by Cloudflare, SW version in the deployed code, who approved (manager +
   owner, with reference), and verification results below. Store this record
   beside the backup (e.g. `backup/live-before-<...>/DEPLOY-RECORD.md`) and in
   the project report — never overwrite an earlier backup/record.
4. Rollback = same content-only PUT (`keep_assets` + `keep_bindings`
   secret_text/assets) with the backed-up previous live file; record the
   rollback deployment ID the same way. Approval-card timeout = not deployed;
   read back live before claiming anything.

### Post-deploy / post-rollback verification checklist

- [ ] Home `https://cleansaveapp.com/` → 200, correct title/branding, no public
      Admin/Login/Logout markup; YouTube Downloader first in tools.
- [ ] `/lab` unauthenticated → **403**; `/api/lab/info` unauthenticated → 403;
      no `/lab`, `/owner-`, `/api/` routes in sitemap or public nav.
- [ ] `/sitemap.xml` → 200, public URLs only; `/robots.txt` disallows lab/api.
- [ ] Bindings read-back (names only): `ASSETS` + 4 LAB secrets —
      `LAB_OWNER_EMAIL`, `LAB_OWNER_PASSWORD_HASH`, `LAB_SESSION_SECRET`,
      `LAB_OWNER_TOKEN` (legacy fallback). No values read or recorded.
      (Candidate code also references optional `LAB_ACCESS_*` /
      `LAB_OWNER_LOGIN_PATH` / `LAB_OWNER_USERNAME`; prior reports say these
      are not set — confirm names-only at fetch time, do not add them.)
- [ ] SW version matches deployed code; installed PWA picks up the update.
- [ ] Resolve sanity (public links only): one TikTok + one Facebook public
      link return title/thumbnail; gated IG link still fails with the honest
      restricted message (not counted as success).
- [ ] Ads/AdSense still OFF/hidden; no new external scripts.
- [ ] Phone widths 320/375/390/430: no horizontal overflow, download chips
      visible under the download control.

## Bottom line

Alternatives: (c) now-ish/low effort, (b) medium, (a) high/policy-gated — all
review-only, none fixes restricted URLs. Rollback: usable older backups exist,
but exact current live (logo tweak `d8274e35…`) is not on disk; a read-only
Cloudflare fetch on Sharp Drive / `cleansave-downloader` is the mandatory first
step before any approved deploy, using content-only PUT with
`keep_assets`/`keep_bindings` and the recording + verification plan above.

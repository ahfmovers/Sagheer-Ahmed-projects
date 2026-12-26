# CleanSave P2.1 Part D — Frozen 9/10 Case Verification

Date: 26 Dec 2026, Asia/Dubai. REVIEW ONLY — no deploy, no merge, no bypass,
no login, no cookies, no credentials used.

## Exact test ID

- Frozen case: Instagram reel `DhXWht8xV19`
  (`https://www.instagram.com/reel/DhXWht8xV19/`)
- Known prior classification: age/audience-restricted, `gating_type 3`
  (prior evidence: `../ten-ten/README.md` — RelayPrefetchedStreamCache
  `"if_not_gated_logged_out":null`, `gating_ruling {gating_type:3,
  title:"Age-restricted content", description:"This content is
  age-restricted based on your age or account settings."}`;
  `get_ruling_for_content` returned `gating_type_thrift:3`,
  "This content isn't available to everyone" / "It can't be seen by
  certain audiences.")
- Frozen suite baseline (unchanged by this check): **9/10 original,
  9/9 eligible-accessible. NOT 10/10.**

## 1. Live resolve — frozen restricted case

Request: `POST https://cleansaveapp.com/api/resolve`
`{"url":"https://www.instagram.com/reel/DhXWht8xV19/"}`
at 2026-12-26T18:51:11+04:00.

- Expected: HTTP 422, age-restricted message + Private Video Help,
  no variants.
- Actual: **HTTP 422, 3,409 ms, no variants**, verbatim body:

> {"error":"Instagram shows this post but does not give our server a public video file for it (some public reels are withheld from servers). It may also be private, deleted, or login-walled. Use Private Video Help below, save your own video in the Instagram app and upload the file to our free tools, or copy the link again from the original post."}

- Verdict on expectation: status (422), refusal, no variants, and
  Private Video Help all match. The **age-specific wording did not
  appear in this fresh live sample** — live returned the generic
  withheld-from-server IG message instead. This matches the already
  documented P2 inconsistency (`../p2-2026-12-26/latency/README.md`:
  gated IG returned the age/audience message once and the generic IG
  message once, depending on which attempt responses contain the
  gating markers; the chain does not stop early when it sees them).
  Two immediate repeat probes without the verification user-agent were
  stopped by Cloudflare (`403 error code: 1010`) and are not counted;
  no further repeats were made.

## 2. Unauthenticated public surface check (lawful only)

One unauthenticated GET of the public reel page (no login/cookies),
2026-12-26 ~18:51 +04:00:

- HTTP 200, final URL unchanged, 487,378 bytes.
- No `og:*` tags served to this fetch, and none of `og:video`,
  `video_versions`, `gating_type`, `gating_ruling`,
  `if_not_gated_logged_out`, or "Age-restricted" present in the served
  HTML — i.e. Instagram served no public video file/source for this
  reel to the unauthenticated request.
- Contrast with the public control below, which did serve og tags,
  an `if_not_gated_logged_out` object, `video_versions`, and
  `"gating_ruling":null`.
- A separate public text-fetch attempt also reported no public post
  data available for this reel (private/deleted/restricted class);
  it was not retried.

Fresh surface evidence is therefore consistent with the prior proven
`gating_type 3` age/audience restriction: metadata may be visible in
some surfaces, but no lawful public video source is served
unauthenticated.

## 3. Separate authorized public IG test (restriction-handling control)

Request: `POST https://cleansaveapp.com/api/resolve`
`{"url":"https://www.instagram.com/reel/DhEj4E2vDun/"}`
at 2026-12-26T18:51:14+04:00 (known passing public/owner reel from
prior evidence).

- Actual: **HTTP 200, 1,429 ms**, `platform:"instagram"`,
  `publicMaxQuality:1080`, one variant:
  `720p · 720×1280`, MP4, 2,910,823 bytes, `needsMux:false`,
  `dimsVerified:true`, index 0. Title begins
  "Sagheer Ahmed on Instagram: \"STOP! Video download karna hai bina
  ads ke? … CleanSave try karo …\"".
- Unauthenticated public page for the same reel: HTTP 200,
  738,329 bytes, og:title/og:description/og:image/og:type/og:url/
  og:site_name present, `if_not_gated_logged_out` object present,
  `video_versions` present, `"gating_ruling":null`.
- This is a **separate** restriction-handling/public-path pass. It does
  not change the frozen baseline and does **not** make the suite
  10/10.

## Classification

**Restricted content correctly refused — not a legitimate authorized
download failure (not a resolver bug for eligibility).**

- The frozen reel is age/audience-gated (`gating_type 3`); Instagram
  serves no public video file unauthenticated, so a lawful public
  resolver cannot return variants without a logged-in age-passing
  account — which would be the prohibited login/cookie bypass.
- Live correctly returns 422 with no variants and Private Video Help.
- Residual issue is message specificity only: the fresh live sample
  used the generic withheld message rather than the specific
  age/audience-restricted wording (known inconsistency, see §1).
  That is a UX/copy-consistency defect to fix in review, not evidence
  that an eligible public video failed.

## Blocker / what would change the result

Only one of:

1. The creator removes the age/audience restriction (or shares the
   original file), making a public video source available; or
2. The owner uploads their own/permitted saved file to CleanSave's
   free tools (the Private Video Help path).

No code change can lawfully turn this case into a download while the
restriction stands. Frozen baseline remains **9/10 (9/9 eligible)**;
do not claim 10/10.

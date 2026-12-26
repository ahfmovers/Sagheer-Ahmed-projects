# CleanSave P2-C — Invalid-resolve latency (REVIEW ONLY)

Date: 2026-12-26 (Asia/Dubai). No deploy. Candidate not edited.
Base: `worker-premium-v2-candidate.js`
(sha256 `a0272077bfceffc41a83da3e6376dd7bbcdc259e2f27a93ed23ae98f77cdd0ac`, 1593 lines).
Companion: `fast-fail-patch-proposal.md` in this folder (proposal only, not applied).

## Method / scope

- Read-only `POST https://cleansaveapp.com/api/resolve` probes only, 16 requests
  total, invalid / unsupported / malformed / nonexistent / gated URLs only.
  No eligible/public video was resolved or downloaded.
- Timings are single samples from this VM (Cloudflare ray PoP EWR), wall clock
  including TLS + network RTT. They are indicative, not p50/p95. The live build
  cannot be proven identical to the candidate; the gated-IG error text matches
  the candidate's `IG_PRIVATE` gated branch, so live and candidate are at least
  close. Code analysis below is of the candidate.

## Measured latency (live)

| Case | Input class | Time | Result |
|---|---|---:|---|
| Malformed, no URL | `not a url !!!` | 0.44s, repeat 0.77s | 422 "That link does not look valid…" |
| Malformed | `https://` | 0.44s | 422 same |
| Unsupported domain | `https://example.com/video/12345` | 0.43s, repeat 2.67s | 422 "Only public TikTok, Facebook, Instagram or YouTube links are supported." |
| http:// on supported host | `http://www.instagram.com/reel/DhXWht8xV19/` | 0.53s | 422 same unsupported message |
| Invalid YouTube id | `youtube.com/watch?v=!!!` | 0.75s | 422 generic "could not be loaded right now…" (message quality issue, see below) |
| **Gated IG** | `instagram.com/reel/DhXWht8xV19/` | **disconnect at 3.25s; then 4.06s; then 1.59s** | 422 gated message once, generic IG message once (see inconsistency) |
| IG nonexistent code | `instagram.com/reel/ZZZZZZZZZZZ/` | 2.04s | 422 generic IG |
| FB nonexistent id | `facebook.com/reel/123456789012345/` | 3.58s | 422 FB private/restricted |
| TikTok nonexistent id | `tiktok.com/@user/video/1234567890123456789` | 1.89s | 422 TT private/deleted |
| YT nonexistent, valid-format id | `youtube.com/watch?v=ZZZZZZZZZZZ` | 4.11s | 422 "…(This video is unavailable)…usually temporary" |
| IG non-video path | `instagram.com/explore/` | 1.39s | **200 with variants** (unrelated content — wrong-video risk, flagged below) |
| FB non-video path | `facebook.com/somepage/` | 3.57s | 422 generic |

Takeaways:

1. Pre-network rejects (malformed / unsupported / http / bad YT id) are already
   fast: ~0.43–0.77s end-to-end, i.e. essentially network floor from here
   (one 2.67s outlier = network/cold-isolate variance, not code path — that
   branch does zero upstream fetches).
2. The expensive class is *valid host + plausible shape, but gated / private /
   nonexistent*: 1.6–4.1s observed, because the resolver walks a long
   sequential attempt chain before giving up (below). Worst case in code is
   far worse than observed (no overall deadline).
3. Gated IG `DhXWht8xV19` is inconsistent: one connection dropped with no
   response at 3.25s, one run returned the correct age/audience-gated message
   (4.06s), one returned the generic IG message (1.59s). The gated flag
   depends on which attempt responses happen to contain the gating markers,
   and the chain never stops early when it sees them (candidate line 683 sets
   `igGated` but keeps trying all attempts).
4. `instagram.com/explore/` returned 200 with media variants. That is not a
   latency issue but a correctness/wrong-video issue directly caused by the
   missing pre-network path validation: any supported-host URL is fetched and
   whatever media is on the page can be returned. (Response media URL not
   reproduced here.)

## Code analysis (candidate)

### What already fast-fails (keep)

- `resolve()` lines 586–598: extracts first `https://…` from pasted text,
  `new URL()` parse, then rejects non-https, non-443 port, and hosts outside
  `PAGE_HOSTS` (lines 5–15) **before any network**. Unsupported/malformed
  therefore cost ~0 server time. Confirmed by probes.
- `resolveYouTube()` line 521: video-id grammar checked before network.
- `/api/resolve` handler lines 1266–1277: rate limit (60/min/IP), same-origin,
  content-type, 8 KB body cap, 2000-char URL cap — all before resolving.

### Where invalid/gated latency is spent

1. **No per-platform path/id validation before network** (except YouTube).
   IG without a reel/p/tv code, FB without a video id, TikTok without a video
   id all go to the network anyway:
   - IG with code: **11 sequential attempts** (lines 619–629: reel, embed/
     captioned, p, embed, original ×2 UAs, p/embed/captioned, `?__a=1`, reel
     crawler UA, p/embed, tv).
   - FB with id: 13 entries / 12 unique tried-keys (original + 6 `fbSurfaces`
     + crawler + `#cs2`/`#cs3` + 2 surface `#cs` copies, lines 637–649).
     FB without id: 8 unique, plus up to 6 canonical surfaces queued mid-loop
     (lines 693–694) → up to ~14.
   - TikTok: 4–6 attempts, +2 queued when an id is discovered (lines 610–613,
     700–701).
   - Loop cap is 28 attempts (line 656), all **sequential** `await`s.
2. **Per-attempt timeout is per redirect hop, and body read is untimed.**
   `safeFetch` (lines 410–443): up to 6 hops (`hop <= 5`), 8s `AbortController`
   per hop — but the timer is cleared as soon as response headers arrive
   (line 425), and `await r.text()` (line 681) then reads the whole body with
   no deadline and no size cap (the 4 MB `slice` happens *after* full
   download). Theoretical worst case for one IG resolve:
   11 attempts × 6 hops × 8s ≈ **528s** plus body reads; loop-cap worst case
   28 × 6 × 8 ≈ **1344s**. Real platforms answer faster (observed ≤4.1s), but
   a slow/hanging upstream hop has no overall bound — the user just waits.
   Also note line 425: `signal: opts?.signal || ctrl.signal` — if a caller
   passes its own signal (the variant probes do), `safeFetch`'s 8s cap is
   silently discarded instead of combined.
3. **No early termination on terminal evidence.**
   - IG: `igGated` (line 683) and login-wall detection (line 682) only set
     flags/`lastErr`; the remaining attempts still run. A 404 sets `lastErr`
     (line 716) and also continues. This is both the gated-latency cost and
     the source of the gated-vs-generic message inconsistency.
   - YouTube: `resolveYouTube` runs 3 rounds × 3 clients (lines 528–529),
     up to 2 attempts per client on `LOGIN_REQUIRED` (line 530) → up to 18
     `ytPlayer` calls, plus 0.7s + 1.4s sleeps (line 576). Rounds only stop
     early if the reason matches `/private|age|members/` — "This video is
     unavailable" (nonexistent/removed) does **not** match, so a dead video
     burns all 9 client calls. That matches the 4.11s probe. `ytPlayer` /
     `ytVisitorData` (lines 495–516) have **no timeout at all**.
4. **Hash "cache-bust" attempts are identical server requests.** FB `#cs2` /
   `#cs3` entries (lines 648–649): the URL fragment is never sent over HTTP,
   so these repeat the same request with a different UA only. They add
   latency on every failing FB resolve for near-zero new information.
5. **Failures are never cached; concurrent duplicates are not coalesced.**
   `resolveCache` (lines 895–907) caches successes only (8 min / YT 30 min).
   Every retry of a gated/private link re-walks the full chain, and
   `/api/download` / stream fallbacks can re-trigger it. No in-flight promise
   map, so double-taps run parallel full chains.
6. **Post-success probes add bounded but serial latency** (eligible path, for
   context): `probeVariantDimensions` up to 2 ranges × 4s per variant
   (parallel across variants, lines 367–385), then `probeVariantSizes` 3.5s
   (lines 314–341), phases sequential → up to ~11.5s worst case added after a
   successful resolve. Metadata-only; failure is already tolerated.
7. Minor: invalid YT id message falls through `friendlyError` (lines
   943–950) to the generic "wait and retry" text, inviting pointless retries
   of a link that can never work. The id-grammar error should map to the
   "link does not look valid" message.

## Proposal summary (detail in `fast-fail-patch-proposal.md`)

Bounded, eligibility-preserving changes, in priority order:

1. **Pre-network canonical-shape validation** per platform (known video/share
   forms pass unchanged; known non-video paths fast-fail; unknown
   supported-host paths get at most 1 attempt instead of the full chain).
   Fixes the `/explore/` 200 as a side effect.
2. **Overall resolve deadline** (suggest 12s) + per-attempt budget
   `min(4s, remaining)`, signal combined properly in `safeFetch`
   (`AbortSignal.any`), body read streamed with 4 MB cap under the same
   deadline. Eligible downloads unaffected: success paths observed/expected
   well inside the budget; on deadline the existing friendly error returns.
3. **Early stop on concordant terminal evidence**: 2 gated/login/404 signals
   from distinct IG surfaces → stop and return the gated/private message;
   YT terminal reasons (`unavailable`, removed, private, age, members) break
   all rounds after the first client confirms.
4. **Trim attempt lists** (IG 11→8 best-first, drop FB `#cs` hash repeats,
   cap FB 8 / TT 6) — only removes attempts that duplicate an earlier
   surface+UA combination or are known-weak.
5. **YouTube call budget**: ≤6 player calls, 4s timeout each on
   `ytPlayer`/`ytVisitorData`, retry rounds only for bot-check/transient.
6. **Short negative cache** (60–120s) for gated/private/not-found keyed by
   canonical id + in-flight coalescing; never cache transient network errors.
7. **Probe budget** ~5s total for dimensions+sizes; return variants without
   verified dims rather than blocking longer.
8. Observability: log platform, outcome class, attempt count, duration bucket
   (no URLs) so the next latency review has real percentiles.

Expected effect (estimate, to verify after any approved deploy): malformed/
unsupported unchanged (~network floor); gated IG and nonexistent FB/YT/TT
from 1.6–4.1s observed (unbounded worst case) to ≲1.5–2.5s typical with a
hard ~12s ceiling; no change to which eligible public videos resolve.

## Not done / caveats

- REVIEW ONLY: candidate untouched, nothing deployed, no patch applied.
- Single-sample timings; no eligible-video baseline was measured (out of
  scope: invalid/private probes only), so deadline values above should be
  sanity-checked against known-good resolve times before adoption.
- The one dropped connection on gated IG was not root-caused (could be
  upstream reset, isolate eviction, or client network); worth watching in
  logs if it recurs.

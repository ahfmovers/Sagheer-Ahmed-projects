# CleanSave P2.1 part C — latency distributions + share-link regression (REVIEW ONLY, NO DEPLOY)

Date: 2026-12-26 ~18:49–18:52 Asia/Dubai (run finished 14:52 UTC).
Candidate: `../p2-2026-12-26/worker-p2-candidate.js`
sha256 `3ddb594feafc18bc55cdb1e57963435ae060611f3f0d81401d6bfc3f508fb2be` (re-verified, untouched).
Live: `POST https://cleansaveapp.com/api/resolve`.
Harness: `latency-regression.mjs`; raw data: `latency-regression-raw.json`;
console log: `latency-regression-run.txt`. No deploy, no secrets, no tokens/media URLs saved.

## Method (and why it is not a clean A/B)

- Same 4 eligible public links both sides, **5 interleaved sequential rounds**,
  alternating which side goes first each round, 300 ms gap between calls:
  FB reel `2288203735376232`, TikTok `vt.tiktok.com/ZSte5UvB5`,
  IG reel `DhEj4E2vDun`, YT `dQw4w9WgXcQ`.
  **No known public FB share (`/share/…` or `fb.watch`) link exists in the P2 docs**,
  so the FB reel stands in for FB; the TikTok `vt.` link is a real share link.
- Candidate ran locally (mock `env.ASSETS` = `../../public/`, as in
  `test-downloads.mjs`) with a **fresh module instance every round**, i.e. cold
  resolve cache each time — this measures the upstream resolve path the P2
  12 s deadline governs. Live ran **as-served**: its per-isolate success cache
  (8 min, YT 30 min in code) cannot be flushed, and requests landed on 9
  different Cloudflare PoPs (ATL/DEN/DFW/EWR/IAD/LAX/MIA/ORD/SJC per `cf-ray`),
  so live cache state per sample is unknown and probably mixed.
- ms = wall clock including body read. Live includes TLS/network RTT from this
  VM to Cloudflare; candidate is in-process (no such RTT) but its upstream
  fetches egress from this VM, while live's egress from Cloudflare — upstream
  latency and per-IP platform behaviour differ by egress. Dimension/size
  probes run after resolve on both sides, including on cache hits.
- p90 = nearest-rank (with n=5, p90 = max; treat as "slowest of 5", not a
  true percentile). Overall pools all 4 platforms (mixes unlike paths).

## Results — all 40 eligible resolves returned 200 on both sides

Candidate (cold cache every round, local VM egress), ms:

| Platform | n | 200s | min | median | p90 (=max) | mean | samples |
|---|---:|---:|---:|---:|---:|---:|---|
| Facebook | 5 | 5 | 2,884 | 3,943 | 5,050 | 3,812 | 4020, 5050, 3163, 2884, 3943 |
| TikTok (vt share) | 5 | 5 | 3,669 | 4,715 | 7,356 | 5,024 | 5342, 4715, 7356, 3669, 4036 |
| Instagram | 5 | 5 | 3,395 | 3,660 | 4,293 | 3,760 | 3906, 3395, 4293, 3546, 3660 |
| YouTube | 5 | 5 | 844 | 920 | 1,134 | 960 | 1134, 890, 920, 1014, 844 |
| **Overall** | 20 | 20 | 844 | **3,665** | **5,050** | 3,389 | max 7,356 |

Live (as-served, unknown cache state, Cloudflare egress), ms:

| Platform | n | 200s | min | median | p90 (=max) | mean | samples |
|---|---:|---:|---:|---:|---:|---:|---|
| Facebook | 5 | 5 | 81 | 920 | 1,601 | 888 | 1601, 81, 1072, 766, 920 |
| TikTok (vt share) | 5 | 5 | 1,075 | 1,343 | 2,593 | 1,717 | 1134, 2593, 2442, 1343, 1075 |
| Instagram | 5 | 5 | 407 | 1,268 | 2,660 | 1,510 | 1268, 2660, 2004, 407, 1210 |
| YouTube | 5 | 5 | 365 | 444 | 2,604 | 894 | 399, 659, 365, 2604, 444 |
| **Overall** | 20 | 20 | 81 | **1,105** | **2,593** | 1,252 | max 2,660 |

Variant sets were **identical candidate vs live in every round**: FB 1×
`360p · 360×640`, TT 1× `576p · 576×1024`, IG 1× `720p · 720×1280`, YT 6
mux variants 144–1080p, same sizes. No eligibility regression on these links.

### Reading the gap honestly

Candidate-cold median (3,665 ms) is ~3.3× live-as-served median (1,105 ms),
but this run **cannot attribute that to P2 code**:

1. Cache asymmetry biases against the candidate (cold every round vs live
   partly cache-warm). Live round 1 alone (least likely warm) still beat
   candidate round 1 on all 4 (FB 1,601 vs 4,020; TT 1,134 vs 5,342;
   IG 1,268 vs 3,906; YT 399 vs 1,134), so cache is not the whole story.
2. Egress asymmetry: candidate upstream fetches leave from this VM, live's
   from Cloudflare. The candidate cache-hit probe (below) shows even
   probe-only traffic from the VM costs 1.6–2.0 s for FB/TT/IG, while live
   served one FB resolve in 81 ms end-to-end including RTT — probe/upstream
   fetches are simply much faster from Cloudflare egress. Attempt chains may
   also succeed on earlier surfaces from Cloudflare IPs than from the VM IP.
3. n=5/platform, one link per platform, one time window: upstream variance
   is large (candidate TT 3,669–7,356 ms; live YT 365–2,604 ms).

What the numbers do support: **eligible candidate resolves stayed well inside
the P2 12 s deadline** — worst sample 7,356 ms (TikTok), overall p90 5,050 ms,
even cold-cache from the slower VM egress. Nothing here suggests raising the
deadline; equally, nothing here proves the candidate is faster or slower than
live in production. A true A/B needs the candidate on a preview deploy
(same egress/cache conditions) — not done, REVIEW ONLY.

### Candidate cache-hit probe (repeat in round-5 instance)

FB 1,672 ms, TT 1,984 ms, IG 1,616 ms, YT 5 ms — all 200, same variants.
FB/TT/IG cache hits are not instant because dimension/size probes still run
after a cache hit and fetch media ranges from VM egress; YT probes are
effectively free. (Probe-budget item from the P2 latency proposal remains
unimplemented, as recorded in the P2 README.)

## Gated IG regression — 422, no bypass, but message not age-specific this run

`instagram.com/reel/DhXWht8xV19/`:

| Side | Status | ms | Message |
|---|---:|---:|---|
| Candidate (fresh) | **422** | 5,606 | generic IG (below) |
| Candidate repeat (neg-cache) | **422** | 1 | same generic IG |
| Candidate extra fresh sample | **422** | 6,957 | same generic IG |
| Live | **422** | 2,399 | same generic IG |

Message both sides: "Instagram shows this post but does not give our server a
public video file for it (some public reels are withheld from servers). It may
also be private, deleted, or login-walled. Use Private Video Help below, …"
Zero variants returned; no bypass attempted or achieved. **But the
age/audience-restricted specific message did not appear in any of the 3
candidate samples or the live sample this run** — the `igGated` marker
(`gating_ruling`/`Age-restricted` in page HTML) evidently was not present in
the surfaces IG served to either egress today. This is the same flip-flop the
P2 latency audit saw live (gated message once, generic once, one disconnect);
the P2 integration run did get the gated message in 2,017 ms. So: pass on
422/no-bypass/neg-cache (1 ms repeat), **fail/partial on deterministic
age-restricted wording** — early-stop only fires when IG actually serves the
gating markers. Candidate gated latency (5.6–7.0 s) is inside the 12 s
deadline but slower than the P2 run's 2.0 s; upstream variance, same caveats.

## Spot downloads (candidate, tokens from round-5 resolve, ffprobe)

| Platform | Pick | Status | ms | Bytes | ffprobe |
|---|---|---:|---:|---:|---|
| Facebook | 360p · 360×640 | 200 | 1,838 | 1,242,513 | h264 360×640 + aac, 61.54 s, mp4 — playable |
| Instagram | 720p · 720×1280 | 200 | 3,250 | 2,910,823 | h264 720×1280 + aac, 61.65 s, mp4 — playable |

Files at `/tmp/cs-p21-facebook.mp4`, `/tmp/cs-p21-instagram.mp4` (ephemeral).

## Verdict

- Share/valid-link regression: **pass** — FB reel (no known FB share link),
  TikTok `vt.` share, IG public reel, YT public: 20/20 candidate 200s with
  variant sets identical to live; 2/2 spot downloads playable.
- Latency: candidate cold-cache overall median 3,665 ms / p90 5,050 ms /
  max 7,356 ms vs live as-served median 1,105 ms / p90 2,593 ms / max
  2,660 ms — **confounded by cache + egress asymmetry, not evidence of a P2
  regression**; 12 s deadline held with headroom on every eligible sample.
- Gated IG: 422 + no variants + neg-cache repeat 1 ms on candidate, matching
  live's 422; **age-specific message not produced this run on either side**
  (known marker-dependent flip-flop) — flag for manager/owner, not a deploy
  blocker introduced by P2 since live behaves identically today.
- REVIEW ONLY: nothing deployed, candidate file untouched, no secrets used.

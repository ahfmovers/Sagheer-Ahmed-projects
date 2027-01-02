# QTex improvement — preregistered holdout protocol (frozen 2027-01-02)

Owner instruction 2 Jan 2027: "It should be improved" (after V3 52.2%,
2022W/1853L, below 55.6% breakeven). Paper/demo **NOT APPROVED**.
No 70–80% claim. V3–V6 frozen, untouched, reported as before.

## Why it was not improving (verified causes)

1. Weekend/holiday closure: 1–2 Jan all 188 WAIT, zero new settlements —
   the rate literally cannot move.
2. Scheduled scan never refreshed: only an owner read could refresh the
   cache, so scheduled ticks served stale snapshots (32-min-old scan
   verified 30 Dec; 0/188 fresh 1 Jan). Data integrity defect, fixed in
   this package (scheduled-service identity), not yet live.
3. The strategy itself: 52.2% on 3,875 decided, Wilson CI 50.6–53.8,
   entirely below 55.6% breakeven. More of the same test only confirms
   no edge. Segment cuts (Major, Europe, fresh-feed) looked better in
   past data but every CI lower bound stayed below breakeven and they
   were found by searching — exploratory only, not evidence.

## ONE hypothesis, frozen before counting

`qtex-fresh-major-minor-holdout-2027-01-02`: the frozen V3 direction,
unchanged, restricted to fresh-feed Major/Minor pairs in the Europe
session, beats breakeven prospectively.

- Horizon 5m. Direction = frozen V3 rule. No new indicators/thresholds.
- Eligibility: tradable market-open, non-holiday, feed age ≤15s at
  record, category Major or Minor, Mon–Fri 12:00–19:59 Asia/Dubai.
- Independence: overlapping-horizon signals sharing a currency
  (connected chains) = one cluster; one deterministic outcome per
  cluster (earliest, then pair A–Z). Raw rows reported beside clusters.
- Settlement: existing in-window rule; direct-quote exits primary,
  bar-close proxy separate stratum; unresolved bounded, never dropped.
- Actual payout recorded per signal; 80% expectancy is sensitivity only.
- **Success rule (only claim allowed): Wilson 95% lower bound > 55.6%
  on ≥100 independent decided clusters.** Below 100: inconclusive,
  whatever the rate. If the rule fails: hypothesis rejected, no tuning
  on this sample, next idea needs a new preregistration.
- Counting starts only when the tracker is live after owner approval;
  no backfill from past data (that would be tuning on the report sample).

## What is implemented in this review package

- `qtex-improvement.ts`: refresh-identity fix, quota cadence planner
  (200 cap − 172 other = 28 budget → 45m interval, 26 runs/day over a
  19h market window; 1-minute agent polling honestly does not fit),
  QTex branding constants, holdout eligibility/cluster/Wilson/verdict.
- `qtex-improvement.test.ts`: 23 pass / 0 fail after 8305664666 corrections (bun test, 2027-01-02).
- `dashboard-wiring.patch`: exact wiring for the live dashboard source
  (actions.ts refresh gate + scheduled identity, App.tsx/index.html
  QTex branding). Review-only; NOT applied live, NOT merged.

## Single approval needed to go live

Owner says "fix karo / go live" once → then, in order: apply patch via
artifact builder, set scheduled scan to the dedicated refresh identity
at 45m market-window cadence, verify a scheduled tick actually advances
`fetchedAt` with fresh/stale counts, start holdout counting from zero.
Until then: nothing merged, deployed, or live-wired; no spend, no real
trades, paper/demo NOT APPROVED.

## Corrections from manager review 8305664666 (2 Jan 2027, review-only)

1. **Cluster union**: `clusterize()` is now union-find over every
   overlapping shared-currency pair. A bridging row merges two existing
   clusters; connected chains are one cluster. Regression test included
   (EURUSD + GBPJPY bridged by EURGBP = 1 cluster, previously split).
2. **Verdict counts clusters, not rows**: `holdoutVerdict(rows)` takes
   settled rows, clusterizes them, and exactly one deterministic
   representative per cluster (earliest, then pair A–Z) feeds the Wilson
   calculation. The ≥100 gate is on independent **decided clusters**.
   DRAW representatives are reported and excluded from decided;
   UNRESOLVED representatives are reported, excluded from decided, and
   bounded worst-case (counted as losses) — the claim must survive
   that bound. Raw rows and total clusters are reported beside decided.
3. **Payout validation per settled outcome**: actual payout (profit %
   of stake) must be finite, >0, ≤100 on every decided representative.
   Missing/invalid payout blocks any claim and makes expectancy
   unavailable (never imputed from 80%). Required threshold is the
   stricter of preregistered 55.6% and the breakeven implied by the
   lowest actual payout among decided representatives, so a low-payout
   sample cannot pass on the 80% assumption. Expectancy is computed
   from actual payouts.

Tests after correction: **23 pass / 0 fail** (bun test, 61 expect calls).
Hypothesis and eligibility unchanged and still preregistered; V3–V6
frozen. Still review-only: dashboard wiring patch NOT applied, no
scheduler identity/cadence change, no merge, no deploy, paper/demo
NOT APPROVED, no spend, no trades.

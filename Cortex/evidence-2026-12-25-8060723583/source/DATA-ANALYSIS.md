# Cortex Segment Analysis — 2026-12-24 (paper/demo only, NOT APPROVED)

Snapshot analyzed 2026-12-24 ~16:40 Dubai (12:40 UTC), from the artifact's own
stored rows (`signal_history` 479 rows, `shadow_signals` 36 rows), matching the
owner-reported counts exactly. Win% denominator is wins+losses (decided,
non-draw); draws, pending and unresolved are always shown separately. CIs are
Wilson 95%. **Multiple-testing caveat:** many segments were examined; some will
look good/bad by chance. No segment below was cherry-picked into a rule.
**Dependence caveat:** signals overlap in 5m windows and share currencies, so
nominal n overstates independent bets and Wilson CIs are optimistic.

GitHub: issue #11 in ahfmovers/Sagheer-Ahmed-projects checked 2026-12-24.
Manager audit comment 8033183520 (16:39 Dubai) addressed in this edit; the
audit-request comment 8033163397 and counts comment 8032382398 are ours.
No approval/improvement claim is made anywhere in this file.

## Headlines

| Cohort | n | W | L | D | Pend | Unres | Settled | Win% decided | Wilson 95% CI | EV/unit @80% payout |
|---|---|---|---|---|---|---|---|---|---|---|
| pre-v3-momentum (error cohort, excluded) | 306 | 74 | 145 | 26 | 0 | 61 | 245 | 33.8% | 27.9–40.3 | −0.35 |
| **v3-meanrev-2026-12-24 (frozen)** | 173 | 64 | 67 | 18 | 6 | 18 | 149 | **48.9%** | **40.5–57.3** | **−0.106** |
| **shadow-strong-v1 (frozen)** | 36 | 12 | 18 | 4 | 0 | 2 | 30* | **40.0%** | **24.6–57.7** | **−0.247** |

*shadow settled W+L+D = 34; decided (non-draw) = 30.
Breakeven decided win rate at an 80% payout = 55.6%. **Neither v3 nor shadow
shows an edge**; v3's CI includes 50% and its point estimate is below
breakeven. v3 span 13:06–16:36 Dubai, shadow span 14:46–16:30 Dubai — one
afternoon, one regime. All v3/shadow signals are 5m horizon (no horizon
segment exists yet).

## v3 segments (frozen cohort only, n=173)

### Category — no difference
| Segment | n | W/L/D | Pend/Unres | Win% | CI |
|---|---|---|---|---|---|
| Exotic | 107 | 42/44/6 | 4/11 | 48.8% | 38.6–59.2 |
| Minor | 63 | 21/22/11 | 2/7 | 48.8% | 34.6–63.2 |
| Major | 3 | 1/1/1 | 0/0 | 50.0% | 9.5–90.5 |

### Direction / score (collinear: only ±3 fires, score +3 = DOWN fade, −3 = UP fade)
| Segment | n | W/L/D | Pend/Unres | Win% | CI |
|---|---|---|---|---|---|
| DOWN (score +3) | 136 | 48/53/17 | 5/13 | 47.5% | 38.1–57.2 |
| UP (score −3) | 37 | 16/14/1 | 1/5 | 53.3% | 36.1–69.8 |

CIs overlap widely; the 79/21 direction imbalance is regime selection, not a
direction edge. Excluding DOWN would be overfitting n=30 vs n=101.

### Feed age at record — the eye-catching bucket is confounded
| Segment | n | W/L/D | Pend/Unres | Win% | CI |
|---|---|---|---|---|---|
| ≤5s | 125 | 41/52/15 | 5/12 | 44.1% | 34.4–54.2 |
| 5–15s | 13 | 3/6/1 | 1/2 | 33.3% | 12.1–64.6 |
| 15–30s | 32 | 19/8/2 | 0/3 | 70.4% | 51.5–84.1 |
| >30s | 3 | 1/1/0 | 0/1 | 50.0% | 9.5–90.5 |

The 15–30s bucket is 32/32 Exotic and 13/32 just CHFZAR+HKDJPY — a pair
effect, not a feed-age effect (Minor/Major feeds are almost always ≤5s;
median feed age Major/Minor 1.2s, Exotic 3.0s). The earlier 290-signal sample
showed stale feeds losing (~21% decided above 15s). **Do not chase stale
feeds.** v4 requires feed ≤10s as a quality gate, not an alpha claim.

### Hour (Dubai) / session — one afternoon, not a time-of-day effect
| Segment | n | W/L/D | Pend/Unres | Win% | CI |
|---|---|---|---|---|---|
| 13:00 | 10 | 1/1/3 | 0/5 | 50.0% | 9.5–90.5 |
| 14:00 (Europe) | 59 | 24/24/7 | 0/4 | 50.0% | 36.4–63.6 |
| 15:00 (Europe) | 60 | 27/22/5 | 0/6 | 55.1% | 41.3–68.1 |
| 16:00 (Europe) | 44 | 12/20/3 | 6/3 | 37.5% | 22.9–54.7 |

### Category × direction
| Segment | n | W/L/D | Win% | CI |
|---|---|---|---|---|
| Exotic DOWN | 73 | 27/30/5 | 47.4% | 35.0–60.1 |
| Exotic UP | 34 | 15/14/1 | 51.7% | 34.4–68.6 |
| Minor DOWN | 60 | 20/22/11 | 47.6% | 33.4–62.3 |
| Minor UP | 3 | 1/0/0 | 100% | 20.7–100 (n=1 decided, meaningless) |
| Major DOWN | 3 | 1/1/1 | 50.0% | 9.5–90.5 |

### Draws — a real quality deficiency
18/149 settled v3 (12.1%) were exact-price draws: 11 Minor-DOWN, 5 Exotic-DOWN,
1 Major-DOWN, 1 Exotic-UP. AUDCAD alone drew 3 times. Median |move| on decided
signals was only ~1.1bp. Flat/low-volatility pairs waste signals; this is the
strongest defensible target for a quality gate (not an alpha claim).

## Shadow-strong segments (n=36)
| Segment | n | W/L/D | Unres | Win% | CI |
|---|---|---|---|---|---|
| All | 36 | 12/18/4 | 2 | 40.0% | 24.6–57.7 |
| Minor | 33 | 11/18/2 | 2 | 37.9% | 22.7–56.0 |
| Major | 3 | 1/0/2 | 0 | 100% | 20.7–100 (n=1) |
| DOWN | 34 | 11/18/3 | 2 | 37.9% | 22.7–56.0 |
| UP | 2 | 1/0/1 | 0 | 100% | 20.7–100 (n=1) |
| 14:00 Dubai | 4 | 2/0/2 | 0 | 100% | 34.2–100 (n=2) |
| 15:00 Dubai | 18 | 4/12/0 | 2 | 25.0% | 10.2–49.5 |
| 16:00 Dubai | 14 | 6/6/2 | 0 | 50.0% | 25.4–74.6 |

Shadow-strong concentrated into one regime (33/36 Minor-DOWN) and performed
worse than v3 in-sample (CIs overlap; not proof stricter is worse, but no
evidence stricter trend-extension selection helps). Gate medians W vs L
(RSI, SMA20 extension, momentum, volatility, EMA separation, feed age) showed
no clean separation at n=30 decided; tuning thresholds to them would overfit.

## Unresolved investigation (18 v3 rows)
All 18: "Settlement window missed; not labeled win/loss." 11 Exotic, 7 Minor;
13 DOWN, 5 UP. Two clusters:
- **Ids 307–311** (first v3 batch, signal 13:06:44 Dubai, eval 13:11:44):
  no scan ran until 13:58:27 (~47 min gap) — marked unresolved then.
- **Ids 350–450** (13 rows): settlement check landed ~119–120s after eval,
  ~30s past the 90s window — scan cadence gaps, several on slower exotic
  feeds (entry feed age up to 35.2s).
Missingness bias: unresolved rows cluster in scan gaps and less-liquid pairs,
so settled win% is conditional on settlement and may over-represent liquid
pairs/well-scanned times. Admin lists every unresolved row with timestamps.
No retroactive relabeling: these stay UNRESOLVED permanently.

## Dependence audit
v3: 173 signals in 61 minute-batches (max 6/min, avg 2.84) across 34
five-minute buckets. 781 signal pairs fall within overlapping 5m windows;
110 of those share a currency. Currency appearances: USD 34, JPY 34, AUD 34,
EUR 33, GBP 33, CHF 32 — the same currency moves drive many "separate"
signals. Effective independent bets ≪ 173; all CIs above are optimistic.
v4 mitigation: 10-minute per-currency cooldown (either direction) on top of
the existing one-per-currency-per-bucket rule.

## Automatic settlement (manager audit point 1)
Verified 2026-12-24: scheduler job `quotex-signal-scan-minute` (owner
`space:cortex-signal-dashboard`, enabled, every 1m, Asia/Dubai) invokes the
published `getDashboard` action (horizon 5) — recording and settlement run
without the dashboard open. Settlement is idempotent/restart-safe: it depends
only on stored row status/timestamps + a fresh in-window price
(`settleDecision`, unit-tested); settled rows are never re-touched; late exits
become UNRESOLVED, never relabeled; no fabricated prices. Limitation
(disclosed in Admin): scan gaps >90s (scheduler delay/feed outage) still
produce UNRESOLVED rows, as the 18 above show.

## Exports & reconciliation (point 2)
`exportSignalHistory`, `exportShadowHistory`, `exportShadowV4History`
(owner-only) return ALL rows (no 100 cap) as CSV/JSON with every stored field,
plus `rowCount`, an independent-query `historyCount`, and a SHA-256 of the
exact content. Admin shows "rows exported = history rows ✓ reconciled" and
the hash. Row-count tests: `tests/export-row-count.test.ts`; statistics
reproducibility: `tests/shadow-v4.test.ts` (Wilson/expectancy values above).

## SHADOW v4 preregistration (written before counting, 2026-12-24)
**Hypothesis (unproven):** quality-gating the same v3 fade event — live,
non-flat market, fresh feed, capped extension, independence cooldown — yields
a higher decided win rate and lower draw rate than v3/shadow-strong.
**Rules (frozen at preregistration; any change = new version):**
all categories; 5m only; feed age ≤10s; score ±3 v3 event; volatility
≥0.8bp/bar; ≥4 of last 5 closes moved and last close moved; SMA20 extension
1.5–25bp; 5-bar momentum ≥1.0bp with ≥3/5 moves aligned; RSI trend-up 52–68 /
trend-down 32–48; EMA separation ≥0.5bp; 10-minute per-currency cooldown.
Direction = v3 fade. Separate table `shadow_v4_signals`
(strategy `shadow-v4-quality-2026-12-24`), own stats/segments/export/badge;
never mixed into v3 or shadow-strong counts, which remain frozen.
**Judgement:** only after ≥100 independent non-draw (decided) v4 signals,
reported with Wilson CI and 80%-payout expectancy vs the 55.6% breakeven.
No retrospective selection; v4 counting starts prospectively from deployment
of this edit. Paper/demo only, NOT APPROVED, no real-money trading.

## SHADOW v5 preregistration (written before counting, 2026-12-24T16:04:00Z)
**Preregistered at 2026-12-24T16:04:00Z (20:04 Dubai)**, recorded in code
(`SHADOW_V5_PREREGISTERED_AT`), on every v5 row (`preregistered_at`), in the
Admin Panel and in v5 exports, before the `shadow_v5_signals` table existed
and before any v5 row could be recorded. The recorder refuses scans earlier
than the preregistration instant. Counting is prospective only from
deployment of this edit; no existing row is relabeled or counted toward v5.

**Why not another segment-tuned rule:** the segment analysis above (and
parent updates since: shadow-strong ~87 settled at ~46% decided, v4 ~38
independent non-draw at ~35% — both still weak, CIs wide) found no
defensible category/direction/score/hour/session edge. Fitting thresholds
to those cohorts would be overfitting one regime. v5 instead tests a
mechanism found by code audit: **volatile adverse selection in candidate
ordering**. The frozen v4 recorder sorts qualifying candidates by
`avgMoveBps` descending, so when pairs share a currency the most volatile
pair wins the cooldown slot (shadow-strong likewise sorts by momentum
descending). Fading the most volatile/extended move is the bet most exposed
to continuation and spike noise.

**Hypothesis (unproven):** calm-first selection of the same v3 fade event —
lower/moderate avgMoveBps band, fresh feed, Major/Minor, anti-draw gate,
currency cooldown — yields a higher decided win rate and lower draw rate
than volatile-first selection. Only selection changes; direction stays the
v3 fade, so the comparison isolates selection.

**Rules (frozen at preregistration; any change = new version):**
strategy `shadow-v5-calm-2026-12-24`; Major/Minor only; 5m only; feed age
≤10s; score ±3 v3 event; avgMoveBps band 0.6–2.5 bp/bar; candidates ordered
by avgMoveBps **ascending** (calmest first), then fresher feed, then pair
name — never descending volatility; anti-draw ≥4/5 closes moved and last
close moved; SMA20 extension 1.5–20bp; 5-bar momentum 0.8–8bp with ≥3/5
moves aligned; RSI trend-up 52–65 / trend-down 35–48; EMA separation
≥0.5bp; 15-minute per-currency cooldown either direction; session (Dubai)
recorded on every row (recorded, not gated — no session edge claimed).
Separate table `shadow_v5_signals` with own Admin stats/segments (incl.
recorded-session and calm-band segments), badges, and CSV/JSON export with
SHA-256 + row-count reconciliation. v3, shadow-strong and v4 remain frozen,
untouched and never mixed with v5.

**Judgement:** only after ≥100 independent non-draw (decided) v5 outcomes,
reported with Wilson 95% CI and payout-adjusted expectancy at an assumed
80% payout (breakeven 55.6% decided), vs the frozen trackers. Settlement is
the same idempotent in-window rule (`settleDecision`); late exits become
UNRESOLVED, never relabeled. Tests: `tests/shadow-v5.test.ts` (16 pass:
gates, calm band rejection, anti-draw, no-volatile-sort regression,
cooldown exposures, preregistration guard, session labels, export shape,
idempotent settlement). Paper/demo only, NOT APPROVED, no real-money
trading, no auto-execution, no edge claimed.

## Manager follow-up 8038841993 + 8038847442 (2026-12-24, paper NOT APPROVED)
Addressed end-to-end in this edit:
- **Export blocker:** separate CSV/JSON per tracker meant several files,
  and shared files did not reach the workspace. New owner-only
  `exportAllTrackers` returns ONE JSON bundle file
  (`cortex-all-trackers-bundle-<date>.json`) with v3 / shadow-strong /
  shadow v4 / shadow v5 as separate labeled sections, each with its own
  row count, plus total rows, SHA-256 and row-count reconciliation in the
  existing iOS-safe panel (Download / Share / Copy / Open / Show text, all
  inside the owner's tap). **One exact owner action:** Admin Panel → tap
  "Export ALL trackers (one file)" → tap "Share file" → send that single
  file in the Trading chat. Per-tracker exports remain available.
- **Stale feed handling:** stale/unavailable feeds already suppressed to
  WAIT server- and client-side; coverage buckets could double-count a pair
  with both an error and an old feed timestamp. Buckets are now mutually
  exclusive (unavailable / stale→WAIT / fresh) and UP/DOWN counts use the
  effective signal, so a feed gone stale since the scan counts as WAIT.
- **Settlement delays:** a due (or ≤15s-away) pending settlement now forces
  a fresh owner scan instead of serving the 20s cache, so settlement is
  never delayed by caching; the minute scheduler still runs scans with the
  dashboard closed. Admin shows per-tracker settlement diagnostics:
  pending, overdue pending, unresolved, median settle delay.
- **Counts/feed coverage display:** header and Admin coverage now
  reconcile visibly (fresh + stale + unavailable = catalog total ✓;
  UP + DOWN + WAIT = total ✓), with pending counts per tracker including v5.
Evidence: `tests/shadow-v5.test.ts` now 19 tests (coverage reconciliation,
settlement-due forcing, bundle sections); full suite 44 pass / 0 fail.
No strategy/threshold change to frozen v3/shadow-strong/v4; v5 unchanged
from its preregistration. Paper/demo only, NOT APPROVED, no edge claimed.

## Full-cohort analysis + SHADOW v6 preregistration (2026-12-24T18:10:00Z)

Owner order: "Come on improve it." Snapshot analyzed 2026-12-24T17:56Z
(21:56 Dubai) from the artifact's own stored rows (read-only backup copy;
no row modified). Win% denominator is wins+losses (decided, non-draw);
draws/pending/unresolved always shown. CIs are Wilson 95%. EV is per unit
stake at an assumed 80% payout (draw = refund); breakeven decided win rate
= 55.6%. **Multiple-testing caveat:** dozens of segments were examined;
some look good/bad by chance and none below was cherry-picked into a rule.
**Dependence caveat:** overlapping 5m windows and shared currencies mean
nominal n overstates independent bets; all CIs are optimistic. All data is
one day (2026-12-24), mostly one afternoon/evening regime. Paper/demo
only, NOT APPROVED, no edge claimed for any cohort.

### Headlines — no cohort shows an edge

| Cohort | n | W | L | D | Pend | Unres | Settled | Decided | Win% | Wilson 95% CI | EV/unit @80% | Draw% settled |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pre-v3-momentum (error cohort, excluded) | 306 | 74 | 145 | 26 | 0 | 61 | 245 | 219 | 33.8% | 27.9–40.3 | −0.350 | 10.6% |
| **v3-meanrev (frozen)** | 499 | 200 | 192 | 50 | 8 | 49 | 442 | 392 | **51.0%** | **46.1–55.9** | **−0.072** | 11.3% |
| **shadow-strong v1 (frozen)** | 116 | 47 | 47 | 16 | 3 | 3 | 110 | 94 | **50.0%** | **40.1–59.9** | **−0.085** | 14.5% |
| **shadow v4 quality (frozen)** | 112 | 44 | 51 | 11 | 2 | 4 | 106 | 95 | **46.3%** | **36.6–56.3** | **−0.149** | 10.4% |
| **shadow v5 calm (frozen, collecting)** | 10 | 3 | 4 | 1 | 2 | 0 | 8 | 7 | 42.9% | 15.8–75.0 | −0.200 | 12.5% |

Shadow-strong's first 100 settled were 43W/43L/14D = 50.0% decided
(Wilson CI 39.7–60.3, EV −0.086) as the owner reported; by this snapshot
it is 110 settled, still exactly 50.0%. v3's CI now excludes neither 50%
nor (barely) the 55.6% breakeven, and its point estimate is below
breakeven with negative expectancy. Stricter selection (shadow-strong,
v4) did not beat v3; v5 has only 7 decided and says nothing yet. Draws
stayed 10–15% of settled in every cohort despite anti-draw gates in
v4/v5 (small samples, flat-pair exact-price exits persist).

### Segments (decided win%, Wilson CI; EV @80%)

**Direction** (score is collinear: only ±3 fires, +3 = DOWN fade, −3 = UP fade):
pre-v3 UP 34.5% (26.3–43.8, n=110) / DOWN 33.0% (24.9–42.3, n=109);
v3 UP 52.0% (44.7–59.2, n=177, EV −0.058) / DOWN 50.2% (43.6–56.9, n=215,
EV −0.084); shadow UP 63.9% (47.6–77.5, n=36, EV +0.113) / DOWN 41.4%
(29.6–54.2, n=58, EV −0.239) — but shadow UP drew 12/48 settled (25%),
so its decided rate flatters it, CIs overlap, and v4/v5 direction splits
point the other way (v4 UP 45.6% n=57 / DOWN 47.4% n=38; v5 UP 20% n=5).
No defensible direction edge; excluding a direction would be overfitting.

**Category:** v3 Exotic 50.4% (44.2–56.7, n=242), Minor 51.9%
(43.5–60.1, n=135), Major 53.3% (30.1–75.2, n=15) — identical within
noise. Shadow (Major/Minor only): Minor 48.9% (38.8–59.0, n=90), Major
75% on n=4 decided with 55.6% draws — meaningless. v4 Exotic 52.8%
(41.4–63.9, n=72, EV −0.046) vs Minor 26.1% (12.5–46.5, n=23,
EV −0.436) is the widest split, but v4's volatile-first ordering +
10m cooldown selected a non-random Minor subset in one evening regime,
and v3's much larger Minor sample shows no such deficit — confounded,
not chased. v5 Minor 33.3% (n=6). No category rule is justified; v6
therefore keeps all categories.

**Feed age at record:** v3 ≤5s 49.5% (43.9–55.1, n=299, EV −0.096),
5–15s 50.0% (n=22), 15–30s 60.6% (48.5–71.5, n=66, EV +0.085), >30s
20.0% (n=5). The 15–30s bucket remains confounded (exotic pairs with
slower Yahoo timestamps; earlier analysis: 32/32 exotic, concentrated in
a few pairs) and contradicts the pre-v3 stale-feed losses; deliberately
preferring stale feeds would be chasing a pair/timestamp artifact. v4
5–15s 58.3% (n=12) vs ≤5s 44.6% (n=83) is the same small-n pattern.
Shadow/v5 feeds were ≤15s/≤10s by gate (shadow ≤5s 51.1%, n=92). v6
keeps the ≤10s freshness quality gate; no stale-feed alpha is claimed.

**Session/hour (Dubai):** v3 Europe (12–17) 49.7% (41.8–57.6, n=151) vs
US overlap (17–24) 51.9% (45.6–58.1, n=241); hourly v3 ranged 44.2%
(16:00, n=52) to 56.2% (17:00, n=48) with all CIs overlapping — one day,
not a time-of-day effect. Shadow Europe 41.2% (n=34) vs US 55.0% (n=60)
and v4's 18:00 dip (22.2%, n=18) vs 20:00 peak (64.3%, n=14) are
regime noise under multiple testing. Session is recorded on v5/v6 rows
for reporting, never gated. pre-v3 was 1m Asia-morning (35.4%, n=209)
plus the 0/10 post-fix 5m momentum holdout — the inversion evidence,
already acted on in v3.

**Horizon:** everything since v3 is 5m (v3 5m 50.8%, n=388; the 10 v3 1m
rows are not a segment). No horizon comparison exists; v6 stays 5m for
like-for-like judgement.

### Dependence / unresolved

pre-v3: 306 signals in 10 minute-batches (max 74/min), 3,508
currency-sharing overlapping pairs — the original correlated-cluster
defect. v3: 499 in 183 minute-batches (max 6/min), 98 five-minute
buckets, 333 currency-sharing overlapping pairs; USD/GBP/JPY/CHF/AUD/EUR
each appear ~94–101 times. Shadow: 116, max 3/min, 45 sharing overlaps.
v4: 112, **0** currency-sharing overlaps (10m cooldown works as designed).
v5: 10, 0 sharing overlaps (15m cooldown). Effective independent bets
remain well below nominal n for v3/shadow; cooldowns in v4/v5/v6 are the
mitigation, at the cost of slower accumulation. Unresolved: pre-v3 61,
v3 49 (9.8% of recorded; scan-gap/settlement-window misses, clustered in
less-liquid pairs — settled win% is conditional on settlement,
missingness bias applies), shadow 3, v4 4, v5 0. No retroactive
relabeling anywhere; unresolved rows stay visible in Admin/exports.

### Free-feed alternative — checked, unavailable

The other allowed improvement was a verified free feed. Prior probes
(DATA-PLAN.md) already rejected ctx.tool.finance_ticker (day-stale,
zero intraday history) and Stooq (empty/hanging); no genuinely free,
authorized, keyless source with fresher 1–5m FX than Yahoo's free
chart/spark JSON has been verified, and OTC remains DATA UNAVAILABLE
without an authorized source. Nothing was faked: the improvement taken
is the prospective v6 tracker below, on the existing feed.

### SHADOW v6 preregistration (written before counting, 2026-12-24T18:10:00Z)

**Preregistered at 2026-12-24T18:10:00Z (22:10 Dubai)**, recorded in code
(`SHADOW_V6_PREREGISTERED_AT`), on every v6 row (`preregistered_at`), in
the Admin Panel and in v6 exports, before the `shadow_v6_signals` table
existed and before any v6 row could be recorded. The recorder refuses
scans earlier than the preregistration instant. Counting is prospective
only from deployment of this edit; no existing row is relabeled or
counted toward v6. v3, shadow-strong, v4 and v5 are frozen, untouched,
never mixed with v6, and no threshold below was fit to their winning rows
(the segment analysis above found nothing defensible to fit).

**Hypothesis (unproven, mechanism-based):** every frozen tracker fades
the trend extension while the last completed candle is still moving WITH
the trend — betting on reversion before any reversion has started, fully
exposed to continuation (the exact failure mode of the pre-v3 momentum
cohort in reverse). **Turn-confirmed entry** — same v3 fade event, but
only after the most recent completed candle has already moved against
the trend while extension/momentum remain intact — yields a higher
decided win rate than fading a still-accelerating trend. Only entry
timing/selection changes; direction stays the v3 fade.

**Rules (frozen at preregistration; any change = new version):**
strategy `shadow-v6-turn-2026-12-24`; all categories; 5m only; feed age
≤10s; score ±3 v3 event; **turn confirmation: last completed
close-to-close move against the trend of 0.2–6bp** (below 0.2bp = no
turn yet, WAIT; above 6bp = turn already spent, WAIT); SMA20 extension
1.5–25bp and 5-bar momentum 0.8–10bp still with the trend, ≥3/5 moves
with trend; avgMoveBps band 0.6–4bp/bar; anti-draw ≥4/5 closes moved and
last close moved; RSI trend-up 52–68 / trend-down 32–48; EMA separation
≥0.5bp; candidates ordered freshest-feed-first then pair name (never
volatility/momentum ranked); 15-minute per-currency cooldown either
direction; session (Dubai) recorded on every row (recorded, not gated).
Separate table `shadow_v6_signals` with own Admin stats/segments (incl.
recorded-session and turn-band segments), decided/100 progress,
scanner/hero badges, performance strip, and CSV/JSON export with SHA-256
+ row-count reconciliation; included as its own section in the one-file
bundle. Settlement is the same idempotent in-window rule
(`settleDecision`); late exits become UNRESOLVED, never relabeled.

**Judgement:** only after ≥100 independent non-draw (decided) v6
outcomes, reported with Wilson 95% CI and payout-adjusted expectancy at
an assumed 80% payout (breakeven 55.6% decided), vs the frozen trackers.
No improvement/edge claim before that. Tests: `tests/shadow-v6.test.ts`
(17 tests: turn gates incl. no-turn and turn-spent rejection, anti-draw,
fresh-feed, candidate ordering/cooldown, preregistration guard, export
shape, bundle section, idempotent settlement, Wilson/EV checks); full
suite 61 pass / 0 fail. Paper/demo only, NOT APPROVED, no deployment to
any website, no spend, no merge, no real-money trading, no
auto-execution.

## Manager 8056600719 audit (2026-12-25) — closure vs feed failure, no new version

No new strategy version. V3 (`v3-meanrev-2026-12-24`) stays frozen reference;
shadow/V4/V5/V6 frozen, preserved, never pooled. Dual Yahoo hosts are
redundancy, not independent sources. Per-instrument `classifyMarket`:
OPEN_FRESH / OPEN_HOLIDAY_THIN_FRESH (tradable, caution) vs
SCHEDULED_CLOSED_WEEKEND (Fri 17:00–Sun 17:00 New York),
SCHEDULED_HOLIDAY_THIN_STALE (fixed-date holiday for either currency),
OPEN_STALE_FEED_FAILURE_SUSPECT (stale while scheduled open),
INCOMPLETE_CANDLES (<55 completed, non-monotonic, or recent completed bar
missing; unknown completeness also WAIT), TIMESTAMP_INVALID (future source
ts), DATA_UNAVAILABLE. Non-tradable => WAIT, nothing recorded, paper trade
blocked; freshness gates unchanged (5m = 60s even on holidays). UI shows
market status + source age per pair, coverage buckets in header/Admin, and
the full audit object in Admin + JSON bundle export. Tests: 84 pass / 0 fail
(15 new in `tests/market-audit.test.ts`), typecheck clean, artifact audit
2026-12-25T05:13:51Z ok, mobile overflow 0, no console errors. Live probe
2026-12-25T05:13:47Z on the 05:07:32Z snapshot: 188/188 pairs
SCHEDULED_HOLIDAY_THIN_STALE (Christmas), avg source age 3916s — scheduled
closure/thinness, not 188 feed failures. Independent timestamp check:
Frankfurter/ECB daily reference latest dated 2026-12-24, EURUSD 1.0695, no
2026-12-25 publication — consistent with Christmas closure; daily-only, so
no permitted free source verifies intraday Yahoo timestamps (stated limit).

Fresh exports 2026-12-25T05:14:11Z (owner bundle, separate sections):
total 1960 rows = v3_signal_history 1422 + shadow_strong 199 + shadow_v4 254
+ shadow_v5 51 + shadow_v6 34. JSON SHA-256
27ba05917c6b87df486458915791b002f2b3d3b8b177175275dd1f86500b2655,
CSV (tracker column, 1960 data rows) SHA-256
f260600afce6154ef51ee87768b1102c62f1989e39deadfb4b7200a9e97202be.
Counts move as prospective paper validation continues.

Per-cohort at export (decided = WIN+LOSS; DRAW/PENDING/UNRESOLVED separate):
v3-only 1116 rows 446W/392L/189D/5P/84U = 53.2% (CI 49.8–56.6, EV@80% -0.034);
shadow 199: 86/82/27/0/4 = 51.2% (43.7–58.6, -0.068); v4 254: 91/123/28/0/12
= 42.5% (36.1–49.2, -0.207); v5 51: 20/23/8/0/0 = 46.5% (32.5–61.1, -0.137);
v6 34: 14/16/4/0/0 = 46.7% (30.2–63.9, -0.141). No edge; breakeven 55.6%.
Shadow first-100 settled 43W/43L/14D = 50.0% decided does not establish edge.

Reconciliation 51% vs 250W/313L: at the 2026-12-24T17:00:48Z export,
v3-meanrev subset settled 179W/171L decided = 51.1% (draws/unresolved
excluded); full signal_history 250W/313L/70D/7P/104U = 44.4% decided because
it also contains pre-v3 momentum 74W/145L/26D/61U = 33.8%. Difference is
strategy filter + denominator (decided only) + snapshot time; no row deleted
or relabeled. Full history at 2026-12-25 export: 520W/537L/215D/5P/145U.

Identical-window (intersection of signal-time ranges, decided denominator):
v3 vs shadow (24 Dec 10:46Z–25 Dec 04:15Z): v3 53.6% (410/355, n=765) vs
shadow 51.2% (86/82); v3 vs v4 (12:45Z–05:08Z): 53.7% (374/323) vs 42.5%
(91/123); v3 vs v5 (16:10Z–04:15Z): 55.4% (277/223) vs 46.5% (20/23);
v3 vs v6 (18:10Z–03:45Z): 56.0% (214/168) vs 46.7% (14/16). CIs nominal —
rows are dependent (shared currencies/overlapping windows).

Leakage/settlement/duplicates/missing audit: v3-only, shadow, v4, v5, v6 —
0 future feed/candle, 0 eval mismatch, 0 exit-out-of-window, 0
settle-before-eval, 0 label mismatch, 0 settled-missing-exit, 0 duplicate
pair-bucket groups. Full history exit-out-of-window = 242, all pre-v3 rows
settled before exit_feed_ts existed (null), preserved not relabeled;
shared-currency bucket groups 120 in full history (dependence warning).
Unresolved reasons: all "settlement window missed (no in-window exit
price)" — v3-only 84, shadow 4, v4 12, v5/v6 0; pending overdue 0.
Prospective paper-only validation continues after market reopening with
frozen rules; no tuning on evaluation data; judgement only after >=100
independent non-draw outcomes per tracker. Paper/demo NOT APPROVED; no
deployment to any website, no merge, no spend, no real-money trades.

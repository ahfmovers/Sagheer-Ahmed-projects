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

# Data Plan

## Context provenance
- `चैटजीपीटी से इंस्ट्रक्शन मिली कोर्टेक्स के हवाले से मैंने चैटजीपीटी को तो तुम्हें कुछ काम देने को बोला।।` (verbatim build request: user relaying ChatGPT's Cortex instruction; the parent handoff defines scope from GitHub issue #11)
- GitHub issue #11 `Cortex: separate live signal dashboard inside Muse` + 2 comments in ahfmovers/Sagheer-Ahmed-projects, read via `/opt/hatch/bin/github call-read-tool --name issue_read` (issue + get_comments): separate paper/demo dashboard, All Signals scanner + individual currency view, maximum actually-supported currency pairs (major/minor/exotic; OTC only where authorized reliable data exists, clearly distinguished, never fabricate), searchable selector/favorites, per-pair timestamps/signal status, feed freshness/latency, stale/disconnected suppresses signal to WAIT, green UP / red DOWN / neutral WAIT, countdown synced every second, candlestick chart, optional signal sound, premium black/gold responsive, 1-minute and longer horizons only, no automatic execution, no real-money trades, no paid data, no guaranteed accuracy, disclose uncertainty/losses.
- Existing local project `~/workspace/projects/quotex_platform/` (README + app/engine.py + app/services.py read): yfinance engine, 22 regular seeds + 53 OTC placeholders, `OTC DATA UNAVAILABLE` without authorized source, transparent rule score (SMA20/50, EMA12/26, MACD hist, RSI14; score >=2 CALL, <=-2 PUT, else WAIT; confidence capped 0.85, WAIT preferred below 0.60). This artifact reuses that agreed signal logic, relabeled UP/DOWN/WAIT, and keeps OTC unavailable rather than inventing feeds.
- Parent conversation: user plans Quotex demo practice at 1-minute horizon, taps trades himself; dashboard is signal-only, never executes.

## Tested sources
### Yahoo Finance chart/spark JSON (free, no key) — same upstream family as existing yfinance engine
**Used by**: `getDashboard` (spark batch scan), `getPair` (chart OHLC candles), paper-trade settlement price
**Test command**: `curl -s -A 'Mozilla/5.0' 'https://query1.finance.yahoo.com/v8/finance/chart/EURUSD=X?interval=1m&range=1d'` and spark batch probe `/tmp/probe_pairs.py` over 274 candidate pairs (20 symbols/request, range=1d interval=15m)
**Sample output**: EURUSD meta regularMarketPrice 1.0691, regularMarketTime within ~0-51s of fetch time, 1m timestamps + OHLC arrays. Coverage probe: **188 of 274 candidate pairs returned a live price, >=10 closes and feed age < 4 days** (7 USD majors, 21 major crosses, 160 exotic/minor crosses incl. USDINR, USDTRY, EURPLN, GBPZAR, AUDSGD, CHFJPY...). 86 rejected (e.g. USDBRL, USDQAR, USDKWD, USDVND, USDARS returned no usable series) and are excluded from the catalog — only the 188 verified pairs ship, and any pair that stops returning data at runtime shows DATA UNAVAILABLE / WAIT, never a fabricated price.
**Latency probe**: spark 20 symbols: 1d/1m = 141KB in 0.99s (241 closes), 5d/15m = 171KB in 1.2s, 1mo/60m = 242KB in 1.13s; last bar timestamp equals regularMarketTime (feed age 0-14s at probe). Full 188-pair scan = 10 parallel batch requests.
**Processing**: server action fetches spark batches (interval = selected horizon 1/5/15/30/60m, range 1d for 1m, 5d for 5-15m, 1mo for 30-60m), computes SMA20/50, EMA12/26, MACD(12,26,9), RSI14 on the last <=200 closes per pair, applies existing engine decide() thresholds, stores snapshot rows (price, signal, score, indicators, feed timestamp, fetched-at, fetch latency) in ctx.db; cache served if <45s old per horizon. Detail view fetches chart OHLC (last 120 candles). Stale rule: feed age > max(180s, 3x horizon) or fetch failure => signal suppressed to WAIT with reason shown; client re-checks age every second so a feed going stale flips to WAIT without a refetch. Disconnected poll => banner + all signals WAIT + auto-retry.

### ctx.tool.finance_ticker (rejected)
**Test command**: probe-ctx `ctx.tool.finance_ticker("EURUSD", {interval:"1m"})`
**Sample output**: matched=best, price 1.06877 but as_of 2026-12-23T00:00:00Z (a day stale) and history points = 0; `EURUSD=X` and `EUR/USD` rejected by symbol validation. Not usable for 1-minute signals or candles.

### Stooq CSV (rejected)
**Test command**: `curl -s 'https://stooq.com/q/l/?s=eurusd&f=sd2t2ohlcv&h&e=csv'`
**Sample output**: empty/hung (contributed to a 41s probe). Not relied on.

## Long-term data behavior
- **Refresh policy**: client polls `getDashboard` every 30s; server serves DB cache <45s old per horizon, else refetches Yahoo spark batches; manual Refresh forces refetch; countdown/clock tick every second client-side, aligned to UTC horizon boundaries, shown in Asia/Dubai + UTC with seconds.
- **Growth**: snapshot table pruned to latest row per pair+horizon plus paper trades and favorites kept indefinitely (user's own demo records; starts empty, no seeded trades).
- **Ordering**: scanner sorted favorites first, then signal strength |score|, then pair name; search + category (Major/Minor/Exotic/Favorites) filters.
- **Time semantics**: feed timestamps are source instants (regularMarketTime) rendered Asia/Dubai with seconds; feed age and fetch latency shown per pair; paper trade entry/expiry instants stored UTC, settled only with a fresh real price at/after expiry, otherwise stays OPEN labeled pending.
- **OTC**: no authorized OTC source exists (existing project: 53 placeholders, DATA UNAVAILABLE); dashboard shows an explicit OTC panel stating this, with no OTC pairs, prices or signals invented.
- **Honesty**: signal is a transparent indicator rule, labeled paper/demo only, no accuracy guarantee, losses possible; confidence is the rule score mapping from the existing engine, capped and explained per pair.

## Rejected approaches
- **Tried**: ctx.tool.finance_ticker for FX. **Why rejected**: stale as_of, zero intraday history points, rejects Yahoo FX symbols.
- **Tried**: Stooq free CSV. **Why rejected**: empty/hanging response in probe.
- **Tried**: listing all 274 candidate pairs. **Why rejected**: 86 returned no usable live series; only 188 verified pairs ship, runtime failures degrade to WAIT/DATA UNAVAILABLE.

## Diagnosis 2026-12-24 (blocking defect, ChatGPT issue #11 audit + owner order)
Sample (sandbox copy of durable history, 10:05-11:23 Dubai, all 1m): 290 signals,
74W/135L/26D/55P; win rate 35.4% = wins/(wins+losses), draws+pending excluded
from denominator, always shown. Segments (decided win%, Wilson 95% CI):
UP 36.5% (27.9-46.1, n=104), DOWN 34.3% (25.9-43.8, n=105); score +3 37.1%,
-3 35.6%, +2 33.3%, -2 0/4 — score did not discriminate; Major 31.2% (n=16),
Minor 44.4% (n=36), Exotic 33.8% (n=157, 216/290 of signals); feed age <=5s
38.6% (n=153), 5-15s 57.1% (n=7), 15-45s 25.6% (n=39), >45s 10.0% (n=10).
Defects found: (1) stale gate was 90s for a 60s horizon; (2) correlated
duplicates — 9 record batches, largest 74 signals in one second, 124 pairs,
213 pair-direction episodes vs 290 records, shared-currency clusters counted
as independent; (3) indicators included the forming candle + Yahoo live tick
(repaint); (4) history settlement accepted the first price from any later
scan with no feed-timestamp window (label error, variable effective horizon);
paper settlement allowed exit feed up to 60s BEFORE expiry; (5) lagging trend
votes only, no independent confluence; 11% exact-price draws (dead exotics).
No label mismatches vs stored entry/exit; no look-ahead in entry price itself.
Fixes applied 2026-12-24: freshness gate 1m=30s/5m=60s/15m=120s/30m=180s/
60m=300s else WAIT; one recorded signal per currency-direction exposure per
candle bucket; confluence = score +-3 AND price vs SMA20 AND RSI directional
zone AND 5-bar momentum AND volatility floor, else WAIT; completed candles
only; settlement only with exit feedTs in [expiry-30s, expiry+max(5m,2horizon)]
else UNRESOLVED/VOID; default horizon 5m (migration 0003). Holdout protocol:
signals recorded after this fix are the strictly chronological holdout; no
parameter tuning on it; no improvement claim until >=100 decided holdout
signals, then before/after with Wilson CIs. Paper/demo only.

## Full-history export fix 2026-12-24
Owner-only `exportSignalHistory` action returns ALL `signal_history` rows
(no limit; the Admin list still shows latest 100 for readability) as CSV or
JSON with every stored field: id, pair, horizon, signal, score, confidence,
entry price, exit/settlement price, signal_ts, eval_ts, feed_ts (source
timestamp, also `source_ts`), feed_age_sec, candle_ts, settle_ts
(settlement timestamp), exit_feed_ts, status, note, plus ISO renderings.
Response carries `rowCount` and an independent-query `historyCount`.
Row-count test `tests/export-row-count.test.ts` (290 synthetic rows):
CSV data rows = JSON row_count = history count = 290, all required fields
present; raw output saved in `evidence/export-row-count-test-2026-12-24.txt`.
No threshold/strategy change. Paper/demo only, NOT APPROVED.

Raw test output (verbatim, also saved in `evidence/export-row-count-test-2026-12-24.txt` and `tests/export-row-count-test-output.txt`):

```text
$ bun test tests/export-row-count.test.ts
bun test v1.4.4 (38afee6c8)

tests/export-row-count.test.ts:
history_count=290 csv_data_rows=290 csv_header_columns=26
(pass) full signal-history export row count > CSV export row count equals history count (not capped at 100) [3.10ms]
history_count=290 json_row_count=290 json_rows=290
(pass) full signal-history export row count > JSON export row count equals history count (not capped at 100) [3.70ms]
history_count=0 csv_data_rows=0 json_row_count=0
(pass) full signal-history export row count > empty history exports zero rows with header/columns intact [0.19ms]

 3 pass
 0 fail
 52 expect() calls
Ran 3 tests across 1 file. [298.00ms]
exit_code=0

$ bun tests/export-live-row-count.ts .space-build/data-workspaces/06fa27f1-86cd-4148-aebb-28fe7356813e/app.db
db=.space-build/data-workspaces/06fa27f1-86cd-4148-aebb-28fe7356813e/app.db
history_count=290 csv_data_rows=290 json_row_count=290 json_rows=290
csv_header=id,pair,horizon_min,signal,score,confidence,entry_price,exit_price,settlement_price,signal_ts,signal_time_iso,eval_ts,eval_time_iso,feed_ts,source_ts,source_time_iso,feed_age_sec,candle_ts,candle_time_iso,settle_ts,settlement_ts,settlement_time_iso,exit_feed_ts,exit_feed_time_iso,status,note
PASS export count equals history count (CSV and JSON)
exit_code=0
```

## iOS export download fix 2026-12-24
Owner tapped Export ALL history CSV/JSON on iPhone: nothing visibly happened.
Cause: the download was an async `a[download]` blob-URL click (silently
blocked in the iOS webview) and the success/error notice rendered at the top
of the page, off-screen from the Admin buttons. Fix (client only, no strategy
change): export result kept in state; "Exporting…" status, error alert, and a
green "✓ Export ready — N of N rows (format, size), filename" panel render
directly under the export buttons. Panel actions run inside the owner's own
tap (iOS user-gesture requirement): Download file (fresh blob URL, delayed
revoke), Share file (navigator.share with File when canShare allows), Copy all
(clipboard with legacy fallback), Open file (new tab, blocked => message),
Show text (selectable textarea fallback). Best-effort auto-download kept for
desktop. Probe test 2026-12-24: both buttons tapped at phone width; the
probe viewer is not the owner, so each tap now shows a visible red
"Export failed: Owner only." alert under the buttons (previously invisible);
the owner success panel could not be driven in the probe for the same
owner-only reason — server export itself was already proven at 290/300 rows.
Paper/demo only, NOT APPROVED.

## Urgent diagnosis 2026-12-24: 5m holdout 0W/9L/7P (export showed 0W/10L/6P)
Source: owner's own full export shared 12:44 Dubai (306 rows: 290 pre-fix 1m +
16 post-fix 5m, ids 291-306), analyzed directly. Segmented evidence:
- Pre-fix 1m: 74W/135L/26D/55U = 35.4% decided, Wilson 95% CI 29.2-42.1
  (excludes 50%); UP 36.5%, DOWN 34.3%, score +3 37.1%, -3 35.6% — both
  directions and both scores lost; flipped counterfactual 64.6% in-sample.
- Post-fix 5m holdout: 0W/10L/0D/6P at export time; UP 0/6, DOWN 0/4 decided.
  All 16 recorded in 3 scans (12:37:22 x7, 12:38:17 x3, 12:40:49 x6 Dubai) —
  one correlated regime; EUR appeared 4x, CHF/GBP/AUD/JPY 3x each, including
  same-currency opposite exposures the dedupe allowed. Effective independent
  bets << 10, so 0/10 alone does not prove inversion (P(0/9|p=0.5)=0.002 but
  independence fails); combined with the 209-decided pre-fix sample it does
  support "momentum direction is anti-predictive at 1-5m on this feed".
- Entry price vs feed: clean. Feed age at record 0.9-9.4s; entry = live
  regularMarketPrice; 0 label mismatches vs stored entry/exit in all 306 rows.
- Settlement timing defect remained: 7 of 10 holdout exits used a feed price
  +110.6s after eval (effective ~6m50s horizon), 3 at -8.1s. Window was
  +10min. Entry is mid-candle on completed-candle indicators up to 5m old.
- Signed move vs signal: all 10 against, median -3.2bp, mean -3.0bp —
  consistent with mean reversion after an extended move, not random noise.
Versioned change (explicit, not silent): strategy v3-meanrev-2026-12-24 fades
the exact same confluence event (trend UP -> DOWN, DOWN -> UP; score keeps
trend sign). signal_history.strategy added (migration 0005, old rows =
pre-v3-momentum, losses untouched and visible). Admin shows Strategy segments
+ shadow-flip counterfactual per strategy. Settlement window tightened to
max(45s, min(180s, horizon*18s)) — 90s at 5m; late = UNRESOLVED. Dedupe now
blocks any shared currency either direction per candle bucket. Judgement
protocol: >=100 decided v3 signals, before/after with Wilson CIs; no edge
claimed before that. Paper/demo only, NOT APPROVED.

## SHADOW strong-signal tracker + header login 2026-12-24
Owner order: "Make it strong. Keep v3 frozen audit untouched." plus visible
Login button/section in header, owner login status, Admin after login.
Paper/demo only, NOT APPROVED.
- v3 untouched: decide(), recordHistory(), signal_history, v3 stats/segments
  and the v3 full export are unchanged. Shadow is a parallel tracker in its
  own `shadow_signals` table (migration 0006) with its own Admin stats,
  segments, history list and CSV/JSON export
  (`cortex-shadow-strong-history-<date>.*`). Never mixed into v3.
- Shadow = stricter subset of the same v3 faded-direction event
  (strategy `shadow-strong-v1-2026-12-24`), recorded from the same 5m scan:
  Major/Minor only (28 pairs, exotics excluded), 5m horizon only (like-for-
  like with the frozen v3 audit), feed age <=15s (v3 allows 60s at 5m;
  >15s decided ~21% in the 290-signal sample), score +-3, RSI strong zone
  (trend up 55-68 / trend down 32-45), price extended 2-40bp from SMA20 in
  the trend direction, 5-bar momentum >=1.5bp with >=3 of 5 moves aligned,
  volatility >=0.5bp/bar (v3: 0.2), EMA12/26 separation >=0.8bp. One shadow
  signal per currency per 5m candle bucket either direction; entry = live
  feed price; settlement uses the same in-window exit rule (late =
  UNRESOLVED). Gate metrics stored per row (`gates` JSON) and shown in Admin.
  Shadow rows are not pruned at 30 days (low volume audit trail).
- Hypothesis only: no strength/accuracy claim until >=100 decided shadow
  signals, then shadow vs v3 compared with Wilson CIs. Gate unit tests:
  `tests/shadow-strong.test.ts` (7 pass: strong Major/Minor qualifies with
  faded direction, exotic/feed>15s/non-5m/flat/no-v3-signal all rejected).
- Scanner/hero badge pending shadow signals (◆ SHADOW STRONG) from
  `getDashboard.shadowPending`; header coverage shows pending count.
- Login: identity is the Muse account serving the space (server-verified
  `ctx.viewer.isOwner`, returned as `getDashboard.viewer`; display name from
  `useSpaceViewer()`). Header always shows a Login button (or "● Owner
  logged in"); the login section shows owner/signed-in/guest status and
  unlocks Admin Panel for the owner. Non-owners get a read-only guest view
  and a locked Admin section. No password is asked for, entered, or stored
  in the page — login happens through Muse with the owner account.

## Segment analysis + SHADOW v4 + manager audit 8033183520 (2026-12-24)
Full analysis in `DATA-ANALYSIS.md`. Snapshot ~16:40 Dubai: v3 settled 149
(64W/67L/18D, 48.9% decided, Wilson CI 40.5-57.3, EV -0.106/unit at 80%
payout); shadow-strong settled 34 (12W/18L/4D, 40.0%, CI 24.6-57.7, EV
-0.247). Neither shows an edge; breakeven 55.6%. No category/direction/
score/hour segment defensibly different (category identical 48.8%/48.8%;
direction CIs overlap; score collinear with direction; one afternoon only).
Feed-age 15-30s bucket (70.4%) is confounded (32/32 exotic, 13/32
CHFZAR+HKDJPY) — not chased. Defensible deficiencies: 12.1% exact-price
draws concentrated in flat Minor pairs; shadow-strong regime concentration
(33/36 Minor-DOWN); dependence (110 currency-sharing pairs in overlapping
5m windows); 18 v3 unresolved (5 from a 47-min scan gap, 13 from ~120s
settlement checks vs 90s window) with missingness-bias note.
SHADOW v4 (`shadow-v4-quality-2026-12-24`, table `shadow_v4_signals`,
migration 0007): preregistered prospective quality-gate tracker — all
categories, 5m, feed <=10s, volatility >=0.8bp/bar, >=4/5 closes moved
(anti-draw), extension 1.5-25bp, momentum >=1.0bp, RSI 52-68/32-48, EMA
sep >=0.5bp, 10-min per-currency cooldown. Hypothesis unproven; judged
after >=100 independent non-draw signals. v3/shadow-strong untouched.
Auto settlement verified: cron `quotex-signal-scan-minute` (enabled, 1m,
owner space:cortex-signal-dashboard) invokes getDashboard horizon 5;
settlement idempotent/restart-safe via pure `settleDecision` (tested),
no retroactive relabel. Exports now carry SHA-256 + rowCount/historyCount
reconciliation (v3, shadow, v4). Admin: v3-only segment table
(category/direction/score/feed age/hour/session/horizon), unresolved list,
dependence/missingness/multiple-testing caveats, v4 section. Mobile:
performance strip separate from signals/freshness. Tests:
`tests/shadow-v4.test.ts` (15 pass incl. settlement integrity + stats
reproducibility). Paper/demo only, NOT APPROVED.

## SHADOW v5 calm-selection tracker (preregistered 2026-12-24T16:04:00Z)
Owner order "Fix it now": dashboard weak, root-cause audit found no software
defect — the signal is weak. Prospective improvement only, no tuning on the
existing cohort (segment analysis in DATA-ANALYSIS.md: no defensible
category/direction/score/hour/session edge; shadow-strong and v4 also weak
in parent updates). Mechanism addressed: volatile adverse selection — the
frozen v4 recorder sorts candidates by avgMoveBps descending, so the most
volatile pair wins shared-currency cooldown slots. V5
(`shadow-v5-calm-2026-12-24`, table `shadow_v5_signals`, migration 0008)
preregistered at 2026-12-24T16:04:00Z in code/data/Admin/exports before any
counting (recorder refuses earlier scans; every row stores
`preregistered_at` and Dubai `session`): Major/Minor only, 5m, feed ≤10s,
avgMoveBps band 0.6-2.5bp/bar, candidate order avgMoveBps ASCENDING
(calmest first, then fresher feed, then pair name — never descending),
anti-draw gate, extension 1.5-20bp, momentum 0.8-8bp, RSI 52-65/35-48, EMA
sep >=0.5bp, 15m per-currency cooldown, direction = v3 fade. Own Admin
stats/segments (incl. recorded session + calm band), scanner/hero badges,
performance strip, CSV/JSON export with SHA-256/reconciliation. Judged only
after >=100 independent non-draw outcomes with Wilson CI + 80%-payout
expectancy (breakeven 55.6%). v3/shadow-strong/v4 frozen untouched, never
mixed or relabeled. Tests `tests/shadow-v5.test.ts` 16 pass (incl.
no-volatile-sort regression, cooldown, idempotent settlement); full suite
44 pass (incl. manager follow-up 8038841993/8038847442: one-file export bundle, reconciling coverage counts, settlement-due scan forcing + Admin settlement diagnostics). Paper/demo only, NOT APPROVED, no deployment/spend/real-money/
auto-execution, no edge claimed.

## Full-cohort analysis + SHADOW v6 turn-confirmation tracker (preregistered 2026-12-24T18:10:00Z)
Owner order "Come on improve it." Snapshot 2026-12-24T17:56Z (full tables
in DATA-ANALYSIS.md): pre-v3 33.8% decided (219), v3 51.0% (392, Wilson
CI 46.1-55.9, EV@80% -0.072), shadow-strong 50.0% (94 decided; first 100
settled 43W/43L/14D as owner reported), v4 46.3% (95), v5 42.9% on 7
decided. Breakeven 55.6%; no cohort shows an edge. No
direction/category/session/feed-age segment defensibly different after
multiple-testing/dependence caveats (shadow UP draw-inflated, v3 feed
15-30s confounded exotic/timestamp artifact, v4 category split
selection-confounded) — none chased. Free-feed alternative checked:
no verified free authorized keyless source fresher than Yahoo free
chart/spark (finance_ticker stale, Stooq hanging, OTC unavailable) —
stated, not faked. Improvement = ONE prospective tracker: SHADOW v6
`shadow-v6-turn-2026-12-24` (table `shadow_v6_signals`, migration 0009),
preregistered 2026-12-24T18:10:00Z in code/Admin/exports/rows before any
counting (recorder refuses earlier scans). Hypothesis (unproven,
mechanism not segment-tuned): turn-confirmed fade — same v3 event, entry
only after last completed candle moved 0.2-6bp against the trend while
extension 1.5-25bp + momentum 0.8-10bp remain intact — beats fading a
still-accelerating trend. All categories, 5m, feed ≤10s, anti-draw,
avgMove 0.6-4bp, RSI 52-68/32-48, EMA sep ≥0.5bp, freshest-feed candidate
order, 15m per-currency cooldown, session recorded. Own Admin
stats/segments, decided/100 progress, badges, performance strip, CSV/JSON
export with SHA-256/reconciliation, bundle section. Judged only after
≥100 independent non-draw outcomes with Wilson CI + 80%-payout expectancy.
v3/shadow-strong/v4/v5 frozen untouched, never mixed/relabeled. Tests
`tests/shadow-v6.test.ts` 17 pass; full suite 61 pass / 0 fail.
Paper/demo only, NOT APPROVED, no edge claimed, no deployment/spend/
merge/real-money/auto-execution.

## Dual-host fresher-wins feed fallback (2026-12-25)
Owner order: fix weak/stale data. Verified 2026-12-25 08:28 Dubai: Yahoo
query1 and query2 both EURUSD regularMarketTime ~538s old (Christmas market
thin/closed); Frankfurter and fawazahmed0 currency-api are daily
2026-12-24 only; live-rates keyless only 3 requests/hour — no fresher free
keyless intraday FX feed exists, and none was faked. Implemented best
available fallback: every spark batch (and getPair chart) is fetched from
BOTH query1.finance.yahoo.com and query2.finance.yahoo.com in parallel;
per pair the row with the fresher feedTs wins (tie: more completed closes);
one host failing falls back to the other; both failing = DATA UNAVAILABLE
naming both hosts, price null, signal WAIT. Winning host recorded per row
(`sourceHost`, persisted in snapshot explanation `[feed source: …]`, shown
in pair explanation) and counted in coverage/Admin (`sourceQuery1` /
`sourceQuery2` / `sourceUnknown`, reconciling to catalog total). Stale
still suppresses to WAIT; no threshold tuning; frozen cohorts
v3/shadow-strong/v4/v5/v6 untouched (they consume merged rows unchanged).
Tests `tests/feed-fallback.test.ts` 8 pass (fresher-wins both orders,
tie-break, error-loses, host-failure fallback, both-fail DATA UNAVAILABLE,
per-pair no-series fallback, coverage host counts); full suite 69 pass /
0 fail. Paper/demo only, NOT APPROVED, no spend, no edge claimed — a
fresher host cannot make a closed Christmas market fresh.

## Market-status + audit edit (2026-12-25, reviewer order)
V3 remains the frozen reference; NO new strategy version was created and no
frozen cohort/threshold was changed or relabeled. Dual Yahoo hosts are
redundancy, not independent sources. Per-instrument market status now
distinguishes scheduled FX weekend closure (Fri 17:00–Sun 17:00 New York),
fixed-date holiday thinness for either currency (Jan 1, Dec 24/25/26/31,
Jul 4 USD; movable holidays are not guessed), stale-while-open
feed-failure suspects, incomplete/non-monotonic/too-short completed-candle
series, and invalid future/missing source timestamps. Anything not
open-fresh (or fresh holiday-thin) forces WAIT in scanner, hero, pair
detail, recording and coverage; freshness gates unchanged (1m 30s, 5m 60s,
15m 120s, 30m 180s, 60m 300s). Source age, market label/reason, candle
completeness and feed host are shown per pair; coverage adds market
buckets reconciling with the catalog total.
Independent-source check 2026-12-25 ~09:05 Dubai (no spending):
`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD` returned
daily reference date 2026-12-24, EURUSD 1.0695; `https://open.er-api.com/v6/latest/EUR`
returned daily update 2026-12-25T00:02:31Z. Both are daily-only and cannot
verify intraday Yahoo timestamps; Yahoo query1/query2 both showed EURUSD
regularMarketTime 1798175047 at check time. This limitation is stated in
Admin; no independent intraday verification is claimed.
Audit (pure functions, Admin + JSON bundle): reconciliation of v3-only
~51% snapshot cohort vs full-history 250W/313L snapshot (filter =
strategy, snapshot time, denominator decided=WIN+LOSS; live counts shown
separately), per-cohort counts, unresolved reasons + rows,
identical-window V3 vs shadow/V4/V5/V6 comparisons, leakage checks
(future feed/candle, eval mismatch, exit out of window, settle before
eval, label mismatch, settled missing exit, stale entry), duplicate /
shared-currency dependence counts, and missing-outcome counts (overdue
pending, unresolved). Exports: all-tracker JSON bundle now embeds the
full audit + per-cohort counts with SHA-256; all-tracker CSV bundle
added (tracker column on every row) with SHA-256; individual tracker
CSV/JSON exports unchanged. Shadow 43W/43L/14D = 50.0% decided does not
establish edge (breakeven 55.6% at assumed 80% payout). Prospective
paper-only validation continues after market reopening; no tuning on
evaluation data. No deployment, merge, real-money trades or approval.
No git repository exists in this artifact directory, so no commit hash
exists to provide; evidence is test output + source diff against the
pre-edit snapshot + reviewer preview (audit screenshots).
Tests: `tests/market-audit.test.ts` added (15 tests); full suite 84 pass.

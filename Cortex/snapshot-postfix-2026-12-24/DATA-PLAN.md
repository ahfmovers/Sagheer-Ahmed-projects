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

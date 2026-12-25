# Cortex settlement reliability — Issue #11 comments 8065440352 / 8065471560

Paper/demo only, NOT APPROVED. V3 frozen direction rules unchanged, V4 frozen,
no new strategy, no tuning, historical UNRESOLVED labels preserved, no exit
price fabricated, no deploy/merge/spend/real-money action in this evidence.

## Root causes (verified in source, slug cortex-signal-dashboard)

1. **Holiday-thin signals were tradable (defect).** `classifyMarket` returned
   `tradable=true` for `OPEN_HOLIDAY_THIN_FRESH`. On Christmas Day every pair
   is holiday-classified, so market-open-fresh was 0 while 9 holiday-thin-fresh
   pairs could still emit/record UP/DOWN — the 3 DOWN at 15:48 Dubai
   (fresh 42 = holiday-thin-fresh 9 + incomplete-candles 33; stale 146).
   Frozen V3 direction rules never required holiday-thin recording; the
   recording gate was the defect.
2. **Settlement depended on a single quote timestamp.** Exit required the
   Yahoo `regularMarketTime` of the current scan to land in
   [eval-30s, eval+90s] at 5m. For illiquid pairs that timestamp stays frozen
   before the window, then jumps past it (>120s jump), so on-time minute
   scans still miss every in-window timestamp and the row becomes
   UNRESOLVED. Observed exit candidates (bar closes) were discarded; no
   retrospective recovery existed after a missed/failed scan.
3. **Not the scheduler, not scan duration.** `quotex-signal-scan-minute`
   (enabled, interval 1m, Asia/Dubai): 30/30 runs 15:40:29–16:09:29 Dubai
   succeeded, started exactly at scheduled time, durations 0–13s
   (typically 3–6s), far inside the 90s window. Cache is 20s and
   settlement-due forces a fresh owner scan, so neither blocked settlement
   in this window. Quote availability is the binding constraint: Christmas
   fresh 39–42/188, avg feed age 9,947s at 15:48 Dubai.

## Fix (fix.patch, verified on a copy; live apply via artifact edit pending)

- `OPEN_HOLIDAY_THIN_FRESH` => `tradable=false` (WAIT, nothing recorded).
  Coverage still counts holiday-thin-fresh separately; UP/DOWN become 0.
- New pure `pickExitQuote(candidates, evalTs, horizon, now)`: finite,
  in-window, not-future candidates only; closest to eval wins, regular
  quote preferred on tie. Candidates = regular quote + completed 1m bar
  closes (bar-end timestamp) fetched for due/overdue pending pairs from
  both Yahoo hosts. A real in-window bar close settles even if the regular
  quote jumped over the window or scans were missed. No candidate =>
  UNRESOLVED exactly as before; non-PENDING rows never touched.
- All trackers (paper, V3, shadow-strong, V4, V5, V6) use the same picker;
  `settlePaper` included. Exit source recorded in paper note; exitFeedTs
  remains the in-window timestamp, so leakage audit still passes.

## Before / after

Before (live, 2026-12-25 15:48 Dubai export): V3 1,383 = 537W/455L/258D/
3P/130U, then forced scan => 2P/131U (~9.5% unresolved, all "settlement
window missed"); coverage fresh 42, stale 146, holiday-thin-fresh 9,
market-open-fresh 0, recorded 0 UP / 3 DOWN / 185 WAIT.
New regression suite on unpatched code: 6 pass / 8 fail
(TEST-OUTPUT-BEFORE-new-suite.txt).

After (patched copy, 2026-12-25 ~16:09 Dubai): full suite 98 pass / 0 fail /
343 expect() = previous 84 + 14 new; server typecheck clean
(TEST-OUTPUT-AFTER-full-suite.txt, TYPECHECK-AFTER.txt). Simulated
Christmas coverage with 3 DOWN candidates: market-open-fresh 0,
holiday-thin-fresh 3, UP 0, DOWN 0, WAIT 4. Live after-metrics require the
artifact edit to be applied and the next scans observed — not claimed here.

## Unresolved accounting

V3-only 131, full history 191, shadow-strong 6, V4 20, V5 0, V6 1 at last
export; every one "settlement window missed (no in-window exit price)".
None relabeled. The fix is prospective for PENDING rows only.

## Next checkpoint

Apply fix.patch via artifact edit (parent), then verify live: (1) holiday/
closed coverage shows UP=DOWN=0; (2) first 20 post-fix PENDING rows settle
or unresolved with exit source recorded; unresolved rate on new rows
reported with timestamps; (3) re-run 98 tests in artifact build.
Prospective open-market validation resumes on reopening, frozen rules.

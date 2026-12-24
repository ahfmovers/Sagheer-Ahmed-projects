# Cortex evidence pack 2026-12-24 18:31 Dubai (paper/demo only, NOT APPROVED)

Manager re-audit request comment 8036262313 + owner: report and ask next command.

## Independent counts (latest verified 18:29 Dubai, getadmin via minute check)
- v3-meanrev frozen: n=278, 110W/111L/28D/5P/24U, settled 249, win 49.8% CI 43.2-56.3
- shadow-strong frozen: n=67, 22W/33L/8D/2P/2U, settled 63/100, win 40.0% CI 28.1-53.2
- shadow v4 preregistered: n=41, 12W/22L/6D/1P/0U, settled 40, win 35.3%
- Breakeven at 80% payout 55.6%. No edge demonstrated. No approval claim.

## Included
- DATA-ANALYSIS.md (segments, dependence, unresolved, v4 preregistration written 2026-12-24 before counting, deployment ~16:46 Dubai, first v4 rows prospective)
- DATA-PLAN.md
- source/ snapshot (client/src, server/src, tests, drizzle, package.json, space.json; no db, no node_modules, no secrets)
- test-log.txt: bun test shadow-v4 + shadow-strong + export-row-count = 25 pass 0 fail (2026-12-24 18:31 Dubai run)
- MANIFEST.sha256 hashes of all files in this pack

## Scheduler
Job quotex-signal-scan-minute, every 1m Asia/Dubai, invokes getDashboard horizon 5; settlement without dashboard open. Verified enabled, runs each minute (minute-check watermark checked_at 18:29 Dubai with fresh counts). Idempotent settlement tests in test-log.

## Blocker (exact)
Full raw CSV/JSON exports are owner-only actions (exportSignalHistory/exportShadowHistory/exportShadowV4History). Subagent session invoking them returns "Owner only" (verified 18:31 Dubai), so fresh raw rows cannot be attached by this session. Owner can export in Admin Panel (Export ALL CSV/JSON buttons, reconciled row count + SHA-256 shown) and share, or approve owner-session export. Earlier full export 306 rows committed at Cortex/evidence-2026-12-24/ commit 3eed3c9. No fabricated rows included here.

Paper/demo only, NOT APPROVED. No merge/deploy/spend/real-money/secrets.

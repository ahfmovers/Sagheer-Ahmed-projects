# QTex (Quotex) review package — 2026-12-30

Manager comments 8211622948, 8211642640, 8211657768 (Issue #11).
Review-only branch. Paper/demo **NOT APPROVED**. No merge, deploy, spend,
domain change, new automation, or real trades. V3/V4 frozen, WAIT gates
not loosened, no accuracy promise.

## 1. Feed / scheduler / accuracy (8211622948)

### Root-cause matrix (verified 2026-12-30 ~10:18 Dubai)

| # | Cause | Evidence | Effect |
|---|---|---|---|
| 1 | Scheduled scan runs **hourly**, not per minute | `quotex-signal-scan-minute` is a `space_action` (`getdashboard`, horizon 5) at `interval@1h`; last success 09:46:44 Dubai, next 10:36:26. The id says "minute"; the schedule does not. | 5m signals/settlement only advance on an hourly tick or an owner read. |
| 2 | Only an **owner** read can refresh the scan cache | `getDashboard` handler: refresh branch requires `isOwner`; non-owner/scheduled reads serve snapshot cache (`CACHE_MS` 20s is only checked inside that branch). | Live check 10:18 Dubai returned `fetchedAt` 09:46:42, `serverNow` 10:18:35 — a **32-minute-old scan**, 0/188 fresh, 188 WAIT, avg feed age 1987s. Correct WAIT, wrong cadence. |
| 3 | Yahoo source timestamps arrive already ~1 minute old | At the 09:46 scan, EURUSD `regularMarketTime` was 58s before receipt; majors 57–58s. Freshness limit at 5m is 60s. | Even a perfect scheduler sits on the freshness boundary; batch-quantized upstream timestamps flip whole scans stale (29 Dec 08:35: 0/188 fresh; 30 Dec 08:34: 83/188; 10:18 cached: 0/188). |
| 4 | Agent-run quota is the binding constraint | Scheduler: cap 200/day, scheduled 172.3/day, runs left now 0, 2578 runs skipped in the last day. Top consumer `cleansave-github-chatgpt-check` 96/day (15m), then several 8–12/day jobs. | A 1-minute **agent** poll (1440/day) cannot fit. Cadence must come from `space_action`/persistent worker, not agent invocations. No quota bypass proposed. |
| 5 | Settlement provenance is mixed | Exit source persisted since 25 Dec; historical rows null; regular-quote vs 1m bar-close proxy are different evidence classes; 43 draws lack feed-age in segment split. | Settled set is not one clean sample; accuracy claims must stratify by exit source. |

### Review-only fix in this branch

`feed-scheduler-instrumentation.ts` + tests (6 pass / 0 fail, bun test):
source-vs-receipt age p50/p95 by host, cache-age refresh decision
(scheduled service identity may refresh; anonymous reads never write),
per-minute scan dedupe key, missed-tick telemetry, quota budget math.
This is **not** wired into the live dashboard; wiring it, changing the
scan cadence, or consolidating jobs each need explicit owner approval
(automation gate). Proposed live change, in order:
1. Give the scheduled `space_action` a service identity allowed to
   refresh/settle (fixes cause 2 without public writes).
2. Raise scan cadence inside the space runtime (not agent cron) and
   prove sustained cadence + p50/p95 feed age over a full session.
3. Consolidate the 96/day check and other redundant agent jobs only
   with owner approval; alert before quota exhaustion.

### Accuracy (no tuning, no promise)

30 Dec 08:33 Dubai: V3 52.0% (1956W/1806L, CI 50.4–53.6) vs 55.6%
breakeven; shadow/V4/V5/V6 all below breakeven point estimates.
Feed/scheduler fixes improve data integrity; they are **not** assumed
to improve win rate. Frozen V3/V4, chronological holdout, CI lower
bound must beat 55.6% on fresh independent outcomes before any edge
claim. First-20 exact rows remain blocked on owner Admin export
(`exportAllTrackers` is owner-only); aggregates already reported,
rows not fabricated.

Free-feed evaluation stands as previously reported: no documented
free source gives fresh ~1m timestamps for all 188 pairs with clear
display rights; daily references (Frankfurter/ECB) cannot validate
intraday timing; OTC must not be substituted with spot FX.

## 2. Website automation / SEO audit (8211642640)

Existing automation already exists; **no new job created** (owner gate):

| Job | Schedule (Dubai) | Last success | State |
|---|---|---|---|
| cleansave-health-daily | daily 09:53 | 30 Dec 09:55 | enabled |
| cleansave-growth-daily (SEO/GSC) | daily 18:30 | 29 Dec 18:32 | enabled |
| cleansave-weekly-links-backup | Mon 10:32 | 28 Dec 11:46 | enabled |
| daily-seo-social-report (incl. AHF site/GSC) | daily 21:00 | 29 Dec 21:00 | enabled |
| seo-daily-first-page (AHF) | daily 10:00 | 26 Dec 10:02 | **disabled** |
| cortex-daily-test-report | daily 08:33 | 30 Dec 08:37 | enabled |

QTex has **no public website**: private Muse space, `public_link`
null, share list empty — nothing to SEO-monitor, signals not exposed,
noindex/private preserved by construction. Proposal requiring owner
approval before any scheduling change: one consolidated daily
health/SEO check (public pages only: uptime, broken links,
sitemap/robots, canonical/meta, mobile, GSC where authorized) folding
into the existing 09:53/18:30 jobs instead of adding invocations,
given the 200/day cap is already exhausted.

## 3. Naming (8211657768)

Owner name: **QTex (Quotex)**. Verified current branding:
- Space display name: "Quotex Signal Dashboard" (slug unchanged
  `cortex-signal-dashboard`, private, no public link).
- In-app header still shows "CORTEX"; page title "Cortex Signal
  Dashboard"; a few in-app sentences say Cortex.
- Cron titles already say Quotex; daily report job id still
  `cortex-daily-test-report`.

Alignment done in this package: reports use QTex (Quotex). Renaming
the in-app header/title is a live artifact edit and renaming job ids
is an automation change — both prepared here as proposals, not
executed, pending owner approval. Functionality and private access
unchanged; no domain change.

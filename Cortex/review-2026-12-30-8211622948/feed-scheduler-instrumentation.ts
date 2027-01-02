// QTex (Quotex) review-only instrumentation proposal, 2026-12-30.
// Pure functions only: no I/O, no strategy change, V3/V4 frozen.
// Purpose: make feed age, cache age, scheduler gaps and quota use measurable
// before any owner-approved live change. Paper/demo NOT APPROVED.

export type FeedRowTiming = {
  pair: string;
  sourceTs: number | null;   // upstream regularMarketTime (ms)
  receiptTs: number;         // when our scan received the row (ms)
  sourceHost: string | null;
};

export function percentile(sortedAsc: number[], p: number): number | null {
  if (!sortedAsc.length) return null;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1));
  return sortedAsc[idx] ?? null;
}

export function feedAgeStats(rows: FeedRowTiming[], now: number, freshLimitSec: number) {
  const ages = rows
    .filter((r) => r.sourceTs !== null)
    .map((r) => (now - (r.sourceTs as number)) / 1000)
    .sort((a, b) => a - b);
  const receiptAges = rows.map((r) => (now - r.receiptTs) / 1000).sort((a, b) => a - b);
  return {
    total: rows.length,
    withSourceTs: ages.length,
    fresh: ages.filter((a) => a <= freshLimitSec).length,
    stale: ages.filter((a) => a > freshLimitSec).length,
    ageP50Sec: percentile(ages, 50),
    ageP95Sec: percentile(ages, 95),
    receiptAgeP50Sec: percentile(receiptAges, 50),
    receiptAgeP95Sec: percentile(receiptAges, 95),
    byHost: Object.fromEntries(
      [...new Set(rows.map((r) => r.sourceHost ?? "unknown"))].map((h) => [
        h, rows.filter((r) => (r.sourceHost ?? "unknown") === h).length,
      ]),
    ),
  };
}

// The 2026-12-30 defect: a non-owner/scheduled read served a 32-minute-old
// cached scan because only an owner read could trigger a refresh.
// A scheduled service identity must be able to refresh; anonymous reads
// must never write. Freshness WAIT gate is unchanged either way.
export function shouldRefreshScan(input: {
  now: number; cacheFetchedAt: number | null; cacheMs: number;
  isOwner: boolean; isScheduledService: boolean; force: boolean;
  settlementDue: boolean;
}): boolean {
  const cacheStale = input.cacheFetchedAt === null || input.now - input.cacheFetchedAt >= input.cacheMs;
  if (!cacheStale && !input.force && !input.settlementDue) return false;
  return input.isOwner || input.isScheduledService;
}

export function scanDedupeKey(horizon: number, fetchedAt: number): string {
  // One recorded scan per horizon per minute bucket; overlapping scheduler
  // invocations collapse instead of double-recording signals.
  return `${horizon}:${Math.floor(fetchedAt / 60_000)}`;
}

export function missedTicks(lastRunTs: number, now: number, intervalMs: number): number {
  if (intervalMs <= 0 || now <= lastRunTs) return 0;
  return Math.max(0, Math.floor((now - lastRunTs) / intervalMs) - 1);
}

export function quotaBudget(jobs: { id: string; runsPerDay: number }[], capPerDay: number) {
  const scheduled = jobs.reduce((n, j) => n + j.runsPerDay, 0);
  return {
    capPerDay,
    scheduledPerDay: Math.round(scheduled * 10) / 10,
    headroomPerDay: Math.round((capPerDay - scheduled) * 10) / 10,
    topConsumers: [...jobs].sort((a, b) => b.runsPerDay - a.runsPerDay).slice(0, 5),
    // A 1-minute agent poll needs 1440 invocations/day and cannot fit a
    // 200/day cap; cadence must come from a space_action/persistent worker.
    minuteAgentPollFits: 1440 <= capPerDay,
  };
}

// QTex (Quotex) improvement package, 2027-01-02. Review-only, paper/demo
// NOT APPROVED. Pure functions, no I/O. V3-V6 frozen and untouched.
// Fixes prepared: (1) scheduled-service scan-refresh identity (the defect:
// only an owner read refreshed, scheduled reads served stale cache),
// (2) quota-fitting cadence, (3) QTex branding, (4) ONE preregistered
// holdout tracker protocol (see PROTOCOL.md) — hypothesis, not a claim.

export type RefreshIdentity = {
  isOwner: boolean;
  // True only for the dedicated scheduled space_action identity.
  // Anonymous and signed-in non-owner viewers are never scheduled service.
  isScheduledService: boolean;
};

export function canRefreshScan(id: RefreshIdentity): boolean {
  return id.isOwner || id.isScheduledService;
}

export function shouldRefreshScanV2(input: {
  now: number; cacheFetchedAt: number | null; cacheMs: number;
  identity: RefreshIdentity; force: boolean; settlementDue: boolean;
}): boolean {
  if (!canRefreshScan(input.identity)) return false; // anonymous never writes
  const cacheStale = input.cacheFetchedAt === null || input.now - input.cacheFetchedAt >= input.cacheMs;
  return cacheStale || input.force || input.settlementDue;
}

// Cadence that fits the invocation quota instead of pretending 1-minute
// agent polling fits. Returns the smallest interval from a fixed ladder
// whose runs/day fit the budget left after other jobs.
export function planCadence(input: {
  capPerDay: number; otherJobsPerDay: number; marketWindowMinutes: number;
}) {
  const budget = Math.max(0, input.capPerDay - input.otherJobsPerDay);
  const ladder = [5, 10, 15, 20, 30, 45, 60, 120];
  for (const intervalMinutes of ladder) {
    const runsPerDay = Math.ceil(input.marketWindowMinutes / intervalMinutes);
    if (runsPerDay <= budget) return { budget, intervalMinutes, runsPerDay, fits: true };
  }
  return { budget, intervalMinutes: null, runsPerDay: null, fits: false };
}

export const QTEX_BRANDING = {
  header: "QTex",
  title: "QTex (Quotex) Signal Dashboard",
  replacements: [
    ["CORTEX", "QTex"],
    ["Cortex Signal Dashboard", "QTex (Quotex) Signal Dashboard"],
    ["reopen Cortex", "reopen QTex"],
    ["Cortex again", "QTex again"],
    ["Cortex shows", "QTex shows"],
    ["existing Cortex engine", "existing QTex engine"],
  ] as const,
  // Slug cortex-signal-dashboard and existing cron ids stay unchanged:
  // renaming ids is an automation change needing separate approval.
  slugUnchanged: "cortex-signal-dashboard",
};

// ---- Preregistered holdout tracker (PROTOCOL.md, frozen 2027-01-02) ----
// Direction rule is the frozen V3 direction, unchanged. Only eligibility
// narrows. This is a prospective test on fresh data; past segment numbers
// were exploratory and are NOT evidence for this tracker.
export const HOLDOUT = {
  name: "qtex-fresh-major-minor-holdout-2027-01-02",
  horizonMinutes: 5,
  maxFeedAgeSec: 15,
  categories: ["Major", "Minor"] as const,
  sessionDubai: { startHour: 12, endHour: 20 }, // Europe + overlap, Mon-Fri
  minIndependentClusters: 100,
  breakeven: 0.556, // at assumed 80% payout; actual payout recorded too
  success: "Wilson 95% lower bound > 0.556 on >=100 independent clusters",
} as const;

export type HoldoutCandidate = {
  pair: string; category: string; direction: "UP" | "DOWN" | "WAIT";
  feedAgeSec: number | null; signalTs: number; tradable: boolean;
  holiday: boolean;
};

export function holdoutEligible(c: HoldoutCandidate): boolean {
  if (!c.tradable || c.holiday || c.direction === "WAIT") return false;
  if (!(HOLDOUT.categories as readonly string[]).includes(c.category)) return false;
  if (c.feedAgeSec === null || c.feedAgeSec > HOLDOUT.maxFeedAgeSec) return false;
  const dubai = new Date(c.signalTs + 4 * 3600_000);
  const day = dubai.getUTCDay(); // 0 Sun .. 6 Sat, Dubai-shifted
  if (day === 0 || day === 6) return false;
  const hour = dubai.getUTCHours();
  return hour >= HOLDOUT.sessionDubai.startHour && hour < HOLDOUT.sessionDubai.endHour;
}

// One outcome per independent cluster: signals whose 5m horizons overlap
// and that share a currency (connected chains included) are one cluster.
// Deterministic representative: earliest signalTs, then pair A-Z.
export function clusterize<T extends { pair: string; signalTs: number }>(rows: T[]): T[][] {
  const sorted = [...rows].sort((a, b) => a.signalTs - b.signalTs || a.pair.localeCompare(b.pair));
  const clusters: T[][] = [];
  for (const row of sorted) {
    const currencies = [row.pair.slice(0, 3), row.pair.slice(3, 6)];
    const hit = clusters.find((cl) =>
      cl.some((r) => Math.abs(r.signalTs - row.signalTs) < HOLDOUT.horizonMinutes * 60_000 &&
        [r.pair.slice(0, 3), r.pair.slice(3, 6)].some((c) => currencies.includes(c))));
    if (hit) hit.push(row); else clusters.push([row]);
  }
  return clusters;
}

export function wilsonLower(wins: number, losses: number): number | null {
  const n = wins + losses;
  if (!n) return null;
  const z = 1.96, p = wins / n;
  const denom = 1 + (z * z) / n;
  const centre = p + (z * z) / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return (centre - margin) / denom;
}

export function holdoutVerdict(wins: number, losses: number) {
  const decided = wins + losses;
  const lower = wilsonLower(wins, losses);
  return {
    decided, wins, losses,
    winRate: decided ? wins / decided : null,
    wilsonLower: lower,
    // No edge claim before 100 independent clusters, whatever the rate.
    edgeProven: decided >= HOLDOUT.minIndependentClusters && lower !== null && lower > HOLDOUT.breakeven,
    status: decided < HOLDOUT.minIndependentClusters
      ? "collecting — inconclusive, no claim"
      : lower !== null && lower > HOLDOUT.breakeven
        ? "success rule met on holdout"
        : "success rule NOT met — hypothesis rejected, no tuning on this sample",
  };
}

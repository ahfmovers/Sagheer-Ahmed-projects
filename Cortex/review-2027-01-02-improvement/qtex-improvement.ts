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
// Union-find over every overlapping shared-currency pair, so a bridging
// row MERGES two existing clusters instead of joining only the first
// match (manager review 8305664666). Deterministic order: rows sorted
// earliest signalTs, then pair A-Z; clusters ordered by first row.
export function clusterize<T extends { pair: string; signalTs: number }>(rows: T[]): T[][] {
  const sorted = [...rows].sort((a, b) => a.signalTs - b.signalTs || a.pair.localeCompare(b.pair));
  const parent = sorted.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };
  const currencies = (pair: string) => [pair.slice(0, 3), pair.slice(3, 6)];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      // Sorted by time: once the gap reaches the horizon, no later row
      // can overlap row i either.
      if (sorted[j].signalTs - sorted[i].signalTs >= HOLDOUT.horizonMinutes * 60_000) break;
      if (currencies(sorted[i].pair).some((c) => currencies(sorted[j].pair).includes(c))) union(i, j);
    }
  }
  const byRoot = new Map<number, T[]>();
  sorted.forEach((row, i) => {
    const root = find(i);
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root)!.push(row);
  });
  return [...byRoot.entries()].sort((a, b) => a[0] - b[0]).map(([, cl]) => cl);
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

// ---- Payout validation (manager review 8305664666) ----
// Actual payout is recorded per settled outcome as profit percent of
// stake (80 = win pays +0.80 per 1 risked, loss costs -1, draw refunds).
// A decided outcome with missing/invalid payout cannot support a claim:
// expectancy is unavailable, never imputed from the 80% assumption.
export type SettledOutcome = {
  pair: string; signalTs: number;
  outcome: "WIN" | "LOSS" | "DRAW" | "UNRESOLVED";
  payoutPct?: number | null;
};

export function validPayoutPct(p: unknown): p is number {
  return typeof p === "number" && Number.isFinite(p) && p > 0 && p <= 100;
}

// Breakeven win rate a given payout demands: p/(1+p) with p as fraction.
export function breakevenForPayout(payoutPct: number): number {
  const p = payoutPct / 100;
  return 1 / (1 + p);
}

// Verdict gates on INDEPENDENT DECIDED CLUSTERS, never raw decided rows.
// Exactly one deterministic representative per cluster (earliest, then
// pair A-Z) feeds the Wilson calculation. DRAW representatives are
// reported and excluded from decided; UNRESOLVED representatives are
// reported, excluded from decided, and bounded worst-case (counted as
// losses) — the claim must survive that bound too. The required
// threshold is the preregistered 55.6% OR the higher breakeven implied
// by the lowest actual payout among decided representatives, whichever
// is stricter, so a low-payout sample cannot pass on the 80% assumption.
export function holdoutVerdict(rows: SettledOutcome[]) {
  const clusters = clusterize(rows);
  const reps = clusters.map((cl) => cl[0]);
  const wins = reps.filter((r) => r.outcome === "WIN").length;
  const losses = reps.filter((r) => r.outcome === "LOSS").length;
  const draws = reps.filter((r) => r.outcome === "DRAW").length;
  const unresolved = reps.filter((r) => r.outcome === "UNRESOLVED").length;
  const decidedClusters = wins + losses;
  const decidedReps = reps.filter((r) => r.outcome === "WIN" || r.outcome === "LOSS");
  const invalidPayoutClusters = decidedReps.filter((r) => !validPayoutPct(r.payoutPct)).length;
  const invalidPayoutRows = rows.filter(
    (r) => (r.outcome === "WIN" || r.outcome === "LOSS") && !validPayoutPct(r.payoutPct)).length;
  const payouts = decidedReps.map((r) => r.payoutPct).filter(validPayoutPct);
  const minPayoutPct = payouts.length ? Math.min(...payouts) : null;
  const requiredBreakeven = Math.max(
    HOLDOUT.breakeven,
    minPayoutPct === null ? HOLDOUT.breakeven : breakevenForPayout(minPayoutPct));
  const lower = wilsonLower(wins, losses);
  const worstCaseLower = wilsonLower(wins, losses + unresolved);
  // Actual-payout expectancy per unit stake over decided representatives;
  // null (unavailable) if any decided representative lacks valid payout.
  const expectancyActual = decidedClusters && invalidPayoutClusters === 0
    ? decidedReps.reduce((sum, r) => sum + (r.outcome === "WIN" ? r.payoutPct! / 100 : -1), 0) / decidedClusters
    : null;
  const enough = decidedClusters >= HOLDOUT.minIndependentClusters;
  const edgeProven = enough && invalidPayoutClusters === 0 &&
    lower !== null && lower > requiredBreakeven &&
    worstCaseLower !== null && worstCaseLower > requiredBreakeven &&
    expectancyActual !== null && expectancyActual > 0;
  return {
    rawRows: rows.length,
    totalClusters: clusters.length,
    decidedClusters, wins, losses, draws, unresolved,
    winRate: decidedClusters ? wins / decidedClusters : null,
    wilsonLower: lower,
    worstCaseWilsonLower: worstCaseLower,
    invalidPayoutClusters, invalidPayoutRows,
    minPayoutPct, requiredBreakeven, expectancyActual,
    edgeProven,
    status: !enough
      ? "collecting — inconclusive, no claim"
      : invalidPayoutClusters > 0
        ? "payout data invalid/missing on decided clusters — no claim, expectancy unavailable"
        : edgeProven
          ? "success rule met on holdout"
          : "success rule NOT met — hypothesis rejected, no tuning on this sample",
  };
}

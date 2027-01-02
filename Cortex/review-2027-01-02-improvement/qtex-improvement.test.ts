import { describe, expect, test } from "bun:test";
import {
  canRefreshScan, shouldRefreshScanV2, planCadence, QTEX_BRANDING,
  holdoutEligible, clusterize, wilsonLower, holdoutVerdict,
  validPayoutPct, breakevenForPayout, type SettledOutcome,
} from "./qtex-improvement";

const owner = { isOwner: true, isScheduledService: false };
const scheduled = { isOwner: false, isScheduledService: true };
const anonymous = { isOwner: false, isScheduledService: false };

describe("scan refresh identity (the defect fix)", () => {
  test("scheduled service can refresh stale cache — previously impossible", () => {
    expect(shouldRefreshScanV2({ now: 100_000, cacheFetchedAt: 0, cacheMs: 20_000, identity: scheduled, force: false, settlementDue: false })).toBe(true);
  });
  test("anonymous never writes, even forced or settlement due", () => {
    expect(canRefreshScan(anonymous)).toBe(false);
    expect(shouldRefreshScanV2({ now: 100_000, cacheFetchedAt: null, cacheMs: 20_000, identity: anonymous, force: true, settlementDue: true })).toBe(false);
  });
  test("owner refresh unchanged; fresh cache not refreshed without force", () => {
    expect(shouldRefreshScanV2({ now: 10_000, cacheFetchedAt: 0, cacheMs: 20_000, identity: owner, force: false, settlementDue: false })).toBe(false);
    expect(shouldRefreshScanV2({ now: 10_000, cacheFetchedAt: 0, cacheMs: 20_000, identity: owner, force: true, settlementDue: false })).toBe(true);
  });
  test("settlement due refreshes for scheduled service", () => {
    expect(shouldRefreshScanV2({ now: 10_000, cacheFetchedAt: 0, cacheMs: 20_000, identity: scheduled, force: false, settlementDue: true })).toBe(true);
  });
});

describe("cadence within quota", () => {
  test("200 cap, 172 other, 19h window -> 45m, 26 runs/day, fits", () => {
    const p = planCadence({ capPerDay: 200, otherJobsPerDay: 172, marketWindowMinutes: 19 * 60 });
    expect(p).toEqual({ budget: 28, intervalMinutes: 45, runsPerDay: 26, fits: true });
  });
  test("no budget -> honestly does not fit, no bypass", () => {
    expect(planCadence({ capPerDay: 200, otherJobsPerDay: 200, marketWindowMinutes: 1140 }).fits).toBe(false);
  });
});

describe("branding", () => {
  test("QTex header/title, slug unchanged", () => {
    expect(QTEX_BRANDING.header).toBe("QTex");
    expect(QTEX_BRANDING.title).toContain("QTex (Quotex)");
    expect(QTEX_BRANDING.slugUnchanged).toBe("cortex-signal-dashboard");
  });
});

const mon13Dubai = Date.UTC(2027, 0, 4, 9, 0); // Mon 13:00 Dubai
const base = { pair: "EURUSD", category: "Major", direction: "UP" as const, feedAgeSec: 10, signalTs: mon13Dubai, tradable: true, holiday: false };

describe("holdout eligibility (frozen protocol)", () => {
  test("fresh major in session eligible", () => expect(holdoutEligible(base)).toBe(true));
  test("stale feed, exotic, WAIT, holiday, weekend, off-session rejected", () => {
    expect(holdoutEligible({ ...base, feedAgeSec: 16 })).toBe(false);
    expect(holdoutEligible({ ...base, feedAgeSec: null })).toBe(false);
    expect(holdoutEligible({ ...base, category: "Exotic" })).toBe(false);
    expect(holdoutEligible({ ...base, direction: "WAIT" })).toBe(false);
    expect(holdoutEligible({ ...base, holiday: true })).toBe(false);
    expect(holdoutEligible({ ...base, signalTs: Date.UTC(2027, 0, 2, 9, 0) })).toBe(false); // Sat
    expect(holdoutEligible({ ...base, signalTs: Date.UTC(2027, 0, 4, 4, 0) })).toBe(false); // 08:00 Dubai
  });
});

// Independent settled rows: same pair spaced 10m apart never overlaps.
const settled = (wins: number, losses: number, payoutPct: number | null = 80): SettledOutcome[] => [
  ...Array.from({ length: wins }, (_, i) => ({ pair: "EURUSD", signalTs: i * 600_000, outcome: "WIN" as const, payoutPct })),
  ...Array.from({ length: losses }, (_, i) => ({ pair: "EURUSD", signalTs: (wins + i) * 600_000, outcome: "LOSS" as const, payoutPct })),
];

describe("cluster dedupe + verdict", () => {
  test("shared-currency overlapping signals are one cluster", () => {
    const rows = [
      { pair: "EURUSD", signalTs: 0 }, { pair: "GBPUSD", signalTs: 60_000 },
      { pair: "AUDNZD", signalTs: 60_000 }, { pair: "EURUSD", signalTs: 600_000 },
    ];
    expect(clusterize(rows).map((c) => c.length)).toEqual([2, 1, 1]);
  });
  test("REGRESSION 8305664666: bridging row merges two existing clusters", () => {
    // EURUSD and GBPJPY share nothing (two clusters); EURGBP overlaps
    // both and shares a currency with each, so all three are ONE
    // connected cluster. First-match-only clustering split this.
    const rows = [
      { pair: "EURUSD", signalTs: 0 }, { pair: "GBPJPY", signalTs: 0 },
      { pair: "EURGBP", signalTs: 60_000 },
    ];
    const clusters = clusterize(rows);
    expect(clusters.length).toBe(1);
    expect(clusters[0].length).toBe(3);
  });
  test("transitive chain merges even when ends do not overlap", () => {
    const rows = [
      { pair: "EURUSD", signalTs: 0 }, { pair: "GBPUSD", signalTs: 240_000 },
      { pair: "GBPJPY", signalTs: 480_000 },
    ];
    expect(clusterize(rows).length).toBe(1);
  });
  test("verdict gates on decided CLUSTERS, not raw decided rows", () => {
    // 150 raw wins inside 10 overlapping clusters is 10 evidence units.
    const rows: SettledOutcome[] = Array.from({ length: 10 }, (_, c) =>
      Array.from({ length: 15 }, (_, i) => ({
        pair: "EURUSD", signalTs: c * 600_000 + i * 1_000,
        outcome: "WIN" as const, payoutPct: 80,
      }))).flat();
    const v = holdoutVerdict(rows);
    expect(v.rawRows).toBe(150);
    expect(v.decidedClusters).toBe(10);
    expect(v.edgeProven).toBe(false);
    expect(v.status).toContain("inconclusive");
  });
  test("one deterministic representative per cluster feeds Wilson", () => {
    // Earliest row of the cluster is a LOSS; later wins in the same
    // cluster must not outvote it.
    const rows: SettledOutcome[] = [
      { pair: "EURUSD", signalTs: 0, outcome: "LOSS", payoutPct: 80 },
      { pair: "GBPUSD", signalTs: 60_000, outcome: "WIN", payoutPct: 80 },
      { pair: "EURGBP", signalTs: 120_000, outcome: "WIN", payoutPct: 80 },
    ];
    const v = holdoutVerdict(rows);
    expect(v.totalClusters).toBe(1);
    expect(v.wins).toBe(0);
    expect(v.losses).toBe(1);
  });
  test("draws and unresolved representatives explicit, excluded from decided", () => {
    const rows: SettledOutcome[] = [
      ...settled(70, 30),
      { pair: "EURUSD", signalTs: 100 * 600_000, outcome: "DRAW", payoutPct: 80 },
      { pair: "EURUSD", signalTs: 101 * 600_000, outcome: "UNRESOLVED", payoutPct: null },
    ];
    const v = holdoutVerdict(rows);
    expect(v.draws).toBe(1);
    expect(v.unresolved).toBe(1);
    expect(v.decidedClusters).toBe(100);
    expect(v.worstCaseWilsonLower).not.toBeNull();
  });
  test("unresolved worst-case bound can block the claim", () => {
    const rows: SettledOutcome[] = [
      ...settled(70, 30),
      ...Array.from({ length: 40 }, (_, i) => ({
        pair: "EURUSD", signalTs: (100 + i) * 600_000,
        outcome: "UNRESOLVED" as const, payoutPct: null,
      })),
    ];
    expect(holdoutVerdict(rows).edgeProven).toBe(false);
  });
  test("no edge claim under 100 clusters even at 90%", () => {
    const v = holdoutVerdict(settled(45, 5));
    expect(v.edgeProven).toBe(false);
    expect(v.status).toContain("inconclusive");
  });
  test("52.2%-style result at scale does not prove edge", () => {
    expect(holdoutVerdict(settled(522, 478)).edgeProven).toBe(false);
    expect(wilsonLower(522, 478)!).toBeLessThan(0.556);
  });
  test("genuinely strong holdout would pass the frozen rule", () => {
    expect(holdoutVerdict(settled(70, 30)).edgeProven).toBe(true);
    expect(holdoutVerdict(settled(60, 40)).edgeProven).toBe(false); // lower bound below breakeven
  });
});

describe("payout validation per settled outcome", () => {
  test("valid payout is finite, >0, <=100", () => {
    expect(validPayoutPct(80)).toBe(true);
    for (const bad of [null, undefined, 0, -5, 101, NaN, Infinity, "80"]) {
      expect(validPayoutPct(bad)).toBe(false);
    }
    expect(breakevenForPayout(80)).toBeCloseTo(0.5556, 4);
    expect(breakevenForPayout(50)).toBeCloseTo(0.6667, 4);
  });
  test("missing payout on decided clusters blocks claim, expectancy unavailable", () => {
    const v = holdoutVerdict(settled(70, 30, null));
    expect(v.invalidPayoutClusters).toBe(100);
    expect(v.expectancyActual).toBeNull();
    expect(v.edgeProven).toBe(false);
    expect(v.status).toContain("payout");
  });
  test("low actual payout raises required breakeven above 55.6%", () => {
    // 70/30 passes at 80% payout but 50% payout demands 66.7% breakeven.
    const v = holdoutVerdict(settled(70, 30, 50));
    expect(v.minPayoutPct).toBe(50);
    expect(v.requiredBreakeven).toBeCloseTo(0.6667, 4);
    expect(v.edgeProven).toBe(false);
  });
  test("actual-payout expectancy computed, not assumed 80%", () => {
    const v = holdoutVerdict(settled(70, 30, 80));
    expect(v.expectancyActual).toBeCloseTo((70 * 0.8 - 30) / 100, 10);
    expect(holdoutVerdict(settled(70, 30, 20)).expectancyActual).toBeCloseTo(-0.16, 10);
  });
});

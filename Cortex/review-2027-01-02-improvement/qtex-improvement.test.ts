import { describe, expect, test } from "bun:test";
import {
  canRefreshScan, shouldRefreshScanV2, planCadence, QTEX_BRANDING,
  holdoutEligible, clusterize, wilsonLower, holdoutVerdict,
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

describe("cluster dedupe + verdict", () => {
  test("shared-currency overlapping signals are one cluster", () => {
    const rows = [
      { pair: "EURUSD", signalTs: 0 }, { pair: "GBPUSD", signalTs: 60_000 },
      { pair: "AUDNZD", signalTs: 60_000 }, { pair: "EURUSD", signalTs: 600_000 },
    ];
    expect(clusterize(rows).map((c) => c.length)).toEqual([2, 1, 1]);
  });
  test("no edge claim under 100 clusters even at 90%", () => {
    const v = holdoutVerdict(45, 5);
    expect(v.edgeProven).toBe(false);
    expect(v.status).toContain("inconclusive");
  });
  test("52.2%-style result at scale does not prove edge", () => {
    expect(holdoutVerdict(522, 478).edgeProven).toBe(false);
    expect(wilsonLower(522, 478)!).toBeLessThan(0.556);
  });
  test("genuinely strong holdout would pass the frozen rule", () => {
    expect(holdoutVerdict(70, 30).edgeProven).toBe(true);
    expect(holdoutVerdict(60, 40).edgeProven).toBe(false); // lower bound below breakeven
  });
});

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Regression (2026-12-28, GitHub Issue #11 manager comment 8148242005):
// desktop audit clipped the first CandleChart time-axis label ('06:50:00',
// start-anchored at x=0) by 5px; mobile was clean. Presentation only —
// V3/V4 frozen, paper/demo NOT APPROVED. This test proves every chart
// time/price label's estimated glyph extent stays inside the viewBox,
// using the geometry constants parsed from the shipped source (so a
// future edit that moves a label back to an edge fails here).

const app = readFileSync(new URL("../client/src/App.tsx", import.meta.url), "utf8");

// Isolate the CandleChart component so constants/labels are chart-scoped.
const chartStart = app.indexOf("function CandleChart");
const chartEnd = app.indexOf("export function App()");
expect(chartStart).toBeGreaterThan(-1);
expect(chartEnd).toBeGreaterThan(chartStart);
const chart = app.slice(chartStart, chartEnd);

const num = (name: string): number => {
  const m = chart.match(new RegExp(`\\b${name} = ([0-9]+(?:\\.[0-9]+)?)`));
  if (!m) throw new Error(`chart constant ${name} not found in App.tsx`);
  return Number(m[1]);
};

const W = num("W");
const H = num("H");
const padR = num("padR");
const padT = num("padT");
const padB = num("padB");
const labelInset = num("labelInset");

// Axis labels: fontSize 19 ui-monospace. Monospace advance for the named
// stacks (SF Mono / Menlo / Consolas) is <= 0.6em, so 0.6em/char is the
// conservative glyph-width estimate.
const fontSizes = [...chart.matchAll(/fontSize="([0-9]+)"/g)].map((m) => Number(m[1]));
const fontSize = Math.max(...fontSizes);
const charW = 0.6 * fontSize;
// fmtTime -> "HH:MM:SS" (8 chars). fmtPrice worst case in the FX catalog:
// e.g. USDIDR ~16000.123 (9 chars at toFixed(3)).
const timeLabelW = 8 * charW;
const priceLabelW = 9 * charW;

describe("CandleChart SVG label clipping (desktop 5px clip regression)", () => {
  test("viewBox and label geometry are the shipped constants", () => {
    expect(chart).toContain("viewBox={`0 0 ${W} ${H}`}");
    expect(fontSizes.length).toBe(2); // price labels + time labels only
    expect(fontSize).toBe(19);
    // Inset must clear the observed 5px desktop overflow even before
    // viewBox-to-screen scaling (>= 1x on desktop).
    expect(labelInset).toBeGreaterThanOrEqual(6);
  });

  test("first time label is inset, not start-anchored at x=0", () => {
    expect(chart).toContain("i === 0 ? labelInset :");
    expect(chart).not.toContain("i === 0 ? 0 :");
    const left = labelInset;
    const right = left + timeLabelW;
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(W);
  });

  test("middle and last time labels stay inside the viewBox for any candle count", () => {
    for (let n = 3; n <= 240; n++) {
      const step = (W - padR) / n;
      // Middle tick: middle-anchored at floor(n/2) * step.
      const midX = Math.floor(n / 2) * step;
      expect(midX - timeLabelW / 2).toBeGreaterThan(0);
      expect(midX + timeLabelW / 2).toBeLessThan(W);
      // Last tick: end-anchored at W - padR.
      const lastX = W - padR;
      expect(lastX - timeLabelW).toBeGreaterThan(0);
      expect(lastX).toBeLessThan(W);
    }
    expect(chart).toContain('i === candles.length - 1 ? "end" : "middle"');
  });

  test("price labels fit the right gutter inside the viewBox", () => {
    expect(chart).toContain("x={W - padR + 6}");
    const left = W - padR + 6;
    const right = left + priceLabelW;
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(W);
  });

  test("label baselines keep glyphs inside the viewBox vertically", () => {
    // Price labels: baseline y(t)+7; top tick at padT, bottom at H-padB.
    // Cap height/ascent <= 0.8em; digits/decimal point have no descender
    // beyond ~0.25em allowance used here.
    const ascent = 0.8 * fontSize;
    const descent = 0.25 * fontSize;
    expect(padT + 7 - ascent).toBeGreaterThan(0);
    expect(H - padB + 7 + descent).toBeLessThan(H);
    // Time labels: baseline H-8.
    expect(chart).toContain("y={H - 8}");
    expect(H - 8 - ascent).toBeGreaterThan(0);
    expect(H - 8 + descent).toBeLessThanOrEqual(H);
  });
});

# Cortex evidence — 186 tests + chart label-clipping fix (comment 8152132266, 2026-12-28)

Paper/demo NOT APPROVED. V3/V4 frozen. This pack is evidence only:
no production/strategy change, no deploy/merge/spend/real trades, no
GitHub post (parent posts). Prior evidence read:
`../cortex-8148242005/` (REPORT.md + fresh-scan-5m.json + MANIFEST.sha256),
which recorded the desktop 5px first-label clip context via the new test
header (manager comment 8148242005) and the stale-pair scan; this pack
does not redo that scan or the first-20 settlement export.

## Contents

| File | What it is |
|---|---|
| `README.md` | This file |
| `test-output.txt` | Raw stdout+stderr of the full test run below, with command/cwd/version/timestamps/exit code header+footer |
| `chart-fix.diff` | Reconstructed unified diff of the chart fix (see caveat) |
| `chart-label-clipping.test.ts` | Verbatim copy of the new regression test |
| `CandleChart-App.tsx.excerpt.txt` | Verbatim `client/src/App.tsx` lines 53–102 (whole CandleChart) |
| `source-hashes.sha256` | sha256 of current App.tsx, server actions, index.html, package.json, all 13 test files |
| `MANIFEST.sha256` | sha256 of the files in this pack (excluding `sample/`, see note) |

Note: `sample/` in this folder is separate concurrent evidence (ECB/
Frankfurter sample comparison) written by parallel work; it is not part
of this pack and is excluded from `MANIFEST.sha256`.

## Test run — 186 pass / 0 fail

Command (from `~/workspace/ts-spaces/cortex-signal-dashboard`):

```
bun test tests/
```

Run 2026-12-28T13:44:08Z (17:44 Dubai), bun 1.4.4, exit code 0.
Raw result line: `186 pass / 0 fail / 1798 expect() calls / Ran 186
tests across 13 files. [366.00ms]`. Full raw output: `test-output.txt`
(186 `(pass)` lines, counted).

Per-file pass counts (sum = 186):

| Tests | File |
|---:|---|
| 5 | tests/chart-label-clipping.test.ts |
| 13 | tests/exit-source.test.ts |
| 3 | tests/export-row-count.test.ts |
| 8 | tests/feed-fallback.test.ts |
| 15 | tests/market-audit.test.ts |
| 22 | tests/regression-2026-12-26.test.ts |
| 37 | tests/regression-timestamps-status.test.ts |
| 14 | tests/settlement-reliability.test.ts |
| 7 | tests/shadow-strong.test.ts |
| 15 | tests/shadow-v4.test.ts |
| 19 | tests/shadow-v5.test.ts |
| 17 | tests/shadow-v6.test.ts |
| 11 | tests/ui-accessibility.test.ts |

Reproduce: `cd ~/workspace/ts-spaces/cortex-signal-dashboard && bun test tests/`
(tests import only `bun:test`, `node:fs`, and `../server/src/actions`
`__test` helpers; no app.db access was made by this pack).

## Chart fix

Defect (per test header + in-source comment): desktop audit clipped the
first CandleChart time-axis label (`06:50:00`, start-anchored at x=0) by
5px; mobile was clean.

Fix, presentation only, 2 files:

1. `client/src/App.tsx` — added `const labelInset = 8;` (with comment)
   and changed the first time-tick x from `i === 0 ? 0 :` to
   `i === 0 ? labelInset :`. Nothing else in CandleChart changed:
   viewBox `0 0 720 300`, padR 118 / padT 12 / padB 30, fontSize 19
   axis labels, price labels at x=608, time baseline y=H-8.
2. `tests/chart-label-clipping.test.ts` — new, 100 lines, 5 tests.
   Parses the geometry constants from shipped App.tsx (so moving a
   label back to an edge fails the suite) and asserts glyph extents
   stay inside the viewBox: labelInset ≥ 6; first label [8, 99.2];
   middle/last labels inside for candle counts 3–240; price labels
   right edge ≤ 710.6 < 720 (9-char worst case, 0.6em/char at 19px);
   vertical baselines inside height 300.

Caveat: the dashboard tree has no `.git`, so `chart-fix.diff` is a
reconstruction from the test header's description of the old code plus
the current source excerpt — not `git diff` output. The pre-fix line
(`i === 0 ? 0 :`) is quoted in the test itself
(`expect(chart).not.toContain("i === 0 ? 0 :")`).

Current-source hashes (full list in `source-hashes.sha256`):

- `client/src/App.tsx` (133548 bytes):
  `8b2eac281c8427b9f6cf80ef00a43f770849d26264448b7ca315450befbe8e8a`
- `tests/chart-label-clipping.test.ts` (4243 bytes):
  `62b368a16244ead7695299b492d7f0ffe1e5922e2f1b6ff199e9521a6acef3b8`
- `server/src/actions.ts` (177634 bytes, strategy/server — untouched by
  the chart fix; hash recorded for reference only, no baseline claimed):
  `e0bb68db667f972ea0ab4a22ef1911385bfa4113f93d7c3d6e964723a52a7e39`

File mtimes at inspection (UTC): App.tsx 2026-12-28 11:15:15,
chart-label-clipping.test.ts 2026-12-28 11:15:35,
ui-accessibility.test.ts 2026-12-28 06:24:00, all other test files
2026-12-24…26. Latest audit capture on disk:
`audits/2026-12-28T11-16-41Z-011416571` (`audits/latest` symlink),
i.e. after the 11:15 fix.

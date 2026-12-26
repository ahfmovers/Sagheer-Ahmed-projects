# Cortex reviewer access + artifact refs — manager 8088349764
Paper/demo NOT APPROVED. No merge/deploy/spend/real-money trades. No edge claimed. First-20 post-fix 0/20 (market closed), exit provenance not yet exercised on a genuinely post-fix settlement.

## Exact owner action to grant reviewer access (without publishing workspace)
Owner only — Muse cannot mint/grant this:
1. Open Quotex Signal Dashboard (slug cortex-signal-dashboard, live v15) in Muse app.
2. Tap the artifact menu (⋯) > Invite collaborators. Do NOT use Share link / public link.
3. Invite the named reviewer with View (read-only) permission; confirm.
4. Send the resulting invite/link to the reviewer / post it on Issue #11, or tell Muse it is granted so Muse posts refs.
Current verified state 2026-12-26: share.people=[], public_link.url=null, no build running, live v15.

## Artifact / source / test references
- Artifact: slug cortex-signal-dashboard, display Quotex Signal Dashboard, live v15, card web-artifact-build-completed-909bc28c-2968-4896-9cfa-58ce4e31975d
- Source evidence commits: 4419bef6fb5534da50e3c3eebd2da66058729361 (Cortex/evidence-2026-12-25-8060723583/ source+raw tests), 2f4407254038a343a1dbcdcf6d74bb85da8dbd22 (settlement reliability), c6efd56eac922ca07ce25745cf6ff1ea01a7f4ee (exit provenance)
- Tests rerun 2026-12-26: bun test tests/ = 170 pass / 0 fail / 781 expect() / 11 files, exit 0

## Screenshots prepared (local, hashes; PNG binary cannot be pushed via GitHub connector UTF-8 snapshot)
- 01-mobile-390-signals-2026-12-25-audit.png sha256 111baa41ff30f931c513d3ab809096df9026a7ec2b5f0e87a0e9061325db96ab
- 02-desktop-1440-signals-2026-12-25-audit.png sha256 7089e996c4808b55ad5efa10a6085b39b56eea78a37ccba65e3ae37e52184cd6
- 03-mobile-annotated-coverage-wall-hero-below-fold.png sha256 d37e211d6a87163ea7dd855972c4ad6fe403a1c1eb9373a9fb758ee4f6784aca
- 04-desktop-annotated-coverage-wall-and-chart.png sha256 d5736cc7d95b8b0d1c2846362c4288fc4e705701192d885444f59482a10af37c
Audit notes: AUDIT-2026-12-26.md sha256 9e1786d4b36e97010af6242cf261ae7749735de26b0b2669daaac99813111a84 (guest Signals only; Admin/owner untested)

## Reproducible reviewer test path (once View access granted)
1. Open invited Quotex Signal Dashboard; confirm PAPER/DEMO ONLY / NOT APPROVED banner, Dubai+UTC clocks ticking, horizon default 5m.
2. Signals: while market closed expect 188 pairs, UP 0 / DOWN 0 / WAIT 188, coverage buckets sum to 188, stale/holiday/closed = WAIT, source age + market status shown.
3. Search EUR/USD, open pair: chart, feed time/age, WAIT reason; no direction on stale/closed data.
4. Switch horizon 1/5/15/30/60m: totals reconcile, no blank/flash to direction.
5. Login/Admin as guest/reviewer: Admin must stay owner-locked; export buttons must not leak owner data.
6. After market reopening only: first-20 capture — V3 signal_ts >= 2026-12-25T16:45:00Z, OPEN_FRESH, exit_source + exit_deviation_sec present per row; report unresolved rate. Until then 0/20.
7. Source/tests: check commits above; run bun test tests/ in source snapshot, expect 170 pass / 0 fail.

# Manager 8071368699 — exit provenance + historical weakness (paper NOT APPROVED)

Source fixes present in live dashboard source (copied here): exit_source + exit_deviation_sec persisted on all 6 tables (migration 0010, no backfill; historical null=unknown), regular_quote@host vs completed bar-close proxy distinguished, none on UNRESOLVED, deviation=(exit_feed_ts-eval_ts)/1000, exports/bundle carry both, duplicate settlement SKIP idempotent, missing quote UNRESOLVED. Tests: 111 pass / 0 fail (TEST-OUTPUT.txt).

Historical development data (export 2026-12-25T05:14Z, 1960 rows; V3-only 1116: 446W/392L/189D/84U, win 53.2%, expectancy80 -0.042, unresolved 7.5%, coverage: holiday period, nominal CI includes breakeven 55.6%):
- Identical-window matched: vs shadow-strong V3 53.6% exp -0.029 vs 51.2% -0.068; vs V4 53.7% -0.027 vs 42.5% -0.207; vs V5 55.4% -0.002 vs 46.5% -0.137; vs V6 56.0% +0.006 vs 46.7% -0.141. All other cohorts worse; V6-window V3 subset is window selection, not edge.
- Weakness segments (exploratory, confounded, no candidate adopted): exit deviation <0s 50.7% exp -0.087 (n337 decided) vs 30-60s 54.7% -0.015; feed age <=5s 51.2% -0.079 vs 15-30s 56.6% +0.019 — counterintuitive, likely regime/holiday confounding + dependence; score always |3| (non-discriminating). No cherry-pick, no new candidate, V3 frozen, V4 frozen.
- Costs: expectancy at assumed 80% payout shown; actual Quotex payout/OTC not verified, proxy exits not broker-exact.

Next checkpoint: first 20 genuinely post-fix market-open settlements with exit_source+deviation per row after reopening; prospective frozen-V3 validation. Blocker: market closed (Christmas), reviewer preview owner action. No promise, no deployment/merge/spend/real-money.

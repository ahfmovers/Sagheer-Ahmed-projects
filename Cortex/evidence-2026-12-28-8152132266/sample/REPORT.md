# FX freshness/coverage sample — permitted no-key endpoints vs Yahoo stale scan

Generated: 2026-12-28T13:44:54.794687Z (Dubai fetch afternoon 2026-12-28). Scope: Small permitted zero-cost sample only; no signup/key/spend, no production change, no scraping bypass. One request per endpoint in this run (plus one earlier probe of 3 JSON endpoints).

Yahoo baseline: scan 2026-12-28T11:14:36.453000Z, catalog 188, coverage {'stale': 117, 'fresh': 71}, statuses {'OPEN_STALE_FEED_FAILURE_SUSPECT': 117, 'OPEN_FRESH': 70, 'INCOMPLETE_CANDLES': 1}.

## Verdict

No fresh (intraday/5m/<=60s) no-key feed found among permitted endpoints sampled. All are daily reference rates: ECB/Frankfurter-ECB value date 2026-12-24 at fetch; Frankfurter v2 blended catalog currencies dated 2026-12-28 but date-only, no intraday timestamp, blended/carry-forward; ExchangeRate-API open last update 2026-12-28 00:02:31 UTC (~13.7h old at fetch), next update ~24h later. None can supply 5m candles or prove <=60s freshness, so none can un-stale Cortex pairs. Coverage via cross-rates is broad for blended/open (incl. PEN/INR/ZAR/TWD if present) but daily-only; ECB-only misses PEN/TWD/PKR/BDT/COP/EGP/MAD/SAR/AED-type exotics (see missing lists).

## Sources

| Source | Fetched (UTC) | Value date(s) for catalog currencies | Currencies returned | Catalog currencies | Catalog pairs derivable via cross | Missing catalog currencies |
|---|---|---|---:|---:|---:|---|
| frankfurter_v2_blended `https://api.frankfurter.dev/v2/rates?base=USD` | 2026-12-28T13:44:51.315829Z | 2026-12-28 | 200 | 37/37 | 188/188 | none |
| frankfurter_v2_ecb `https://api.frankfurter.dev/v2/rates?base=USD&providers=ecb` | 2026-12-28T13:44:52.014438Z | 2026-12-24 | 30 | 28/37 | 145/188 | AED, BDT, COP, EGP, MAD, PEN, PKR, SAR, TWD |
| ecb_direct_xml `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml` | 2026-12-28T13:44:53.832519Z | 2026-12-24 | 30 | 28/37 | 145/188 | AED, BDT, COP, EGP, MAD, PEN, PKR, SAR, TWD |
| exchangerate_api_open `https://open.er-api.com/v6/latest/USD` | 2026-12-28T13:44:54.794289Z | 2026-12-28 | 166 | 37/37 | 188/188 | none |

ExchangeRate-API open explicit timestamps: last Mon, 28 Dec 2026 00:02:31 +0000, age at fetch 49343.8s, next Tue, 29 Dec 2026 00:23:41 +0000. Attribution required; full table not stored (no redistribution).

## Sample pairs

| Pair | Yahoo price / feed / age at scan / status | Frankfurter v2 blended (eff. date) | Frankfurter ECB (eff. date) | ECB direct (eff. date) | ER-API open (eff. date) |
|---|---|---|---|---|---|
| EURUSD | 1.0685 / 2026-12-28T11:13:42Z / 60.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 1.06940434 (2026-12-28, 0d cal.) | 1.06949584 (2026-12-24, 4d cal.) | 1.0695 (2026-12-24, 4d cal.) | 1.06982651 (2026-12-28, 0d cal.) |
| GBPUSD | 1.2775 / 2026-12-28T11:13:42Z / 60.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 1.27833101 (2026-12-28, 0d cal.) | 1.27749815 (2026-12-24, 4d cal.) | 1.27750305 (2026-12-24, 4d cal.) | 1.27876257 (2026-12-28, 0d cal.) |
| USDJPY | 162.726 / 2026-12-28T11:14:39Z / 3.2s / OPEN_FRESH | 162.13 (2026-12-28, 0d cal.) | 161.95 (2026-12-24, 4d cal.) | 161.9541842 (2026-12-24, 4d cal.) | 161.920312 (2026-12-28, 0d cal.) |
| AUDUSD | 0.6502 / 2026-12-28T11:13:42Z / 60.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 0.65082981 (2026-12-28, 0d cal.) | 0.65167807 (2026-12-24, 4d cal.) | 0.65165732 (2026-12-24, 4d cal.) | 0.6510014 (2026-12-28, 0d cal.) |
| USDINR | 93.495 / 2026-12-28T10:04:56Z / 4186.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 92.92 (2026-12-28, 0d cal.) | 92.89 (2026-12-24, 4d cal.) | 92.89434315 (2026-12-24, 4d cal.) | 92.997585 (2026-12-28, 0d cal.) |
| USDPEN | 3.4866 / 2026-12-28T05:47:02Z / 19660.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 3.4897 (2026-12-28, 0d cal.) | — missing — | — missing — | 3.491443 (2026-12-28, 0d cal.) |
| AUDZAR | 11.6181 / 2026-12-28T11:10:42Z / 240.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 11.55287992 (2026-12-28, 0d cal.) | 11.56754643 (2026-12-24, 4d cal.) | 11.56720692 (2026-12-24, 4d cal.) | 11.55151862 (2026-12-28, 0d cal.) |
| USDZAR | 17.8778 / 2026-12-28T11:14:40Z / 2.2s / OPEN_FRESH | 17.751 (2026-12-28, 0d cal.) | 17.7504 (2026-12-24, 4d cal.) | 17.75044413 (2026-12-24, 4d cal.) | 17.74423 (2026-12-28, 0d cal.) |
| EURPEN | 3.7276 / 2026-12-28T06:15:45Z / 17937.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 3.73190033 (2026-12-28, 0d cal.) | — missing — | — missing — | 3.73523827 (2026-12-28, 0d cal.) |
| USDTHB | 34.02 / 2026-12-28T11:14:26Z / 16.2s / INCOMPLETE_CANDLES | 34.028 (2026-12-28, 0d cal.) | 33.91 (2026-12-24, 4d cal.) | 33.91023843 (2026-12-24, 4d cal.) | 34.003827 (2026-12-28, 0d cal.) |
| USDTWD | 33.056 / 2026-12-28T11:13:48Z / 54.2s / OPEN_FRESH | 33.048 (2026-12-28, 0d cal.) | — missing — | — missing — | 33.04747 (2026-12-28, 0d cal.) |
| USDKRW | 1339.33 / 2026-12-28T11:14:29Z / 13.2s / OPEN_FRESH | 1337.23 (2026-12-28, 0d cal.) | 1334.75 (2026-12-24, 4d cal.) | 1334.7545582 (2026-12-24, 4d cal.) | 1333.804212 (2026-12-28, 0d cal.) |
| USDMYR | 4.1645 / 2026-12-28T10:08:49Z / 3953.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 4.159 (2026-12-28, 0d cal.) | 4.159 (2026-12-24, 4d cal.) | 4.15904628 (2026-12-24, 4d cal.) | 4.159219 (2026-12-28, 0d cal.) |
| EURIDR | 19702.0 / 2026-12-28T10:35:41Z / 2341.2s / OPEN_STALE_FEED_FAILURE_SUSPECT | 19703.77499733 (2026-12-28, 0d cal.) | 19709.73882912 (2026-12-24, 4d cal.) | 19709.66 (2026-12-24, 4d cal.) | 19726.37706998 (2026-12-28, 0d cal.) |

Price diffs vs Yahoo (different instants, indicative only) are in sample-comparison.json.

## Limitations
- Daily reference/mid rates, no bid/ask, no OHLC/5m candles, no intraday timestamps (Frankfurter/ECB date only).
- ECB publishes ~16:00 CET working days from ~14:10 CET concertation; 25-26 Dec TARGET holidays + weekend explain 24 Dec date on 28 Dec morning/afternoon UTC. ECB discourages transaction use.
- Frankfurter v2 blended = Frankfurter calculation across central banks, each fixing at own local time, 14-day carry-forward in blend; not an official fixing, legs can have different dates.
- ExchangeRate-API open: attribution link required, no redistribution, rate-limited, once-daily; full table intentionally not stored.
- Cross-derived pair (e.g. AUDZAR = USDZAR/USDAUD) is arithmetic from two daily legs, not a traded quote; cannot validate Yahoo intraday price or candle completeness.

## Files
- sample-comparison.json (full sample, ages, diffs)
- frankfurter-v2-blended-usd.json / frankfurter-v2-ecb-usd.json / ecb-eurofxref-daily.xml (raw permitted responses)
- ExchangeRate-API open: metadata + sample extracts only in JSON (attribution: Rates By Exchange Rate API, https://www.exchangerate-api.com)


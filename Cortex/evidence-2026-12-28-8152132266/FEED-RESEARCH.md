# Authorized independent FX feeds — research 2026-12-28 (comment 8152132266)

Paper/demo NOT APPROVED. V3/V4 frozen, WAIT gates unchanged, no production
change, no signup/key/spend in this research. Official provider pages
fetched 2026-12-28 unless marked not verified.

## Bottom line

No documented free feed provides genuinely fresh (e.g. 1-minute)
timestamps for all 117 mostly-exotic stale pairs continuously, with clear
rights to store/display in a paper dashboard. Best $0 hybrid for a
private/internal paper dashboard: Frankfurter daily exotic reference
cross-check (legally clear) + Twelve Data Basic rotating intraday
spot-checks of stalest pairs (internal non-display only) + Massive/Polygon
Currencies Basic end-of-day validation (~1,200 pairs). All-117 fresh every
1–5 min and/or public display requires a paid licence with display/storage
rights confirmed in writing. Cheapest documented intraday exotic route
found: Massive Currencies Starter $49/month individual; business/display
separate. No purchase made or recommended without owner approval.

## Comparison

| Provider | Free quota | Key | Coverage | Freshness | Licence | Fit |
|---|---|---|---|---|---|---|
| Twelve Data https://twelvedata.com/pricing | 8 credits/min, 800/day; WS trial 8 symbols | Yes | 1,300+ fiat pairs incl exotics | Real-time claimed | Basic internal non-display; redistribution separate licence | Best exotic intraday; 117 sweep=117 credits, ≥~15min at 8/min, ~6 sweeps/day max; hourly=2,808/day >800 |
| Alpha Vantage https://www.alphavantage.co/support/#support | 25 req/day | Yes | FX endpoints, pair count not stated; FX intraday premium | Realtime rate 1 pair/req | Personal non-commercial | Cannot cover one 117 sweep |
| Finnhub https://finnhub.io/pricing | 60 calls/min, 30/sec cap; WS 50 symbols | Yes | Broker-specific forex (OANDA/FXCM etc), no exotic count | WS real-time ms; Forex Candles/Rates Premium | Personal use | Possible ≤50-symbol stream if symbols exist; not documented 117 REST feed |
| Tiingo https://www.tiingo.com/blog/forex-api | Starter 50/hr, 1,000/day, 500 symbols/mo, 1GB/mo | Yes | 140+ pairs, likely majors/minors | Real-time bid/ask/mid | Starter evaluation; terms §1.6(a) no persistent/durable storage, transient cache only | Quota ample (multi-ticker) but storage ban + exotic doubt: unsuitable for stored ledger |
| Polygon/Massive https://massive.com/currencies | Currencies Basic 5 calls/min, 2y history, minute aggregates | Yes | ~1,200 pairs | End-of-day only free; real-time Starter $49/mo | Individual use; business separate | EOD exotic validator; 117 at 5/min ~24min/sweep, not intraday-fresh |
| TraderMade https://www.tradermade.com/pricing | No recurring free; trial 1,000 REST req | Trial | 150+ currencies mid; live bid/ask 64+ pairs | Paid minute/live tiers | Internal + signed-in display; public separate | Trial only, not free production |
| OANDA v20 https://help.oanda.com/us/en/faqs/api-user-guide.htm | No general free data quota; 120 REST/sec/IP | Account+token | Account instruments | Real-time stream/candles | Token = account access; display rights not granted on page | Reject as reference feed; security risk |
| Dukascopy https://www.dukascopy.com/swiss/english/marketwatch/historical/ | No documented free API quota on official page | Not established | Not documented on fetched page | Historical | Not verified | Do not use automated without written terms |
| ECB https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml | Free public file, no quota stated | No | 29 currencies vs EUR | Daily; file 2026-12-28 dated 2026-12-24 | Cite ECB, check terms | Daily majors sanity, too narrow/stale |
| Frankfurter https://frankfurter.dev/ | No quotas, abuse rate-limit only | No | 219 currencies, 133 central banks/official | Daily/few-times reference, explicitly not live quotes | Blended free commercial incl paid products, storage encouraged; provider endpoints under provider terms | Best free legal daily exotic cross-reference |
| ExchangeRate-API https://www.exchangerate-api.com/docs/free | Open no-key rate-limited; keyed Free 1,500/mo | Open no | All supported in one base call, count not stated | Once/day, last/next UTC given | Open attribution required, no redistribution | Daily backup; Frankfurter cleaner legally |

Quota math: Twelve Data all-117 every 4h = 702 credits/day (sweep spread
~15min) or ~33 priority pairs hourly = 792/day. Tiingo/Massive/Frankfurter
quota ample, freshness/licence/coverage are blockers. Alpha Vantage and
TraderMade trial fail quota outright.

## Zero-cost sample actually taken (see sample/REPORT.md)

Fetched 2026-12-28 13:44:51–13:44:55 UTC, permitted no-key endpoints only,
one request each in recorded run. Yahoo baseline scan 2026-12-28T11:14:36Z:
188 pairs, 117 stale/71 fresh.

- Frankfurter v2 blended: value date 2026-12-28 (date only), 37/37
  catalog currencies, 188/188 derivable by cross — daily reference, no
  intraday timestamp, cannot prove ≤60s.
- Frankfurter v2 ECB / ECB direct XML: 2026-12-24, 28/37, 145/188;
  missing AED, BDT, COP, EGP, MAD, PEN, PKR, SAR, TWD.
- ExchangeRate-API open: last update 2026-12-28 00:02:31 UTC, age
  ~13.7h at fetch, 37/37, 188/188 derivable; attribution/no-redistribution,
  full table not stored.
- Exotics: USDPEN Yahoo age 19,660.2s stale vs blended 3.4897 (28 Dec),
  ECB missing; USDINR Yahoo 4,186.2s vs blended 92.92 (28 Dec);
  AUDZAR Yahoo 240.2s vs blended cross 11.55287992. Full table in
  sample/REPORT.md + sample-comparison.json.

Verdict: no fresh no-key feed found. Daily mid/reference only, no
bid/ask/OHLC/5m candles. None can un-stale pairs or loosen WAIT.
Cross-derived pairs are arithmetic from daily legs, not traded quotes.

## Recommendation / next checkpoint

Private paper $0: Frankfurter daily labelled "daily reference, not live";
Twelve Data Basic internal rotating probe only if owner approves free
signup/key (not done here); Massive Basic EOD validation if owner approves
signup. Keep STALE⇒WAIT. Do not use Tiingo Starter for stored settlements,
OANDA tokens, or Dukascopy/Stooq scraping without documented rights
(Stooq official bulk page unreadable in fetch, licence unverified).

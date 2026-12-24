import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";

type Dash = ApiResponse<typeof api, "getDashboard">;
type PairRow = Dash["pairs"][number];
type Horizon = 1 | 5 | 15 | 30 | 60;
const HORIZONS: Horizon[] = [1, 5, 15, 30, 60];
const STALE_LIMITS: Record<number, number> = { 1: 30, 5: 60, 15: 120, 30: 180, 60: 300 };
const staleLimit = (h: number) => STALE_LIMITS[h] ?? 30;

const fmtPrice = (p: number | null) =>
  p === null ? "—" : p >= 100 ? p.toFixed(3) : p >= 10 ? p.toFixed(4) : p.toFixed(5);
const pairName = (p: string) => `${p.slice(0, 3)}/${p.slice(3)}`;
const fmtTime = (ts: number | null) =>
  ts === null ? "—" : new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(ts);
const fmtDateTime = (ts: number) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(ts);
const ageLabel = (sec: number | null) =>
  sec === null ? "no feed" : sec < 90 ? `${Math.max(0, Math.round(sec))}s old` : sec < 5400 ? `${Math.round(sec / 60)}m old` : `${(sec / 3600).toFixed(1)}h old`;

function effectiveSignal(row: PairRow, now: number, horizon: number, disconnected: boolean): "UP" | "DOWN" | "WAIT" {
  if (disconnected || row.error || !row.feedTs) return "WAIT";
  if ((now - row.feedTs) / 1000 > staleLimit(horizon)) return "WAIT";
  return row.signal;
}
const sigColor = (s: string) => (s === "UP" ? "var(--green)" : s === "DOWN" ? "var(--red)" : "#a8a29e");
const sigArrow = (s: string) => (s === "UP" ? "▲" : s === "DOWN" ? "▼" : "●");

function beep(up: boolean) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.frequency.value = up ? 880 : 440; osc.type = "sine";
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.36);
  } catch { /* sound is optional */ }
}

function CandleChart({ candles }: { candles: { ts: number; open: number; high: number; low: number; close: number }[] }) {
  if (candles.length === 0) return <p className="py-10 text-center text-sm text-[var(--dim)]">No candles — feed unavailable for this pair right now.</p>;
  const W = 720, H = 260, padR = 74, padT = 10, padB = 22;
  const hi = Math.max(...candles.map((c) => c.high));
  const lo = Math.min(...candles.map((c) => c.low));
  const span = hi - lo || hi * 0.001 || 1;
  const y = (v: number) => padT + ((hi - v) / span) * (H - padT - padB);
  const step = (W - padR) / candles.length;
  const bw = Math.max(2, step * 0.62);
  const ticks = [hi, lo + span * 0.75, lo + span * 0.5, lo + span * 0.25, lo];
  const timeTicks = [0, Math.floor(candles.length / 2), candles.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Candlestick chart">
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={0} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#2a2517" strokeDasharray="3 4" />
          <text x={W - padR + 6} y={y(t) + 4} fill="#9a8f74" fontSize="11" fontFamily="ui-monospace, monospace">{fmtPrice(t)}</text>
        </g>
      ))}
      {candles.map((c, i) => {
        const x = i * step + step / 2;
        const prev = candles[i - 1];
        const up = c.close > c.open || (c.close === c.open && prev !== undefined && c.close >= prev.close);
        const col = up ? "#22c55e" : "#ef4444";
        return (
          <g key={c.ts}>
            <line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={col} strokeWidth="1" />
            <rect x={x - bw / 2} width={bw} y={y(Math.max(c.open, c.close))} height={Math.max(1.5, Math.abs(y(c.open) - y(c.close)))} fill={col} />
          </g>
        );
      })}
      {timeTicks.map((i) => {
        const c = candles[i]; if (!c) return null;
        return <text key={i} x={Math.min(W - padR - 40, i * step)} y={H - 6} fill="#9a8f74" fontSize="11" fontFamily="ui-monospace, monospace">{fmtTime(c.ts)}</text>;
      })}
    </svg>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [horizon, setHorizon] = useState<Horizon>(5);
  const [selected, setSelected] = useState("EURUSD");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All" | "Major" | "Minor" | "Exotic" | "Favorites">("All");
  const [showAll, setShowAll] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"signals" | "admin">("signals");
  const settingsApplied = useRef(false);
  const prevSignal = useRef<string>("WAIT");

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  const dash = useQuery({
    queryKey: ["dashboard", horizon],
    queryFn: () => api.getDashboard({ horizon, force: false }),
    refetchInterval: 20_000,
  });
  const pair = useQuery({
    queryKey: ["pair", selected, horizon],
    queryFn: () => api.getPair({ pair: selected, horizon }),
    refetchInterval: 30_000,
  });
  const admin = useQuery({
    queryKey: ["admin"],
    queryFn: () => api.getAdmin({ limit: 100 }),
    enabled: tab === "admin",
    refetchInterval: tab === "admin" ? 30_000 : false,
  });

  const data = dash.data;
  useEffect(() => {
    if (data && !settingsApplied.current) {
      settingsApplied.current = true;
      if (HORIZONS.includes(data.settings.horizon as Horizon)) setHorizon(data.settings.horizon as Horizon);
    }
  }, [data]);

  const disconnected = dash.isError;
  const selRow = data?.pairs.find((p) => p.pair === selected);
  const selSignal = selRow ? effectiveSignal(selRow, now, horizon, disconnected) : "WAIT";
  const soundOn = data?.settings.sound ?? false;
  useEffect(() => {
    if (soundOn && selSignal !== prevSignal.current && selSignal !== "WAIT") beep(selSignal === "UP");
    prevSignal.current = selSignal;
  }, [selSignal, soundOn]);

  const invalidate = () => { queryClient.invalidateQueries({ queryKey: ["dashboard"] }); queryClient.invalidateQueries({ queryKey: ["admin"] }); };
  const refresh = useMutation({
    mutationFn: () => api.getDashboard({ horizon, force: true }),
    onSuccess: (d) => { queryClient.setQueryData(["dashboard", horizon], d); setNotice("Feed refreshed."); },
    onError: (e) => setNotice(`Refresh failed: ${String(e)}`),
  });
  const fav = useMutation({ mutationFn: (p: string) => api.toggleFavorite({ pair: p }), onSuccess: invalidate, onError: (e) => setNotice(String(e)) });
  const logTrade = useMutation({
    mutationFn: (direction: "UP" | "DOWN") => api.logPaperTrade({ pair: selected, direction, amount: data?.settings.stake ?? 10, horizon }),
    onSuccess: () => { setNotice(`Paper ${selected} logged (virtual only).`); invalidate(); },
    onError: (e) => setNotice(String(e instanceof Error ? e.message : e)),
  });
  const settle = useMutation({
    mutationFn: () => api.settlePaper({ horizon }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); },
    onError: (e) => setNotice(String(e)),
  });
  const resetPaper = useMutation({ mutationFn: () => api.resetPaper({}), onSuccess: () => { setNotice("Paper log cleared."); invalidate(); } });
  const saveSettings = useMutation({
    mutationFn: (s: { horizon: Horizon; sound: boolean; stake: number; maxDailyLoss: number; maxConsecutiveLosses: number; maxTradesPerDay: number }) => api.saveSettings(s),
    onSuccess: () => { setNotice("Settings saved."); invalidate(); },
    onError: (e) => setNotice(String(e instanceof Error ? e.message : e)),
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toUpperCase().replace("/", "");
    return data.pairs
      .filter((p) => (category === "All" ? true : category === "Favorites" ? p.favorite : p.category === category))
      .filter((p) => !q || p.pair.includes(q))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || Math.abs(b.score ?? 0) - Math.abs(a.score ?? 0) || a.pair.localeCompare(b.pair));
  }, [data, search, category]);

  const horizonSec = horizon * 60;
  const countdown = horizonSec - (Math.floor(now / 1000) % horizonSec);
  const cdLabel = `${String(Math.floor(countdown / 60)).padStart(2, "0")}:${String(countdown % 60).padStart(2, "0")}`;
  const dubaiClock = fmtTime(now);
  const utcClock = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now);
  // Coverage reconciles with what is displayed: counts use the final
  // post-suppression signal (stale/disconnected => WAIT) at render time.
  const liveCoverage = data ? {
    total: data.pairs.length,
    up: data.pairs.filter((p) => effectiveSignal(p, now, horizon, disconnected) === "UP").length,
    down: data.pairs.filter((p) => effectiveSignal(p, now, horizon, disconnected) === "DOWN").length,
    wait: data.pairs.filter((p) => effectiveSignal(p, now, horizon, disconnected) === "WAIT").length,
    fresh: data.pairs.filter((p) => p.feedTs && (now - p.feedTs) / 1000 <= staleLimit(horizon) && !p.error).length,
    stale: data.pairs.filter((p) => p.feedTs && (now - p.feedTs) / 1000 > staleLimit(horizon)).length,
    unavailable: data.pairs.filter((p) => p.error || !p.feedTs).length,
  } : null;
  const selAge = selRow?.feedTs ? (now - selRow.feedTs) / 1000 : null;
  const selStale = selAge === null || selAge > staleLimit(horizon);

  // Full-history export: server reads ALL signal_history rows (owner only),
  // never the Admin list's latest-100 cap, with every stored field.
  const exportHistory = useMutation({
    mutationFn: (format: "csv" | "json") => api.exportSignalHistory({ format }),
    onSuccess: (r) => {
      const url = URL.createObjectURL(new Blob([r.content], { type: r.contentType }));
      const a = document.createElement("a");
      a.href = url; a.download = r.filename; a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported all ${r.rowCount} of ${r.historyCount} signal-history rows (${r.format.toUpperCase()}, every field). Paper/demo only — NOT APPROVED.`);
    },
    onError: (e) => setNotice(`Export failed: ${e instanceof Error ? e.message : String(e)}`),
  });

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto max-w-6xl px-3 pb-10 sm:px-5">
        {/* Status strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--border)] py-3 text-xs">
          <span className="serif text-base tracking-wide text-[var(--accent)]">CORTEX</span>
          <span className="rounded-full border border-[var(--accent)] px-2 py-0.5 text-[var(--accent)]">PAPER / DEMO ONLY — NOT APPROVED</span>
          <span className="mono">Dubai {dubaiClock}</span>
          <span className="mono text-[var(--dim)]">UTC {utcClock}</span>
          <span className="flex items-center gap-1.5">
            <span className="live-dot inline-block h-2 w-2 rounded-full" style={{ background: disconnected || data?.sourceError ? "var(--red)" : "var(--green)" }} />
            {disconnected ? "Disconnected — signals WAIT, auto-retrying" : data?.sourceError ? "Feed problem — signals WAIT" : data ? `Live feed · scan ${data.scanLatencyMs ?? "—"}ms` : "Connecting…"}
          </span>
          <span className="mono text-[var(--dim)]">Next {horizon}m candle in <span className="text-[var(--accent)]">{cdLabel}</span></span>
          <button type="button" aria-label="Refresh feed now" onClick={() => refresh.mutate()} disabled={refresh.isPending}
            className="ml-auto rounded-lg border border-[var(--border)] px-3 py-1 text-[var(--accent)] disabled:opacity-50">
            {refresh.isPending ? "Refreshing…" : "↻ Refresh"}
          </button>
        </div>

        {notice && <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm">{notice}</p>}
        {(disconnected || data?.sourceError) && (
          <p className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">
            {disconnected ? "Connection lost. Every signal is suppressed to WAIT until the feed reconnects (automatic retry every 30s)." : data?.sourceError}
          </p>
        )}

        {/* Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-[var(--border)]" role="group" aria-label="Time horizon">
            {HORIZONS.map((h) => (
              <button key={h} type="button" aria-label={`${h} minute horizon`} aria-pressed={horizon === h}
                onClick={() => setHorizon(h)}
                className={`mono px-3 py-2 text-sm ${horizon === h ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                {h}m
              </button>
            ))}
          </div>
          <div className="flex overflow-hidden rounded-lg border border-[var(--border)]" role="group" aria-label="View">
            {(["signals", "admin"] as const).map((t) => (
              <button key={t} type="button" aria-label={t === "signals" ? "Signals view" : "Admin panel"} aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className={`px-3 py-2 text-sm capitalize ${tab === t ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                {t === "signals" ? "Signals" : "Admin Panel"}
              </button>
            ))}
          </div>
          {data && (
            <span className="mono text-xs text-[var(--dim)]">
              {liveCoverage?.total} pairs · <span style={{ color: "var(--green)" }}>{liveCoverage?.up} UP</span> ·{" "}
              <span style={{ color: "var(--red)" }}>{liveCoverage?.down} DOWN</span> · {liveCoverage?.wait} WAIT ·{" "}
              {liveCoverage?.fresh} fresh (≤{staleLimit(horizon)}s) / {liveCoverage?.stale} stale→WAIT / {liveCoverage?.unavailable} unavailable
            </span>
          )}
        </div>

        {dash.isPending && <p className="py-16 text-center text-[var(--dim)]">Scanning {188} currency pairs…</p>}

        {data && tab === "signals" && (
          <>
            {/* Hero: selected pair */}
            <section className="mt-4 grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 lg:grid-cols-[300px_1fr]">
              <div className="text-center lg:text-left">
                <div className="flex items-center justify-center gap-2 lg:justify-start">
                  <h1 className="serif text-3xl">{pairName(selected)}</h1>
                  <button type="button" aria-label={selRow?.favorite ? `Remove ${pairName(selected)} from favorites` : `Add ${pairName(selected)} to favorites`}
                    onClick={() => fav.mutate(selected)} className="px-1 text-xl" style={{ color: selRow?.favorite ? "var(--accent)" : "var(--dim)" }}>
                    {selRow?.favorite ? "★" : "☆"}
                  </button>
                  <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--dim)]">{selRow?.category}</span>
                </div>
                <p className="mono mt-1 text-2xl">{fmtPrice(pair.data?.price ?? selRow?.price ?? null)}</p>
                <div className={selSignal === "UP" ? "arrow-up" : selSignal === "DOWN" ? "arrow-down" : ""} aria-hidden="true">
                  <span className="text-7xl leading-none" style={{ color: sigColor(selSignal), textShadow: `0 0 24px ${sigColor(selSignal)}55` }}>{sigArrow(selSignal)}</span>
                </div>
                <p className="serif text-4xl font-bold tracking-widest" style={{ color: sigColor(selSignal) }}>{selSignal}</p>
                <p className="mono mt-1 text-sm text-[var(--dim)]">
                  {horizon}m horizon · candle closes in <span className="text-[var(--accent)]">{cdLabel}</span>
                </p>
                <dl className="mono mt-3 space-y-1 text-left text-xs text-[var(--dim)]">
                  <div className="flex justify-between"><dt>Feed time (Dubai)</dt><dd className="text-[var(--text)]">{fmtTime(selRow?.feedTs ?? null)}</dd></div>
                  <div className="flex justify-between"><dt>Feed age</dt><dd style={{ color: selStale ? "var(--red)" : "var(--green)" }}>{ageLabel(selAge)}{selStale ? " — STALE" : ""}</dd></div>
                  <div className="flex justify-between"><dt>Scan latency</dt><dd className="text-[var(--text)]">{selRow?.latencyMs ?? "—"}ms</dd></div>
                  <div className="flex justify-between"><dt>Indicator score (-4…+4)</dt><dd className="text-[var(--text)]">{selRow?.score ?? "—"}</dd></div>
                  <div className="flex justify-between"><dt>Volatility flag</dt><dd className="text-[var(--text)]">{selRow?.risk ?? "—"}</dd></div>
                </dl>
                <p className="mt-2 text-left text-xs text-[var(--dim)]">{selRow?.error ?? selRow?.explanation}</p>
                {selRow?.indicators && (
                  <p className="mono mt-1 text-left text-[11px] text-[var(--dim)]">
                    SMA20 {fmtPrice(selRow.indicators.sma20)} · SMA50 {fmtPrice(selRow.indicators.sma50)} · RSI {selRow.indicators.rsi14.toFixed(1)} · MACD hist {selRow.indicators.macdHist.toFixed(5)}
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <button type="button" aria-label={`Log paper UP trade on ${pairName(selected)}`}
                    disabled={selSignal !== "UP" || logTrade.isPending || !!data.paper.stopReason}
                    onClick={() => logTrade.mutate("UP")}
                    className="flex-1 rounded-lg bg-[var(--green)] px-3 py-2 font-bold text-black disabled:opacity-30">
                    Paper ▲ {data.settings.stake}
                  </button>
                  <button type="button" aria-label={`Log paper DOWN trade on ${pairName(selected)}`}
                    disabled={selSignal !== "DOWN" || logTrade.isPending || !!data.paper.stopReason}
                    onClick={() => logTrade.mutate("DOWN")}
                    className="flex-1 rounded-lg bg-[var(--red)] px-3 py-2 font-bold text-black disabled:opacity-30">
                    Paper ▼ {data.settings.stake}
                  </button>
                </div>
                {data.paper.stopReason && <p className="mt-2 text-xs text-[var(--red)]">{data.paper.stopReason} Paper logging paused.</p>}
                <p className="mt-1 text-[11px] text-[var(--dim)]">Virtual stake only. Nothing is executed anywhere.</p>
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <h2 className="serif text-lg text-[var(--accent)]">{pairName(selected)} · {horizon}m candles</h2>
                  <span className="mono text-xs text-[var(--dim)]">
                    {pair.isPending ? "loading…" : pair.data?.error ? pair.data.error : `feed ${fmtTime(pair.data?.feedTs ?? null)} Dubai · ${pair.data?.latencyMs ?? "—"}ms`}
                  </span>
                </div>
                <CandleChart candles={pair.data?.candles ?? []} />
                <p className="text-xs text-[var(--dim)]">{selRow?.explanation ?? pair.data?.explanation}</p>
              </div>
            </section>

            {/* Scanner */}
            <section className="mt-6">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="serif text-xl text-[var(--accent)]">All Signals</h2>
                <input aria-label="Search currency pair" placeholder="Search pair e.g. EURUSD" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="mono min-w-44 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] sm:flex-none" />
                <div className="flex flex-wrap gap-1" role="group" aria-label="Pair category">
                  {(["All", "Major", "Minor", "Exotic", "Favorites"] as const).map((c) => (
                    <button key={c} type="button" aria-label={`Show ${c} pairs`} aria-pressed={category === c}
                      onClick={() => setCategory(c)}
                      className={`rounded-full border px-3 py-1 text-xs ${category === c ? "border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--on-accent)]" : "border-[var(--border)] text-[var(--dim)]"}`}>
                      {c}
                    </button>
                  ))}
                </div>
                <span className="mono text-xs text-[var(--dim)]">{filtered.length} pairs · updated {fmtTime(data.fetchedAt)} Dubai</span>
              </div>

              {filtered.length === 0 && <p className="py-10 text-center text-sm text-[var(--dim)]">No pairs match. {category === "Favorites" ? "Tap ☆ on any pair to favorite it." : "Try another search."}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {(showAll ? filtered : filtered.slice(0, 60)).map((row) => {
                  const sig = effectiveSignal(row, now, horizon, disconnected);
                  const age = row.feedTs ? (now - row.feedTs) / 1000 : null;
                  const stale = age === null || age > staleLimit(horizon);
                  return (
                    <div key={row.pair}
                      className={`rounded-xl border bg-[var(--surface)] p-3 ${selected === row.pair ? "border-[var(--accent)]" : "border-[var(--border)]"}`}>
                      <div className="flex items-start justify-between">
                        <button type="button" aria-label={`View ${pairName(row.pair)}`} onClick={() => setSelected(row.pair)} className="text-left">
                          <span className="serif text-base">{pairName(row.pair)}</span>
                          <span className="block text-[10px] uppercase tracking-wide text-[var(--dim)]">{row.category}</span>
                        </button>
                        <button type="button" aria-label={row.favorite ? `Remove ${pairName(row.pair)} from favorites` : `Add ${pairName(row.pair)} to favorites`}
                          onClick={() => fav.mutate(row.pair)} className="px-1" style={{ color: row.favorite ? "var(--accent)" : "var(--dim)" }}>
                          {row.favorite ? "★" : "☆"}
                        </button>
                      </div>
                      <button type="button" aria-label={`Open ${pairName(row.pair)} signal ${sig}`} onClick={() => setSelected(row.pair)} className="mt-1 block w-full text-left">
                        <span className="mono text-sm">{fmtPrice(row.price)}</span>
                        <span className="float-right font-bold" style={{ color: sigColor(sig) }}>{sigArrow(sig)} {sig}</span>
                        <span className="mono mt-1 block text-[11px] text-[var(--dim)]">
                          {row.error ? "DATA UNAVAILABLE" : `${fmtTime(row.feedTs)} · ${ageLabel(age)}${stale ? " · STALE" : ""}`}
                        </span>
                        <span className="mono block text-[11px] text-[var(--dim)]">
                          indicator score {row.score ?? "—"}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
              {!showAll && filtered.length > 60 && (
                <button type="button" aria-label="Show all pairs" onClick={() => setShowAll(true)}
                  className="mt-3 w-full rounded-lg border border-[var(--border)] py-2 text-sm text-[var(--accent)]">
                  Show all {filtered.length} pairs
                </button>
              )}
            </section>

            {/* Paper log */}
            <section className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="serif text-xl text-[var(--accent)]">Paper Trades</h2>
                <span className="mono text-xs text-[var(--dim)]">
                  {data.paper.wins}W / {data.paper.losses}L / {data.paper.draws}D · {data.paper.open} open · virtual PnL{" "}
                  <span style={{ color: data.paper.pnl >= 0 ? "var(--green)" : "var(--red)" }}>{data.paper.pnl >= 0 ? "+" : ""}{data.paper.pnl}</span>
                </span>
                <button type="button" aria-label="Settle expired paper trades" onClick={() => settle.mutate()} disabled={settle.isPending}
                  className="ml-auto rounded-lg border border-[var(--border)] px-3 py-1 text-sm text-[var(--accent)] disabled:opacity-50">Settle now</button>
              </div>
              {data.paper.trades.length === 0
                ? <p className="mt-2 text-sm text-[var(--dim)]">No paper trades yet. When a pair shows UP or DOWN, log a virtual trade from the panel above — it settles after the horizon with a fresh real price.</p>
                : <ul className="mono mt-2 divide-y divide-[var(--border)] text-xs">
                    {data.paper.trades.slice(0, 15).map((t) => (
                      <li key={t.id} className="flex flex-wrap gap-x-3 py-2">
                        <span>{pairName(t.pair)}</span>
                        <span style={{ color: sigColor(t.direction) }}>{sigArrow(t.direction)} {t.direction}</span>
                        <span>{t.amount} · {t.horizon}m</span>
                        <span className="text-[var(--dim)]">{fmtPrice(t.entryPrice)} → {fmtPrice(t.exitPrice)}</span>
                        <span className="text-[var(--dim)]">expires {fmtTime(t.expiryTs)}</span>{t.note && (t.status === "OPEN" || t.status === "VOID") && <span className="w-full text-[var(--dim)]">{t.note}</span>}
                        <span className="ml-auto font-bold" style={{ color: t.status === "WIN" ? "var(--green)" : t.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>
                          {t.status}{t.pnl !== null ? ` ${t.pnl >= 0 ? "+" : ""}${t.pnl}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>}
            </section>
          </>
        )}

        {data && tab === "admin" && (
          <AdminPanel
            data={data} admin={admin.data} adminPending={admin.isPending}
            onSave={(s) => saveSettings.mutate(s)} saving={saveSettings.isPending}
            onExport={(kind) => exportHistory.mutate(kind)} exporting={exportHistory.isPending}
            onResetPaper={() => resetPaper.mutate()}
            onSettle={() => settle.mutate()}
          />
        )}

        {/* OTC + honesty */}
        <section className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="serif text-lg text-[var(--accent)]">OTC pairs</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            <span className="font-bold text-[var(--text)]">OTC DATA UNAVAILABLE.</span> Quotex OTC prices come from the platform's own
            internal feed; there is no authorized free source for them, so Cortex shows no OTC pairs, prices or signals rather
            than inventing any. The {data?.catalogSize ?? 188} pairs above are live regular FX (major, minor and exotic) from
            Yahoo Finance's free feed — the same source family as the existing Cortex engine.
          </p>
          <p className="mt-2 text-sm text-[var(--dim)]">
            <span className="font-bold text-[var(--text)]">Blocking defect — under diagnosis, not a release candidate.</span>{" "}
            The first recorded sample (24 Dec, 1m) decided at 35.4% wins/(wins+losses) with draws and pending excluded
            from that denominator but always shown in full in the Admin Panel. Diagnosis found stale-feed signals,
            correlated duplicate clusters (one currency move recording dozens of signals), lagging trend votes with
            no independent confluence, intra-candle repaint, and late settlement labels. Fixes applied 24 Dec:
            1m signals suppressed when feed age exceeds 30s (scaled for longer horizons), one recorded signal per
            currency-direction exposure per candle, stronger confluence or WAIT, completed candles only,
            in-window settlement only, default horizon 5m. Signals recorded after the fix are a chronological
            holdout — no improvement is claimed until at least 100 decided holdout signals exist.
          </p>
          <p className="mt-2 text-sm text-[var(--dim)]">
            How to read this: the signal is a transparent indicator rule (SMA, EMA, MACD, RSI) on real candles. It is a
            paper/demo aid only — <span className="text-[var(--text)]">no accuracy is guaranteed, losses are normal</span>, and
            the indicator score is not a win probability and every signal can lose. Nothing here executes trades or touches real money.
            Stale or disconnected feeds always fall back to WAIT.
          </p>
        </section>
      </main>
    </div>
  );
}

function AdminPanel({ data, admin, adminPending, onSave, saving, onExport, exporting, onResetPaper, onSettle }: {
  data: Dash;
  admin: ApiResponse<typeof api, "getAdmin"> | undefined;
  adminPending: boolean;
  onSave: (s: { horizon: Horizon; sound: boolean; stake: number; maxDailyLoss: number; maxConsecutiveLosses: number; maxTradesPerDay: number }) => void;
  saving: boolean;
  onExport: (kind: "csv" | "json") => void;
  exporting: boolean;
  onResetPaper: () => void;
  onSettle: () => void;
}) {
  const s = data.settings;
  const [form, setForm] = useState({ horizon: s.horizon as Horizon, sound: s.sound, stake: s.stake, maxDailyLoss: s.maxDailyLoss, maxConsecutiveLosses: s.maxConsecutiveLosses, maxTradesPerDay: s.maxTradesPerDay });
  const [confirmReset, setConfirmReset] = useState(false);
  const num = (label: string, key: "stake" | "maxDailyLoss" | "maxConsecutiveLosses" | "maxTradesPerDay", step = "1") => (
    <label className="block text-sm">
      <span className="text-[var(--dim)]">{label}</span>
      <input aria-label={label} type="number" step={step} value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
        className="mono mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 outline-none focus:border-[var(--accent)]" />
    </label>
  );
  const c = data.coverage;
  return (
    <div className="mt-4 space-y-4">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">Owner Settings</h2>
        <p className="text-xs text-[var(--dim)]">Saved in this Muse space only. No website, no public deployment, no real-money execution.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="text-[var(--dim)]">Default timeframe</span>
            <select aria-label="Default timeframe" value={form.horizon}
              onChange={(e) => setForm({ ...form, horizon: Number(e.target.value) as Horizon })}
              className="mono mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 outline-none">
              {HORIZONS.map((h) => <option key={h} value={h}>{h} minute{h > 1 ? "s" : ""}</option>)}
            </select>
          </label>
          {num("Paper stake amount", "stake")}
          {num("Stop: max daily paper loss", "maxDailyLoss")}
          {num("Stop: max consecutive losses", "maxConsecutiveLosses")}
          {num("Stop: max paper trades / day", "maxTradesPerDay")}
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input aria-label="Signal sound on or off" type="checkbox" checked={form.sound}
              onChange={(e) => setForm({ ...form, sound: e.target.checked })} className="h-5 w-5 accent-[#d4af37]" />
            Signal sound (beep on UP/DOWN change)
          </label>
        </div>
        <button type="button" aria-label="Save settings" disabled={saving} onClick={() => onSave(form)}
          className="mt-4 rounded-lg bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)] disabled:opacity-50">
          {saving ? "Saving…" : "Save settings"}
        </button>
        <p className="mono mt-2 text-xs text-[var(--dim)]">
          Favorites: {data.pairs.filter((p) => p.favorite).map((p) => pairName(p.pair)).join(", ") || "none yet — tap ☆ on any pair"}
        </p>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">Feed Status & Coverage</h2>
        <dl className="mono mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Catalog pairs</dt><dd>{c.total}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Fresh</dt><dd style={{ color: "var(--green)" }}>{c.fresh}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Stale → WAIT</dt><dd>{c.stale}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Unavailable</dt><dd style={{ color: c.unavailable ? "var(--red)" : undefined }}>{c.unavailable}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">UP / DOWN / WAIT</dt><dd>{c.up} / {c.down} / {c.wait}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Avg feed age</dt><dd>{c.avgFeedAgeSec === null ? "—" : `${c.avgFeedAgeSec}s`}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Scan latency</dt><dd>{data.scanLatencyMs ?? "—"}ms</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Last scan (Dubai)</dt><dd>{fmtTime(data.fetchedAt)}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">OTC</dt><dd>DATA UNAVAILABLE</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-label="Export full signal history as CSV" disabled={exporting} onClick={() => onExport("csv")} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exporting ? "Exporting…" : `Export ALL history CSV${admin ? ` (${admin.stats.total} rows)` : ""}`}</button>
          <button type="button" aria-label="Export full signal history as JSON" disabled={exporting} onClick={() => onExport("json")} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exporting ? "Exporting…" : `Export ALL history JSON${admin ? ` (${admin.stats.total} rows)` : ""}`}</button>
          <button type="button" aria-label="Settle pending records now" onClick={onSettle} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Settle pending</button>
          {confirmReset
            ? <button type="button" aria-label="Confirm clear paper log" onClick={() => { onResetPaper(); setConfirmReset(false); }} className="rounded-lg bg-[var(--red)] px-4 py-2 text-sm font-bold text-black">Confirm clear paper log</button>
            : <button type="button" aria-label="Clear paper log" onClick={() => setConfirmReset(true)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--red)]">Clear paper log</button>}
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">
          Export is owner-only and contains <span className="text-[var(--text)]">every</span> recorded signal-history row
          (the list below shows only the latest 100), with all fields: id, pair, timeframe, direction, score, confidence,
          entry/settlement price, signal/eval/source (feed)/candle/settlement/exit-feed timestamps, feed age, status and note.
          Paper/demo only — NOT APPROVED.
        </p>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">Signal History</h2>
        {adminPending && <p className="mt-2 text-sm text-[var(--dim)]">Loading history…</p>}
        {admin && (
          <>
            <p className="mono mt-1 text-xs text-[var(--dim)]">
              {admin.stats.total} recorded (list shows latest {admin.history.length}; export contains all {admin.stats.total}) · {admin.stats.wins}W / {admin.stats.losses}L / {admin.stats.draws}D · {admin.stats.pending} pending · {admin.stats.unresolved} unresolved
              {admin.stats.winRate !== null ? ` · win rate ${admin.stats.winRate}% of decided` : " · win rate appears once signals are decided"}
            </p>
            <div className="mt-3 max-h-96 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">Segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group === "All" ? g.label : `${g.group} · ${g.label}`}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-[var(--dim)]">Win% denominator is wins+losses only; draws, pending and unresolved stay visible in their own columns and are never hidden or counted as wins.</p>
            </div>
            <p className="text-xs text-[var(--dim)]">Each UP/DOWN signal is recorded with its entry price and judged after its horizon against a fresh real price. Past results do not predict future ones.</p>
            {admin.history.length === 0
              ? <p className="mt-2 text-sm text-[var(--dim)]">No signals recorded yet — history builds automatically as scans run.</p>
              : <ul className="mono mt-2 max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.history.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>{pairName(h.pair)}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span>{h.horizon}m</span>
                      <span className="text-[var(--dim)]">{fmtPrice(h.entryPrice)} → {fmtPrice(h.exitPrice)}</span>
                      <span className="text-[var(--dim)]">{fmtDateTime(h.signalTs)}{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="ml-auto font-bold" style={{ color: h.status === "WIN" ? "var(--green)" : h.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>{h.status}</span>
                    </li>
                  ))}
                </ul>}
          </>
        )}
      </section>
    </div>
  );
}

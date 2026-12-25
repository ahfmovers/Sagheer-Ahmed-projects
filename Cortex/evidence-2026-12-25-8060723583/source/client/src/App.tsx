import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, useSpaceViewer } from "@hatch/space-sdk/client";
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
  // Scheduled closure / holiday-stale / incomplete candles / invalid
  // timestamp all force WAIT (server classifies per instrument).
  if (row.marketStatus !== "OPEN_FRESH" && row.marketStatus !== "OPEN_HOLIDAY_THIN_FRESH") return "WAIT";
  return row.signal;
}
const marketColor = (status: string) =>
  status === "OPEN_FRESH" ? "var(--green)"
  : status === "OPEN_HOLIDAY_THIN_FRESH" ? "var(--accent)"
  : status.startsWith("SCHEDULED") ? "#a8a29e" : "var(--red)";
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
  const [showLogin, setShowLogin] = useState(false);
  const viewerInfo = useSpaceViewer();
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
    enabled: tab === "admin" && !!dash.data?.viewer.isOwner,
    refetchInterval: tab === "admin" ? 30_000 : false,
  });

  const data = dash.data;
  const isOwner = !!data?.viewer.isOwner;
  const signedIn = !!data?.viewer.signedIn;
  const shadowByPair = new Map((data?.shadowPending ?? []).map((s) => [s.pair, s]));
  const shadowV4ByPair = new Map((data?.shadowV4Pending ?? []).map((s) => [s.pair, s]));
  const shadowV5ByPair = new Map((data?.shadowV5Pending ?? []).map((s) => [s.pair, s]));
  const shadowV6ByPair = new Map((data?.shadowV6Pending ?? []).map((s) => [s.pair, s]));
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
    fresh: data.pairs.filter((p) => !p.error && p.feedTs && (now - p.feedTs) / 1000 <= staleLimit(horizon)).length,
    stale: data.pairs.filter((p) => !p.error && p.feedTs && (now - p.feedTs) / 1000 > staleLimit(horizon)).length,
    unavailable: data.pairs.filter((p) => p.error || !p.feedTs).length,
  } : null;
  const selAge = selRow?.feedTs ? (now - selRow.feedTs) / 1000 : null;
  const selStale = selAge === null || selAge > staleLimit(horizon);

  // Full-history export: server reads ALL signal_history rows (owner only),
  // never the Admin list's latest-100 cap, with every stored field.
  // iOS fix: an async a[download] click on a blob URL is silently blocked in
  // the iPhone webview, and the old success notice rendered at the top of the
  // page, off-screen from the Admin buttons — so taps looked dead. Now the
  // result is kept in state and shown in a panel directly under the buttons
  // with Download / Share / Copy / Open actions the owner taps himself (a
  // real user gesture, which iOS requires for share and clipboard).
  const [exportResult, setExportResult] = useState<ApiResponse<typeof api, "exportSignalHistory"> | null>(null);
  const [exportError, setExportError] = useState("");
  const exportHistory = useMutation({
    // v3 and SHADOW exports are separate server actions/files; the shared
    // result panel below only displays whichever the owner just requested.
    mutationFn: async (kind: "csv" | "json" | "shadow-csv" | "shadow-json" | "v4-csv" | "v4-json" | "v5-csv" | "v5-json" | "v6-csv" | "v6-json" | "bundle" | "bundle-csv") =>
      kind === "shadow-csv" ? await api.exportShadowHistory({ format: "csv" })
      : kind === "shadow-json" ? await api.exportShadowHistory({ format: "json" })
      : kind === "v4-csv" ? await api.exportShadowV4History({ format: "csv" })
      : kind === "v4-json" ? await api.exportShadowV4History({ format: "json" })
      : kind === "v5-csv" ? await api.exportShadowV5History({ format: "csv" })
      : kind === "v5-json" ? await api.exportShadowV5History({ format: "json" })
      : kind === "v6-csv" ? await api.exportShadowV6History({ format: "csv" })
      : kind === "v6-json" ? await api.exportShadowV6History({ format: "json" })
      : kind === "bundle" ? await api.exportAllTrackers({ format: "json" })
      : kind === "bundle-csv" ? await api.exportAllTrackers({ format: "csv" })
      : await api.exportSignalHistory({ format: kind }),
    onMutate: () => { setExportError(""); },
    onSuccess: (r) => {
      setExportResult(r);
      // Best-effort auto-download (works on desktop; iOS may block it, which
      // is exactly why the panel below offers tap-to-download/share/copy).
      try {
        const url = URL.createObjectURL(new Blob([r.content], { type: r.contentType }));
        const a = document.createElement("a");
        a.href = url; a.download = r.filename;
        document.body.appendChild(a); a.click(); a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } catch { /* panel actions remain available */ }
    },
    onError: (e) => setExportError(`Export failed: ${e instanceof Error ? e.message : String(e)}`),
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
          <button type="button" aria-label={isOwner ? "Owner login status" : "Login"} aria-expanded={showLogin}
            onClick={() => setShowLogin(!showLogin)}
            className={`rounded-lg px-3 py-1 font-bold ${isOwner ? "border border-[var(--green)] text-[var(--green)]" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
            {isOwner ? "● Owner logged in" : "Login"}
          </button>
        </div>

        {/* Login section: identity is verified by the Muse account serving
            this space. No password is asked for, entered, or stored here. */}
        {showLogin && (
          <section aria-label="Login" className="mt-3 rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="serif text-lg text-[var(--accent)]">Login</h2>
              <span className="rounded-full border px-2 py-0.5 text-xs font-bold"
                style={{ borderColor: isOwner ? "var(--green)" : "var(--red)", color: isOwner ? "var(--green)" : "var(--red)" }}>
                {data ? (isOwner ? "● Owner logged in" : signedIn ? "Signed in — not the owner" : "Not logged in as owner") : "Checking login…"}
              </span>
              {viewerInfo?.you?.name && <span className="text-sm text-[var(--dim)]">{viewerInfo.you.name}</span>}
              <button type="button" aria-label="Close login section" onClick={() => setShowLogin(false)}
                className="ml-auto rounded-lg border border-[var(--border)] px-3 py-1 text-sm text-[var(--dim)]">Close</button>
            </div>
            {isOwner ? (
              <>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  You are logged in as the owner of this dashboard through your Muse account.
                  Admin Panel, paper trade log, favorites, settings and exports are unlocked for you.
                  Paper/demo only — NOT APPROVED, no real-money trading.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" aria-label="Open Admin Panel" onClick={() => { setTab("admin"); setShowLogin(false); }}
                    className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Open Admin Panel</button>
                  <button type="button" aria-label="Check login status" onClick={() => dash.refetch()}
                    className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Check login status</button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  This dashboard has no separate password. Login happens through Muse:
                  sign in to Muse with the owner account that owns this dashboard, then open
                  Cortex again — the header will show <span className="text-[var(--text)]">“Owner logged in”</span> and
                  the Admin Panel will unlock. Never type your password into this page;
                  nothing here asks for or stores one.
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  Until then you have a read-only guest view: signals are visible, but the
                  Admin Panel, paper log, favorites, settings and exports stay locked.
                  Paper/demo only — NOT APPROVED.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" aria-label="Check login status" onClick={() => dash.refetch()}
                    className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Check login status</button>
                  <button type="button" aria-label="Open Admin Panel" onClick={() => setTab("admin")}
                    className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Admin Panel (owner login required)</button>
                </div>
              </>
            )}
          </section>
        )}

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
              {" "}· market: {data.coverage.marketOpenFresh} open-fresh / {data.coverage.holidayThinFresh} holiday-thin fresh / {data.coverage.scheduledClosed} scheduled closed / {data.coverage.holidayThinStale} holiday-thin stale→WAIT / {data.coverage.feedFailureSuspect} stale feed-failure suspect→WAIT / {data.coverage.incompleteCandles} incomplete candles→WAIT / {data.coverage.marketUnavailable} unavailable
              {" "}· feed query1 {data.coverage.sourceQuery1} / query2 {data.coverage.sourceQuery2}{data.coverage.sourceUnknown ? ` / unknown ${data.coverage.sourceUnknown} (pre-fallback scan)` : ""} (dual Yahoo hosts = redundancy, not independent sources; fresher host wins)
              {" "}· <span className="text-[var(--accent)]">{data.shadowPending.length} SHADOW strong pending</span>
              {" "}· <span className="text-[var(--accent)]">{data.shadowV4Pending.length} SHADOW v4 pending</span>
              {" "}· <span className="text-[var(--accent)]">{data.shadowV5Pending.length} SHADOW v5 calm pending</span>
              {" "}· <span className="text-[var(--accent)]">{data.shadowV6Pending.length} SHADOW v6 turn pending</span>
            </span>
          )}
        </div>

        {data?.performance && tab === "signals" && (
          <p className="mono mt-2 text-xs text-[var(--dim)]" aria-label="Paper performance by tracker">
            Paper performance (separate trackers, NOT APPROVED):{" "}
            v3 {data.performance.v3.wins}W/{data.performance.v3.losses}L/{data.performance.v3.draws}D
            {data.performance.v3.winRate !== null ? ` ${data.performance.v3.winRate}% (CI ${data.performance.v3.ciLow}–${data.performance.v3.ciHigh})` : ""} ·{" "}
            shadow {data.performance.shadow.wins}W/{data.performance.shadow.losses}L/{data.performance.shadow.draws}D
            {data.performance.shadow.winRate !== null ? ` ${data.performance.shadow.winRate}%` : ""} ·{" "}
            v4 {data.performance.shadowV4.wins}W/{data.performance.shadowV4.losses}L/{data.performance.shadowV4.draws}D
            {data.performance.shadowV4.winRate !== null ? ` ${data.performance.shadowV4.winRate}%` : " (collecting)"} ·{" "}
            v5 calm {data.performance.shadowV5.wins}W/{data.performance.shadowV5.losses}L/{data.performance.shadowV5.draws}D
            {data.performance.shadowV5.winRate !== null ? ` ${data.performance.shadowV5.winRate}% (CI ${data.performance.shadowV5.ciLow}–${data.performance.shadowV5.ciHigh}, EV@80% ${data.performance.shadowV5.expectancy80})` : " (preregistered, collecting)"}
            {" "}· decided v5 {data.performance.shadowV5.wins + data.performance.shadowV5.losses}/100 ·{" "}
            v6 turn {data.performance.shadowV6.wins}W/{data.performance.shadowV6.losses}L/{data.performance.shadowV6.draws}D
            {data.performance.shadowV6.winRate !== null ? ` ${data.performance.shadowV6.winRate}% (CI ${data.performance.shadowV6.ciLow}–${data.performance.shadowV6.ciHigh}, EV@80% ${data.performance.shadowV6.expectancy80})` : " (preregistered, collecting)"}
            {" "}· decided v6 {data.performance.shadowV6.wins + data.performance.shadowV6.losses}/100
            {" "}· unresolved v3 {data.performance.v3.unresolved} / shadow {data.performance.shadow.unresolved} / v4 {data.performance.shadowV4.unresolved} / v5 {data.performance.shadowV5.unresolved} / v6 {data.performance.shadowV6.unresolved}
            {" "}· breakeven at 80% payout = 55.6% — no tracker shows an edge yet. Diagnostics in Admin.
          </p>
        )}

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
                {shadowByPair.has(selected) && (
                  <p className="mt-1 inline-block rounded-full border border-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
                    ◆ SHADOW STRONG {shadowByPair.get(selected)?.signal} · paper test · settles {fmtTime(shadowByPair.get(selected)?.evalTs ?? null)} Dubai
                  </p>
                )}
                {shadowV4ByPair.has(selected) && (
                  <p className="mt-1 inline-block rounded-full border border-[var(--green)] px-2 py-0.5 text-xs font-bold text-[var(--green)]">
                    ◆ SHADOW v4 {shadowV4ByPair.get(selected)?.signal} · quality-gate paper test · settles {fmtTime(shadowV4ByPair.get(selected)?.evalTs ?? null)} Dubai
                  </p>
                )}
                {shadowV5ByPair.has(selected) && (
                  <p className="mt-1 inline-block rounded-full border border-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
                    ◆ SHADOW v5 CALM {shadowV5ByPair.get(selected)?.signal} · preregistered paper test · settles {fmtTime(shadowV5ByPair.get(selected)?.evalTs ?? null)} Dubai
                  </p>
                )}
                {shadowV6ByPair.has(selected) && (
                  <p className="mt-1 inline-block rounded-full border border-[var(--green)] px-2 py-0.5 text-xs font-bold text-[var(--green)]">
                    ◆ SHADOW v6 TURN {shadowV6ByPair.get(selected)?.signal} · preregistered paper test · settles {fmtTime(shadowV6ByPair.get(selected)?.evalTs ?? null)} Dubai
                  </p>
                )}
                <p className="mono mt-1 text-sm text-[var(--dim)]">
                  {horizon}m horizon · candle closes in <span className="text-[var(--accent)]">{cdLabel}</span>
                </p>
                <dl className="mono mt-3 space-y-1 text-left text-xs text-[var(--dim)]">
                  <div className="flex justify-between"><dt>Feed time (Dubai)</dt><dd className="text-[var(--text)]">{fmtTime(selRow?.feedTs ?? null)}</dd></div>
                  <div className="flex justify-between"><dt>Source age</dt><dd style={{ color: selStale ? "var(--red)" : "var(--green)" }}>{ageLabel(selAge)}{selStale ? " — STALE" : ""}</dd></div>
                  <div className="flex justify-between"><dt>Market status</dt><dd style={{ color: marketColor(selRow?.marketStatus ?? "") }}>{selRow?.marketLabel ?? "—"}</dd></div>
                  <div className="flex justify-between"><dt>Candles</dt><dd className="text-[var(--text)]">{selRow?.candleComplete === null || selRow?.candleComplete === undefined ? "unknown (pre-audit scan) → WAIT until fresh scan" : selRow.candleComplete ? `complete (${selRow.completedCandles})` : `INCOMPLETE (${selRow.completedCandles ?? 0}) → WAIT`}</dd></div>
                  <div className="flex justify-between"><dt>Feed host</dt><dd className="text-[var(--text)]">{selRow?.sourceHost ?? "—"}</dd></div>
                  <div className="flex justify-between"><dt>Scan latency</dt><dd className="text-[var(--text)]">{selRow?.latencyMs ?? "—"}ms</dd></div>
                  <div className="flex justify-between"><dt>Indicator score (-4…+4)</dt><dd className="text-[var(--text)]">{selRow?.score ?? "—"}</dd></div>
                  <div className="flex justify-between"><dt>Volatility flag</dt><dd className="text-[var(--text)]">{selRow?.risk ?? "—"}</dd></div>
                </dl>
                <p className="mt-2 text-left text-xs" style={{ color: marketColor(selRow?.marketStatus ?? "") }}>{selRow?.marketReason}</p>
                <p className="mt-2 text-left text-xs text-[var(--dim)]">{selRow?.error ?? selRow?.explanation}</p>
                {selRow?.indicators && (
                  <p className="mono mt-1 text-left text-[11px] text-[var(--dim)]">
                    SMA20 {fmtPrice(selRow.indicators.sma20)} · SMA50 {fmtPrice(selRow.indicators.sma50)} · RSI {selRow.indicators.rsi14.toFixed(1)} · MACD hist {selRow.indicators.macdHist.toFixed(5)}
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <button type="button" aria-label={`Log paper UP trade on ${pairName(selected)}`}
                    disabled={!isOwner || selSignal !== "UP" || logTrade.isPending || !!data.paper.stopReason}
                    onClick={() => logTrade.mutate("UP")}
                    className="flex-1 rounded-lg bg-[var(--green)] px-3 py-2 font-bold text-black disabled:opacity-30">
                    Paper ▲ {data.settings.stake}
                  </button>
                  <button type="button" aria-label={`Log paper DOWN trade on ${pairName(selected)}`}
                    disabled={!isOwner || selSignal !== "DOWN" || logTrade.isPending || !!data.paper.stopReason}
                    onClick={() => logTrade.mutate("DOWN")}
                    className="flex-1 rounded-lg bg-[var(--red)] px-3 py-2 font-bold text-black disabled:opacity-30">
                    Paper ▼ {data.settings.stake}
                  </button>
                </div>
                {data.paper.stopReason && <p className="mt-2 text-xs text-[var(--red)]">{data.paper.stopReason} Paper logging paused.</p>}
                <p className="mt-1 text-[11px] text-[var(--dim)]">Virtual stake only. Nothing is executed anywhere.{!isOwner && " Owner login (header) unlocks paper logging."}</p>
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
                        <span className="mono block text-[11px]" style={{ color: marketColor(row.marketStatus) }}>
                          {row.marketLabel} · source {ageLabel(age)}
                        </span>
                        <span className="mono block text-[11px] text-[var(--dim)]">
                          indicator score {row.score ?? "—"}{row.candleComplete === false ? " · candles incomplete" : ""}
                        </span>
                        {shadowByPair.has(row.pair) && (
                          <span className="mt-1 inline-block rounded-full border border-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                            ◆ SHADOW STRONG {shadowByPair.get(row.pair)?.signal}
                          </span>
                        )}
                        {shadowV4ByPair.has(row.pair) && (
                          <span className="mt-1 inline-block rounded-full border border-[var(--green)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--green)]">
                            ◆ SHADOW v4 {shadowV4ByPair.get(row.pair)?.signal}
                          </span>
                        )}
                        {shadowV5ByPair.has(row.pair) && (
                          <span className="mt-1 inline-block rounded-full border border-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                            ◆ SHADOW v5 CALM {shadowV5ByPair.get(row.pair)?.signal}
                          </span>
                        )}
                        {shadowV6ByPair.has(row.pair) && (
                          <span className="mt-1 inline-block rounded-full border border-[var(--green)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--green)]">
                            ◆ SHADOW v6 TURN {shadowV6ByPair.get(row.pair)?.signal}
                          </span>
                        )}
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

        {data && tab === "admin" && !isOwner && (
          <section aria-label="Admin login required" className="mt-4 rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-4">
            <h2 className="serif text-xl text-[var(--accent)]">Admin Panel — owner login required</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {signedIn ? "You are signed in, but not as the owner of this dashboard." : "You are not logged in as the owner."}{" "}
              Sign in to Muse with the owner account, reopen Cortex, and the Admin Panel
              (settings, signal history, SHADOW tracker, exports) will unlock. No password
              is entered or stored in this page. Paper/demo only — NOT APPROVED.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label="Login" onClick={() => setShowLogin(true)}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Login</button>
              <button type="button" aria-label="Check login status" onClick={() => dash.refetch()}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Check login status</button>
            </div>
          </section>
        )}

        {data && tab === "admin" && isOwner && (
          <AdminPanel
            data={data} admin={admin.data} adminPending={admin.isPending}
            onSave={(s) => saveSettings.mutate(s)} saving={saveSettings.isPending}
            onExport={(kind) => exportHistory.mutate(kind)} exporting={exportHistory.isPending}
            exportingFormat={exportHistory.isPending ? exportHistory.variables : undefined}
            exportResult={exportResult} exportError={exportError}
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
            <span className="font-bold text-[var(--text)]">Paper tests, NOT APPROVED — no tracker shows an edge.</span>{" "}
            v3, shadow-strong, the preregistered
            SHADOW v4 quality-gate tracker, the preregistered SHADOW v5 calm-selection
            tracker (calmest qualifying pair first, never most-volatile-first) and the
            preregistered SHADOW v6 turn-confirmation tracker (fade only after the last
            completed candle turns against the trend) run as five
            separate paper audits; breakeven at an
            80% payout is 55.6%. Segment analysis, unresolved/missingness audit, dependence
            diagnostics and exports are in the Admin Panel (owner login) and DATA-ANALYSIS.md.
            A minute scheduler scans and settles even with the dashboard closed; missed
            settlement windows become UNRESOLVED, never relabeled.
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

type ExportResult = ApiResponse<typeof api, "exportSignalHistory">;

function AdminPanel({ data, admin, adminPending, onSave, saving, onExport, exporting, exportingFormat, exportResult, exportError, onResetPaper, onSettle }: {
  data: Dash;
  admin: ApiResponse<typeof api, "getAdmin"> | undefined;
  adminPending: boolean;
  onSave: (s: { horizon: Horizon; sound: boolean; stake: number; maxDailyLoss: number; maxConsecutiveLosses: number; maxTradesPerDay: number }) => void;
  saving: boolean;
  onExport: (kind: "csv" | "json" | "shadow-csv" | "shadow-json" | "v4-csv" | "v4-json" | "v5-csv" | "v5-json" | "v6-csv" | "v6-json" | "bundle" | "bundle-csv") => void;
  exporting: boolean;
  exportingFormat: "csv" | "json" | "shadow-csv" | "shadow-json" | "v4-csv" | "v4-json" | "v5-csv" | "v5-json" | "v6-csv" | "v6-json" | "bundle" | "bundle-csv" | undefined;
  exportResult: ExportResult | null;
  exportError: string;
  onResetPaper: () => void;
  onSettle: () => void;
}) {
  const [exportFeedback, setExportFeedback] = useState("");
  const [showExportText, setShowExportText] = useState(false);
  // Each action below runs inside the owner's own tap (a real user gesture),
  // which is what iOS requires for downloads, share sheets and clipboard.
  const downloadExport = () => {
    if (!exportResult) return;
    try {
      const url = URL.createObjectURL(new Blob([exportResult.content], { type: exportResult.contentType }));
      const a = document.createElement("a");
      a.href = url; a.download = exportResult.filename; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setExportFeedback(`Download started: ${exportResult.filename}. If nothing downloads on iPhone, use Share file or Copy all below.`);
    } catch (e) {
      setExportFeedback(`Download blocked (${e instanceof Error ? e.message : String(e)}). Use Share file or Copy all below.`);
    }
  };
  const shareExport = async () => {
    if (!exportResult) return;
    const file = new File([exportResult.content], exportResult.filename, { type: exportResult.contentType });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: exportResult.filename });
        setExportFeedback(`Shared ${exportResult.filename} (${exportResult.rowCount} rows).`);
      } catch (e) {
        setExportFeedback(e instanceof Error && e.name === "AbortError"
          ? "Share cancelled — the export is still ready below."
          : `Share failed: ${e instanceof Error ? e.message : String(e)}. Use Copy all below.`);
      }
    } else {
      setExportFeedback("File sharing is not available in this browser view. Use Download file or Copy all below.");
    }
  };
  const copyExport = async () => {
    if (!exportResult) return;
    try {
      await navigator.clipboard.writeText(exportResult.content);
      setExportFeedback(`Copied all ${exportResult.rowCount} rows (${exportResult.format.toUpperCase()}) to the clipboard — paste it anywhere to save or send.`);
      return;
    } catch { /* fall through to the legacy path */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = exportResult.content;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      setExportFeedback(ok
        ? `Copied all ${exportResult.rowCount} rows (${exportResult.format.toUpperCase()}) to the clipboard — paste it anywhere to save or send.`
        : "Copy was blocked. Tap Show text below, long-press the text, Select All, then Copy.");
      if (!ok) setShowExportText(true);
    } catch {
      setExportFeedback("Copy was blocked. Tap Show text below, long-press the text, Select All, then Copy.");
      setShowExportText(true);
    }
  };
  const openExport = () => {
    if (!exportResult) return;
    const url = URL.createObjectURL(new Blob([exportResult.content], { type: exportResult.contentType }));
    const win = window.open(url, "_blank");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setExportFeedback(win
      ? `Opened ${exportResult.filename} in a new tab — use the browser share/save button there.`
      : "Opening a new tab was blocked here. Use Share file or Copy all below instead.");
  };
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
  const fmtGates = (gates: string | null) => {
    if (!gates) return "";
    try {
      const g = JSON.parse(gates) as Record<string, number>;
      return `RSI ${g.rsi14 ?? "—"} · SMA20 ext ${g.sma20DistanceBps ?? "—"}bp · mom5 ${g.momentum5Bps ?? "—"}bp · moves ${g.movesWithTrend ?? "—"}/5 · vol ${g.avgMoveBps ?? "—"}bp/bar · EMA sep ${g.emaSeparationBps ?? "—"}bp`;
    } catch { return gates; }
  };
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
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Feed source query1</dt><dd>{c.sourceQuery1} pairs</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Feed source query2</dt><dd>{c.sourceQuery2} pairs</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Feed source unknown</dt><dd>{c.sourceUnknown} pairs</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Market open-fresh</dt><dd style={{ color: "var(--green)" }}>{c.marketOpenFresh}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Holiday-thin fresh</dt><dd>{c.holidayThinFresh}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Scheduled closed</dt><dd>{c.scheduledClosed}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Holiday-thin stale→WAIT</dt><dd>{c.holidayThinStale}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Stale, feed-failure suspect</dt><dd style={{ color: c.feedFailureSuspect ? "var(--red)" : undefined }}>{c.feedFailureSuspect}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Incomplete candles→WAIT</dt><dd>{c.incompleteCandles}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">Invalid timestamp→WAIT</dt><dd>{c.timestampInvalid}</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--dim)]">OTC</dt><dd>DATA UNAVAILABLE</dd></div>
        </dl>
        <p className="mono mt-2 text-[11px] text-[var(--dim)]">
          Counts reconcile: fresh {c.fresh} + stale→WAIT {c.stale} + unavailable {c.unavailable} = {c.fresh + c.stale + c.unavailable} of {c.total} pairs
          {c.fresh + c.stale + c.unavailable === c.total ? " ✓" : " ✗"} · UP {c.up} + DOWN {c.down} + WAIT {c.wait} = {c.up + c.down + c.wait}
          {c.up + c.down + c.wait === c.total ? " ✓" : " ✗"} · stale or unavailable feeds always show WAIT, never a live signal.
          {" "}Both Yahoo hosts (query1 + query2) are redundancy, not independent sources: fetched in parallel, fresher row wins per pair; one host failing falls back to the other, both failing is DATA UNAVAILABLE. Market status is per instrument: scheduled weekend closure and fixed-date holiday thinness (either currency) are distinguished from stale-while-open feed-failure suspects; stale, closed, incomplete-candle and invalid-timestamp pairs always WAIT and freshness gates are not loosened. Independent-source check 25 Dec: Frankfurter/ECB daily reference dated 2026-12-24 (EURUSD 1.0695) and exchangerate-api daily update — daily only, so no permitted free source can verify intraday Yahoo timestamps; that limit is stated, not papered over. No fresher free keyless intraday feed exists (daily-only alternatives, 3 req/hour keyless cap) — stale Christmas-market feeds stay WAIT, never fabricated.
        </p>
        {admin && (
          <p className="mono mt-1 text-[11px] text-[var(--dim)]" aria-label="Settlement delay diagnostics">
            Settlement: {admin.settlement.map((d) => `${d.tracker} ${d.pending} pending${d.overduePending ? ` (${d.overduePending} overdue)` : ""}, ${d.unresolved} unresolved${d.medianSettleDelaySec !== null ? `, median settle delay ${d.medianSettleDelaySec}s` : ""}`).join(" · ")}
            {" "}· a due settlement forces a fresh scan (cache never delays it); exits outside the window become UNRESOLVED, never relabeled.
          </p>
        )}
        <p className="mt-3 text-sm text-[var(--dim)]">
          <span className="font-bold text-[var(--text)]">One owner action for evidence:</span> tap
          “Export ALL trackers (one file)” below, then “Share file”, and send that single file in the
          Trading chat. No separate CSV/JSON per tracker is needed anymore.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-label="Export all trackers as one bundle file" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("bundle"); }} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50">{exportingFormat === "bundle" ? "Exporting bundle…" : "Export ALL trackers JSON + audit (one file)"}</button>
          <button type="button" aria-label="Export all trackers as one CSV bundle file" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("bundle-csv"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent)] disabled:opacity-50">{exportingFormat === "bundle-csv" ? "Exporting CSV bundle…" : "Export ALL trackers CSV (one file)"}</button>
          <button type="button" aria-label="Export full signal history as CSV" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("csv"); }} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "csv" ? "Exporting CSV…" : `Export ALL history CSV${admin ? ` (${admin.stats.total} rows)` : ""}`}</button>
          <button type="button" aria-label="Export full signal history as JSON" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("json"); }} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "json" ? "Exporting JSON…" : `Export ALL history JSON${admin ? ` (${admin.stats.total} rows)` : ""}`}</button>
          <button type="button" aria-label="Settle pending records now" onClick={onSettle} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Settle pending</button>
          {confirmReset
            ? <button type="button" aria-label="Confirm clear paper log" onClick={() => { onResetPaper(); setConfirmReset(false); }} className="rounded-lg bg-[var(--red)] px-4 py-2 text-sm font-bold text-black">Confirm clear paper log</button>
            : <button type="button" aria-label="Clear paper log" onClick={() => setConfirmReset(true)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--red)]">Clear paper log</button>}
        </div>
        {exporting && (
          <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm">
            {exportingFormat === "bundle" || exportingFormat === "bundle-csv" ? "Exporting all trackers as one bundle file… one moment." : `Exporting all history as ${(exportingFormat ?? "").toUpperCase()}… one moment.`}
          </p>
        )}
        {exportError && !exporting && (
          <p role="alert" className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">{exportError}</p>
        )}
        {exportResult && !exporting && !exportResult.filename.includes("shadow") && (
          <div role="status" className="mt-3 rounded-lg border border-[var(--green)] bg-[var(--bg)] px-3 py-3">
            <p className="text-sm">
              <span className="font-bold" style={{ color: "var(--green)" }}>✓ Export ready</span> — {exportResult.rowCount} of {exportResult.historyCount} rows
              ({exportResult.format.toUpperCase()}, {(new Blob([exportResult.content]).size / 1024).toFixed(1)} KB), {fmtTime(exportResult.exportedAt)} Dubai.
            </p>
            <p className="mono mt-1 break-all text-xs text-[var(--dim)]">{exportResult.filename}</p>
            <p className="mono mt-1 break-all text-[11px] text-[var(--dim)]">
              SHA-256 {exportResult.sha256} · rows exported {exportResult.rowCount} = history rows {exportResult.historyCount}
              {exportResult.rowCount === exportResult.historyCount ? " ✓ reconciled" : " ✗ MISMATCH"}
            </p>
            <p className="mt-1 text-xs text-[var(--dim)]">
              If the file did not download by itself (iPhone often blocks it), tap one of these:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" aria-label="Download export file" onClick={downloadExport} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Download file</button>
              <button type="button" aria-label="Share export file" onClick={() => void shareExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Share file</button>
              <button type="button" aria-label="Copy all export rows" onClick={() => void copyExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Copy all</button>
              <button type="button" aria-label="Open export file in new tab" onClick={openExport} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Open file</button>
              <button type="button" aria-label={showExportText ? "Hide export text" : "Show export text"} aria-pressed={showExportText} onClick={() => setShowExportText(!showExportText)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]">{showExportText ? "Hide text" : "Show text"}</button>
            </div>
            {exportFeedback && <p role="status" className="mt-2 text-sm">{exportFeedback}</p>}
            {showExportText && (
              <textarea aria-label="Full export text" readOnly value={exportResult.content} rows={8}
                onFocus={(e) => e.currentTarget.select()}
                className="mono mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[11px] outline-none" />
            )}
          </div>
        )}
        <p className="mt-2 text-xs text-[var(--dim)]">
          Export is owner-only and contains <span className="text-[var(--text)]">every</span> recorded signal-history row
          (the list below shows only the latest 100), with all fields: id, pair, timeframe, direction, score, confidence,
          entry/settlement price, signal/eval/source (feed)/candle/settlement/exit-feed timestamps, feed age, status and note.
          Paper/demo only — NOT APPROVED.
        </p>
      </section>

      {admin?.audit && (
        <section aria-label="Audit and reconciliation" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="serif text-xl text-[var(--accent)]">Audit & Reconciliation — frozen cohorts, no new version</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">{admin.audit.edgeStatement} {admin.audit.noNewStrategyVersion}</p>
          <p className="mono mt-2 text-xs text-[var(--dim)]">
            Live now: full history {admin.audit.reconciliation.fullHistory.wins}W/{admin.audit.reconciliation.fullHistory.losses}L/{admin.audit.reconciliation.fullHistory.draws}D
            ({admin.audit.reconciliation.fullHistory.winRate ?? "—"}% decided, n={admin.audit.reconciliation.fullHistory.decided}) ·
            pre-v3 {admin.audit.reconciliation.preV3Momentum.wins}W/{admin.audit.reconciliation.preV3Momentum.losses}L
            ({admin.audit.reconciliation.preV3Momentum.winRate ?? "—"}%) ·
            v3-only {admin.audit.reconciliation.v3Only.wins}W/{admin.audit.reconciliation.v3Only.losses}L/{admin.audit.reconciliation.v3Only.draws}D
            ({admin.audit.reconciliation.v3Only.winRate ?? "—"}% decided, CI {admin.audit.reconciliation.v3Only.ciLow ?? "—"}–{admin.audit.reconciliation.v3Only.ciHigh ?? "—"}).
            Reviewer snapshot reference: v3 cohort ~51% vs full-history 250W/313L — different filter (strategy), snapshot time and denominator, explained below. Denominator: decided = WIN+LOSS only.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--dim)]">
            {admin.audit.reconciliation.explanation.map((line: string) => <li key={line}>{line}</li>)}
          </ul>
          <h3 className="serif mt-4 text-base text-[var(--accent)]">Identical-window V3 vs shadow/V4/V5/V6</h3>
          <div className="mt-1 overflow-auto">
            <table className="mono w-full text-left text-[11px]">
              <thead><tr className="text-[var(--dim)]"><th className="py-1 pr-2 font-normal">Comparison (identical window)</th><th className="pr-2 font-normal">V3 W/L/D · win%</th><th className="pr-2 font-normal">Other W/L/D · win%</th><th className="font-normal">Window (UTC)</th></tr></thead>
              <tbody>
                {admin.audit.identicalWindowComparisons.map((w: any) => (
                  <tr key={w.other} className="border-t border-[var(--border)]">
                    <td className="py-1 pr-2">v3 vs {w.other}</td>
                    <td className="pr-2">{w.v3.wins}/{w.v3.losses}/{w.v3.draws} · {w.v3.winRate ?? "—"}% (n={w.v3.decided})</td>
                    <td className="pr-2">{w.otherStats.wins}/{w.otherStats.losses}/{w.otherStats.draws} · {w.otherStats.winRate ?? "—"}% (n={w.otherStats.decided})</td>
                    <td>{w.windowStartIso ? `${w.windowStartIso.slice(0,16)} → ${w.windowEndIso.slice(0,16)}` : "no overlap"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="serif mt-4 text-base text-[var(--accent)]">Per-cohort counts, unresolved reasons, leakage / duplicates / missing</h3>
          <div className="mt-1 overflow-auto">
            <table className="mono w-full text-left text-[11px]">
              <thead><tr className="text-[var(--dim)]"><th className="py-1 pr-2 font-normal">Cohort</th><th className="pr-2 font-normal">Total · W/L/D/P/U</th><th className="pr-2 font-normal">Win% decided (CI) · EV@80%</th><th className="pr-2 font-normal">Unresolved reasons</th><th className="font-normal">Leakage / duplicates / missing</th></tr></thead>
              <tbody>
                {admin.audit.trackers.map((t: any) => (
                  <tr key={t.tracker} className="border-t border-[var(--border)] align-top">
                    <td className="py-1 pr-2">{t.tracker}</td>
                    <td className="pr-2">{t.counts.total} · {t.counts.wins}/{t.counts.losses}/{t.counts.draws}/{t.counts.pending}/{t.counts.unresolved}</td>
                    <td className="pr-2">{t.counts.winRate ?? "—"}% ({t.counts.ciLow ?? "—"}–{t.counts.ciHigh ?? "—"}) · {t.counts.expectancy80 ?? "—"}</td>
                    <td className="pr-2">{Object.entries(t.unresolvedReasons).map(([k, v]: any) => `${k}: ${v}`).join("; ") || "none"}</td>
                    <td>{t.leakage.verdict}; futureFeed {t.leakage.futureFeed}, labelMismatch {t.leakage.labelMismatch}, exitOutOfWindow {t.leakage.exitOutOfWindow}, staleEntry {t.leakage.staleEntryFeed}; duplicate pair rows +{t.duplicates.duplicatePairRowsBeyondFirst}, shared-currency buckets {t.duplicates.sharedCurrencyBucketGroups}; overdue pending {t.missingOutcomes.pendingOverdue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">{admin.audit.prospectiveValidation} Full audit object, per-cohort counts and every row are in the JSON bundle export (SHA-256 shown after export); CSV bundle carries a tracker column on every row.</p>
        </section>
      )}

      <section className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">◆ SHADOW Strong Signals — separate tracker</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Parallel paper test, <span className="text-[var(--text)]">NOT APPROVED</span>. The frozen v3 audit below is
          untouched: shadow rows live in their own table with their own win/loss stats and export,
          and are never mixed into v3 counts. Stricter filters: Major/Minor pairs only (no exotics),
          5m only, feed age ≤15s, score ±3, RSI strong zone (trend up 55–68 / trend down 32–45),
          price extended 2–40bp from SMA20, 5-bar momentum ≥1.5bp with 3 of 5 moves aligned,
          volatility ≥0.5bp/bar, EMA separation ≥0.8bp. Direction is the same v3 fade.
          No strength is claimed until ≥100 decided shadow signals exist.
        </p>
        {adminPending && <p className="mt-2 text-sm text-[var(--dim)]">Loading shadow tracker…</p>}
        {admin && (
          <>
            <p className="mono mt-2 text-xs text-[var(--dim)]">
              {admin.shadow.strategy} · {admin.shadow.stats.total} recorded · {admin.shadow.stats.wins}W / {admin.shadow.stats.losses}L / {admin.shadow.stats.draws}D · {admin.shadow.stats.pending} pending · {admin.shadow.stats.unresolved} unresolved
              {admin.shadow.stats.winRate !== null
                ? ` · win rate ${admin.shadow.stats.winRate}% of decided (95% CI ${admin.shadow.stats.ciLow}–${admin.shadow.stats.ciHigh})`
                : " · win rate appears once shadow signals are decided"}
              {` · decided ${admin.shadow.stats.wins + admin.shadow.stats.losses}/100 needed before any judgement`}
            </p>
            <div className="mt-3 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">Shadow segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.shadow.segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group} · {g.label}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label="Export shadow strong signal history as CSV" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("shadow-csv"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "shadow-csv" ? "Exporting shadow CSV…" : `Export SHADOW CSV (${admin.shadow.stats.total} rows)`}</button>
              <button type="button" aria-label="Export shadow strong signal history as JSON" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("shadow-json"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "shadow-json" ? "Exporting shadow JSON…" : `Export SHADOW JSON (${admin.shadow.stats.total} rows)`}</button>
            </div>
            {exporting && (exportingFormat === "shadow-csv" || exportingFormat === "shadow-json") && (
              <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm">Exporting shadow history… one moment.</p>
            )}
            {exportError && !exporting && (
              <p role="alert" className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">{exportError}</p>
            )}
            {exportResult && !exporting && exportResult.filename.includes("shadow-strong") && (
              <div role="status" className="mt-3 rounded-lg border border-[var(--green)] bg-[var(--bg)] px-3 py-3">
                <p className="text-sm">
                  <span className="font-bold" style={{ color: "var(--green)" }}>✓ Shadow export ready</span> — {exportResult.rowCount} of {exportResult.historyCount} rows
                  ({exportResult.format.toUpperCase()}, {(new Blob([exportResult.content]).size / 1024).toFixed(1)} KB), {fmtTime(exportResult.exportedAt)} Dubai.
                </p>
                <p className="mono mt-1 break-all text-xs text-[var(--dim)]">{exportResult.filename}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-label="Download shadow export file" onClick={downloadExport} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Download file</button>
                  <button type="button" aria-label="Share shadow export file" onClick={() => void shareExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Share file</button>
                  <button type="button" aria-label="Copy all shadow export rows" onClick={() => void copyExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Copy all</button>
                  <button type="button" aria-label="Open shadow export file in new tab" onClick={openExport} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Open file</button>
                  <button type="button" aria-label={showExportText ? "Hide shadow export text" : "Show shadow export text"} aria-pressed={showExportText} onClick={() => setShowExportText(!showExportText)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]">{showExportText ? "Hide text" : "Show text"}</button>
                </div>
                {exportFeedback && <p role="status" className="mt-2 text-sm">{exportFeedback}</p>}
                {showExportText && (
                  <textarea aria-label="Full shadow export text" readOnly value={exportResult.content} rows={8}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mono mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[11px] outline-none" />
                )}
              </div>
            )}
            {admin.shadow.history.length === 0
              ? <p className="mt-3 text-sm text-[var(--dim)]">No shadow signals recorded yet. They appear automatically when a Major/Minor pair passes every stricter gate on a 5m scan — expect far fewer than v3 signals; that is the point. Keep the dashboard scanning (or the minute schedule running) so entries and settlements are captured.</p>
              : <ul className="mono mt-3 max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.shadow.history.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>{pairName(h.pair)}</span>
                      <span className="text-[var(--dim)]">{h.category}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span className="text-[var(--dim)]">trend {h.trendSignal} faded</span>
                      <span>{h.horizon}m</span>
                      <span className="text-[var(--dim)]">{fmtPrice(h.entryPrice)} → {fmtPrice(h.exitPrice)}</span>
                      <span className="text-[var(--dim)]">{fmtDateTime(h.signalTs)}{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="ml-auto font-bold" style={{ color: h.status === "WIN" ? "var(--green)" : h.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>{h.status}</span>
                      {h.gates && <span className="w-full text-[11px] text-[var(--dim)]">{fmtGates(h.gates)}</span>}
                    </li>
                  ))}
                </ul>}
          </>
        )}
      </section>


      <section className="rounded-2xl border border-[var(--green)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--green)]">◆ SHADOW v4 Quality-Gate — preregistered separate tracker</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          <span className="text-[var(--text)]">Hypothesis written before counting (24 Dec 2026), prospective only, NOT APPROVED.</span>{" "}
          Segment analysis (DATA-ANALYSIS.md) found no defensible category/direction/score/hour edge:
          at the 16:40 Dubai snapshot v3 was 48.9% decided (CI includes 50%) and shadow-strong 40.0% — neither showed an edge, and breakeven
          at an 80% payout is 55.6%. The defensible deficiencies were quality ones: 12.1% of settled v3
          signals were exact-price draws (concentrated in flat Minor pairs), shadow-strong's Major/Minor-only
          rule concentrated it in one regime (33/36 Minor-DOWN), and overlapping 5m windows shared currencies
          (110 currency-sharing pairs), so nominal n overstates independent bets. v4 therefore keeps the v3
          fade direction but quality-gates it: all categories, 5m only, feed age ≤10s, volatility ≥0.8bp/bar,
          at least 4 of 5 closes actually moved (anti-draw), SMA20 extension 1.5–25bp, momentum ≥1.0bp,
          RSI 52–68 / 32–48, EMA separation ≥0.5bp, and a 10-minute per-currency cooldown so v4 signals
          are more independent. Judged only after ≥100 independent non-draw (decided) v4 signals, with
          Wilson CI and payout expectancy. Hypothesis unproven; no improvement claimed.
        </p>
        {adminPending && <p className="mt-2 text-sm text-[var(--dim)]">Loading v4 tracker…</p>}
        {admin && (
          <>
            <p className="mono mt-2 text-xs text-[var(--dim)]">
              {admin.shadowV4.strategy} · {admin.shadowV4.stats.total} recorded · {admin.shadowV4.stats.wins}W / {admin.shadowV4.stats.losses}L / {admin.shadowV4.stats.draws}D · {admin.shadowV4.stats.pending} pending · {admin.shadowV4.stats.unresolved} unresolved
              {admin.shadowV4.stats.winRate !== null
                ? ` · win rate ${admin.shadowV4.stats.winRate}% of decided (95% CI ${admin.shadowV4.stats.ciLow}–${admin.shadowV4.stats.ciHigh})`
                : " · win rate appears once v4 signals are decided"}
              {admin.shadowV4.stats.expectancy80 !== null ? ` · expectancy at 80% payout ${admin.shadowV4.stats.expectancy80} per unit stake` : ""}
              {` · decided ${admin.shadowV4.stats.wins + admin.shadowV4.stats.losses}/100 independent non-draw needed before any judgement`}
            </p>
            <div className="mt-3 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">v4 segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.shadowV4.segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group} · {g.label}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label="Export shadow v4 signal history as CSV" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v4-csv"); }} className="rounded-lg border border-[var(--green)] px-4 py-2 text-sm text-[var(--green)] disabled:opacity-50">{exportingFormat === "v4-csv" ? "Exporting v4 CSV…" : `Export SHADOW v4 CSV (${admin.shadowV4.stats.total} rows)`}</button>
              <button type="button" aria-label="Export shadow v4 signal history as JSON" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v4-json"); }} className="rounded-lg border border-[var(--green)] px-4 py-2 text-sm text-[var(--green)] disabled:opacity-50">{exportingFormat === "v4-json" ? "Exporting v4 JSON…" : `Export SHADOW v4 JSON (${admin.shadowV4.stats.total} rows)`}</button>
            </div>
            {exporting && (exportingFormat === "v4-csv" || exportingFormat === "v4-json") && (
              <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm">Exporting v4 history… one moment.</p>
            )}
            {exportError && !exporting && (
              <p role="alert" className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">{exportError}</p>
            )}
            {exportResult && !exporting && exportResult.filename.includes("shadow-v4") && (
              <div role="status" className="mt-3 rounded-lg border border-[var(--green)] bg-[var(--bg)] px-3 py-3">
                <p className="text-sm">
                  <span className="font-bold" style={{ color: "var(--green)" }}>✓ v4 export ready</span> — {exportResult.rowCount} of {exportResult.historyCount} rows
                  ({exportResult.format.toUpperCase()}, {(new Blob([exportResult.content]).size / 1024).toFixed(1)} KB), {fmtTime(exportResult.exportedAt)} Dubai.
                </p>
                <p className="mono mt-1 break-all text-xs text-[var(--dim)]">{exportResult.filename}</p>
                <p className="mono mt-1 break-all text-[11px] text-[var(--dim)]">
                  SHA-256 {exportResult.sha256} · rows exported {exportResult.rowCount} = history rows {exportResult.historyCount}
                  {exportResult.rowCount === exportResult.historyCount ? " ✓ reconciled" : " ✗ MISMATCH"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-label="Download shadow v4 export file" onClick={downloadExport} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Download file</button>
                  <button type="button" aria-label="Share shadow v4 export file" onClick={() => void shareExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Share file</button>
                  <button type="button" aria-label="Copy all shadow v4 export rows" onClick={() => void copyExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Copy all</button>
                  <button type="button" aria-label="Open shadow v4 export file in new tab" onClick={openExport} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Open file</button>
                  <button type="button" aria-label={showExportText ? "Hide shadow v4 export text" : "Show shadow v4 export text"} aria-pressed={showExportText} onClick={() => setShowExportText(!showExportText)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]">{showExportText ? "Hide text" : "Show text"}</button>
                </div>
                {exportFeedback && <p role="status" className="mt-2 text-sm">{exportFeedback}</p>}
                {showExportText && (
                  <textarea aria-label="Full shadow v4 export text" readOnly value={exportResult.content} rows={8}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mono mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[11px] outline-none" />
                )}
              </div>
            )}
            {admin.shadowV4.history.length === 0
              ? <p className="mt-3 text-sm text-[var(--dim)]">No v4 signals recorded yet. They appear automatically when a pair passes every quality gate on a 5m scan (minute scheduler runs even with the dashboard closed). Expect fewer than v3 — the cooldown and anti-flat gates are deliberate.</p>
              : <ul className="mono mt-3 max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.shadowV4.history.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>{pairName(h.pair)}</span>
                      <span className="text-[var(--dim)]">{h.category}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span className="text-[var(--dim)]">trend {h.trendSignal} faded</span>
                      <span>{h.horizon}m</span>
                      <span className="text-[var(--dim)]">{fmtPrice(h.entryPrice)} → {fmtPrice(h.exitPrice)}</span>
                      <span className="text-[var(--dim)]">{fmtDateTime(h.signalTs)}{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="ml-auto font-bold" style={{ color: h.status === "WIN" ? "var(--green)" : h.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>{h.status}</span>
                      {h.gates && <span className="w-full text-[11px] text-[var(--dim)]">{fmtGates(h.gates)}</span>}
                    </li>
                  ))}
                </ul>}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">◆ SHADOW v5 Calm-Selection — preregistered separate tracker</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          <span className="text-[var(--text)]">Preregistered {admin ? `${fmtDateTime(admin.shadowV5.preregisteredAt)} Dubai (${admin.shadowV5.preregisteredAtIso})` : "2026-12-24T16:04:00Z"} — before any v5 counting. Prospective only, NOT APPROVED.</span>{" "}
          Segment analysis found no defensible category/direction/score/hour edge, so v5 is not tuned on the
          existing cohort. It tests a selection mechanism instead: the frozen v4 recorder sorts qualifying
          candidates by volatility (avgMoveBps) descending, so the most volatile pair wins a shared-currency
          cooldown slot. v5 inverts that adverse selection — Major/Minor only, 5m only, feed age ≤10s,
          avgMove band 0.6–2.5bp/bar (live but not spiking), anti-draw gate (≥4 of 5 closes moved),
          SMA20 extension 1.5–20bp, momentum 0.8–8bp, RSI 52–65 / 35–48, EMA separation ≥0.5bp,
          15-minute per-currency cooldown, and candidates ordered calmest-first (avgMoveBps ascending,
          then fresher feed) — never most-volatile-first. Session (Dubai) is recorded on every row.
          Direction stays the v3 fade. Judged only after ≥100 independent non-draw (decided) v5 outcomes,
          with Wilson CI and payout-adjusted expectancy at an assumed 80% payout (breakeven 55.6%).
          Hypothesis unproven; no improvement or edge claimed. v3, shadow-strong and v4 remain frozen and separate.
        </p>
        {adminPending && <p className="mt-2 text-sm text-[var(--dim)]">Loading v5 tracker…</p>}
        {admin && (
          <>
            <p className="mono mt-2 text-xs text-[var(--dim)]">
              {admin.shadowV5.strategy} · {admin.shadowV5.stats.total} recorded · {admin.shadowV5.stats.wins}W / {admin.shadowV5.stats.losses}L / {admin.shadowV5.stats.draws}D · {admin.shadowV5.stats.pending} pending · {admin.shadowV5.stats.unresolved} unresolved
              {admin.shadowV5.stats.winRate !== null
                ? ` · win rate ${admin.shadowV5.stats.winRate}% of decided (95% CI ${admin.shadowV5.stats.ciLow}–${admin.shadowV5.stats.ciHigh})`
                : " · win rate appears once v5 signals are decided"}
              {admin.shadowV5.stats.expectancy80 !== null ? ` · expectancy at 80% payout ${admin.shadowV5.stats.expectancy80} per unit stake` : ""}
              {` · decided ${admin.shadowV5.stats.wins + admin.shadowV5.stats.losses}/${admin.shadowV5.targetDecided} independent non-draw needed before any judgement`}
            </p>
            <div className="mt-3 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">v5 segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.shadowV5.segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group} · {g.label}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label="Export shadow v5 signal history as CSV" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v5-csv"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "v5-csv" ? "Exporting v5 CSV…" : `Export SHADOW v5 CSV (${admin.shadowV5.stats.total} rows)`}</button>
              <button type="button" aria-label="Export shadow v5 signal history as JSON" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v5-json"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "v5-json" ? "Exporting v5 JSON…" : `Export SHADOW v5 JSON (${admin.shadowV5.stats.total} rows)`}</button>
            </div>
            {exporting && (exportingFormat === "v5-csv" || exportingFormat === "v5-json") && (
              <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm">Exporting v5 history… one moment.</p>
            )}
            {exportError && !exporting && (
              <p role="alert" className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">{exportError}</p>
            )}
            {exportResult && !exporting && exportResult.filename.includes("shadow-v5") && (
              <div role="status" className="mt-3 rounded-lg border border-[var(--accent)] bg-[var(--bg)] px-3 py-3">
                <p className="text-sm">
                  <span className="font-bold" style={{ color: "var(--green)" }}>✓ v5 export ready</span> — {exportResult.rowCount} of {exportResult.historyCount} rows
                  ({exportResult.format.toUpperCase()}, {(new Blob([exportResult.content]).size / 1024).toFixed(1)} KB), {fmtTime(exportResult.exportedAt)} Dubai.
                </p>
                <p className="mono mt-1 break-all text-xs text-[var(--dim)]">{exportResult.filename}</p>
                <p className="mono mt-1 break-all text-[11px] text-[var(--dim)]">
                  SHA-256 {exportResult.sha256} · rows exported {exportResult.rowCount} = history rows {exportResult.historyCount}
                  {exportResult.rowCount === exportResult.historyCount ? " ✓ reconciled" : " ✗ MISMATCH"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-label="Download shadow v5 export file" onClick={downloadExport} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Download file</button>
                  <button type="button" aria-label="Share shadow v5 export file" onClick={() => void shareExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Share file</button>
                  <button type="button" aria-label="Copy all shadow v5 export rows" onClick={() => void copyExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Copy all</button>
                  <button type="button" aria-label="Open shadow v5 export file in new tab" onClick={openExport} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Open file</button>
                  <button type="button" aria-label={showExportText ? "Hide shadow v5 export text" : "Show shadow v5 export text"} aria-pressed={showExportText} onClick={() => setShowExportText(!showExportText)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]">{showExportText ? "Hide text" : "Show text"}</button>
                </div>
                {exportFeedback && <p role="status" className="mt-2 text-sm">{exportFeedback}</p>}
                {showExportText && (
                  <textarea aria-label="Full shadow v5 export text" readOnly value={exportResult.content} rows={8}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mono mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[11px] outline-none" />
                )}
              </div>
            )}
            {admin.shadowV5.history.length === 0
              ? <p className="mt-3 text-sm text-[var(--dim)]">No v5 signals recorded yet — counting started prospectively at preregistration. They appear automatically when a Major/Minor pair passes every calm-selection gate on a 5m scan (minute scheduler runs even with the dashboard closed). Expect fewer than v3/v4 — the calm band and 15-minute cooldown are deliberate.</p>
              : <ul className="mono mt-3 max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.shadowV5.history.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>{pairName(h.pair)}</span>
                      <span className="text-[var(--dim)]">{h.category}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span className="text-[var(--dim)]">trend {h.trendSignal} faded</span>
                      <span>{h.horizon}m</span>
                      {h.session && <span className="text-[var(--dim)]">{h.session}</span>}
                      <span className="text-[var(--dim)]">{fmtPrice(h.entryPrice)} → {fmtPrice(h.exitPrice)}</span>
                      <span className="text-[var(--dim)]">{fmtDateTime(h.signalTs)}{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="ml-auto font-bold" style={{ color: h.status === "WIN" ? "var(--green)" : h.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>{h.status}</span>
                      {h.gates && <span className="w-full text-[11px] text-[var(--dim)]">{fmtGates(h.gates)}</span>}
                    </li>
                  ))}
                </ul>}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">◆ SHADOW v6 Turn-Confirmation — preregistered separate tracker</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          <span className="text-[var(--text)]">Preregistered {admin ? `${fmtDateTime(admin.shadowV6.preregisteredAt)} Dubai (${admin.shadowV6.preregisteredAtIso})` : "2026-12-24T18:10:00Z"} — before any v6 counting. Prospective only, NOT APPROVED.</span>{" "}
          Full-cohort analysis (DATA-ANALYSIS.md): v3 51.0% decided, shadow-strong 50.0%
          (first 100 settled 43W/43L/14D), v4 46.3%, v5 collecting — no tracker shows an
          edge against the 55.6% breakeven at an 80% payout, and no direction/category/
          session/feed-age segment was defensibly different, so v6 is not tuned on those
          cohorts. It tests entry timing instead: every frozen tracker fades the trend
          extension while the last completed candle is still moving with the trend.
          v6 requires turn confirmation — all categories, 5m only, feed age ≤10s,
          extension 1.5–25bp and 5-bar momentum 0.8–10bp still with the trend, AND the
          most recent completed candle already moved 0.2–6bp against the trend —
          plus anti-draw gate (≥4 of 5 closes moved), avgMove band 0.6–4bp/bar,
          RSI 52–68 / 32–48, EMA separation ≥0.5bp, 15-minute per-currency cooldown,
          candidates ordered freshest-feed-first (never volatility/momentum ranked).
          Session (Dubai) is recorded on every row. Direction stays the v3 fade.
          Judged only after ≥100 independent non-draw (decided) v6 outcomes, with
          Wilson CI and payout-adjusted expectancy at an assumed 80% payout.
          Hypothesis unproven; no improvement or edge claimed. v3, shadow-strong,
          v4 and v5 remain frozen and separate.
        </p>
        {adminPending && <p className="mt-2 text-sm text-[var(--dim)]">Loading v6 tracker…</p>}
        {admin && (
          <>
            <p className="mono mt-2 text-xs text-[var(--dim)]">
              {admin.shadowV6.strategy} · {admin.shadowV6.stats.total} recorded · {admin.shadowV6.stats.wins}W / {admin.shadowV6.stats.losses}L / {admin.shadowV6.stats.draws}D · {admin.shadowV6.stats.pending} pending · {admin.shadowV6.stats.unresolved} unresolved
              {admin.shadowV6.stats.winRate !== null
                ? ` · win rate ${admin.shadowV6.stats.winRate}% of decided (95% CI ${admin.shadowV6.stats.ciLow}–${admin.shadowV6.stats.ciHigh})`
                : " · win rate appears once v6 signals are decided"}
              {admin.shadowV6.stats.expectancy80 !== null ? ` · expectancy at 80% payout ${admin.shadowV6.stats.expectancy80} per unit stake` : ""}
              {` · decided ${admin.shadowV6.stats.wins + admin.shadowV6.stats.losses}/${admin.shadowV6.targetDecided} independent non-draw needed before any judgement`}
            </p>
            <div className="mt-3 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">v6 segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.shadowV6.segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group} · {g.label}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label="Export shadow v6 signal history as CSV" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v6-csv"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "v6-csv" ? "Exporting v6 CSV…" : `Export SHADOW v6 CSV (${admin.shadowV6.stats.total} rows)`}</button>
              <button type="button" aria-label="Export shadow v6 signal history as JSON" disabled={exporting} onClick={() => { setExportFeedback(""); setShowExportText(false); onExport("v6-json"); }} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)] disabled:opacity-50">{exportingFormat === "v6-json" ? "Exporting v6 JSON…" : `Export SHADOW v6 JSON (${admin.shadowV6.stats.total} rows)`}</button>
            </div>
            {exporting && (exportingFormat === "v6-csv" || exportingFormat === "v6-json") && (
              <p role="status" className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm">Exporting v6 history… one moment.</p>
            )}
            {exportError && !exporting && (
              <p role="alert" className="mt-3 rounded-lg border border-[var(--red)] px-3 py-2 text-sm text-[var(--red)]">{exportError}</p>
            )}
            {exportResult && !exporting && exportResult.filename.includes("shadow-v6") && (
              <div role="status" className="mt-3 rounded-lg border border-[var(--accent)] bg-[var(--bg)] px-3 py-3">
                <p className="text-sm">
                  <span className="font-bold" style={{ color: "var(--green)" }}>✓ v6 export ready</span> — {exportResult.rowCount} of {exportResult.historyCount} rows
                  ({exportResult.format.toUpperCase()}, {(new Blob([exportResult.content]).size / 1024).toFixed(1)} KB), {fmtTime(exportResult.exportedAt)} Dubai.
                </p>
                <p className="mono mt-1 break-all text-xs text-[var(--dim)]">{exportResult.filename}</p>
                <p className="mono mt-1 break-all text-[11px] text-[var(--dim)]">
                  SHA-256 {exportResult.sha256} · rows exported {exportResult.rowCount} = history rows {exportResult.historyCount}
                  {exportResult.rowCount === exportResult.historyCount ? " ✓ reconciled" : " ✗ MISMATCH"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-label="Download shadow v6 export file" onClick={downloadExport} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">Download file</button>
                  <button type="button" aria-label="Share shadow v6 export file" onClick={() => void shareExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Share file</button>
                  <button type="button" aria-label="Copy all shadow v6 export rows" onClick={() => void copyExport()} className="rounded-lg border border-[var(--accent)] px-4 py-2 text-sm text-[var(--accent)]">Copy all</button>
                  <button type="button" aria-label="Open shadow v6 export file in new tab" onClick={openExport} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">Open file</button>
                  <button type="button" aria-label={showExportText ? "Hide shadow v6 export text" : "Show shadow v6 export text"} aria-pressed={showExportText} onClick={() => setShowExportText(!showExportText)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]">{showExportText ? "Hide text" : "Show text"}</button>
                </div>
                {exportFeedback && <p role="status" className="mt-2 text-sm">{exportFeedback}</p>}
                {showExportText && (
                  <textarea aria-label="Full shadow v6 export text" readOnly value={exportResult.content} rows={8}
                    onFocus={(e) => e.currentTarget.select()}
                    className="mono mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[11px] outline-none" />
                )}
              </div>
            )}
            {admin.shadowV6.history.length === 0
              ? <p className="mt-3 text-sm text-[var(--dim)]">No v6 signals recorded yet — counting started prospectively at preregistration. They appear automatically when a pair passes every turn-confirmation gate on a 5m scan (minute scheduler runs even with the dashboard closed). Expect fewer than v3/v4 — the turn gate and 15-minute cooldown are deliberate.</p>
              : <ul className="mono mt-3 max-h-96 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.shadowV6.history.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>{pairName(h.pair)}</span>
                      <span className="text-[var(--dim)]">{h.category}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span className="text-[var(--dim)]">trend {h.trendSignal} faded</span>
                      <span>{h.horizon}m</span>
                      {h.session && <span className="text-[var(--dim)]">{h.session}</span>}
                      <span className="text-[var(--dim)]">{fmtPrice(h.entryPrice)} → {fmtPrice(h.exitPrice)}</span>
                      <span className="text-[var(--dim)]">{fmtDateTime(h.signalTs)}{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="ml-auto font-bold" style={{ color: h.status === "WIN" ? "var(--green)" : h.status === "LOSS" ? "var(--red)" : "var(--dim)" }}>{h.status}</span>
                      {h.gates && <span className="w-full text-[11px] text-[var(--dim)]">{fmtGates(h.gates)}</span>}
                    </li>
                  ))}
                </ul>}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="serif text-xl text-[var(--accent)]">Segment Analysis & Diagnostics</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Exploratory only — <span className="text-[var(--text)]">multiple-testing caveat:</span> with this many
          segments, some will look good or bad by chance; no segment below is cherry-picked into a rule.
          Win% denominator is wins+losses; draws/pending/unresolved stay visible. Signals are not fully
          independent (overlapping 5m windows, shared currencies across batches), so Wilson CIs are
          optimistic — true uncertainty is wider (cluster-aware caveat). Full tables, dependence audit
          and unresolved investigation: DATA-ANALYSIS.md in the source. Paper/demo only, NOT APPROVED.
        </p>
        <p className="mt-2 text-sm text-[var(--dim)]">
          <span className="text-[var(--text)]">Automatic settlement:</span> a minute scheduler
          (quotex-signal-scan-minute) runs the 5m scan every minute even with the dashboard closed, so
          recording and settlement do not depend on the UI being open. Settlement is idempotent and
          restart-safe (stored timestamps + fresh price only), exits must land in-window or the row
          becomes UNRESOLVED — never retroactively relabeled, never a fabricated price. Limitation:
          if scans gap by more than the 90s settlement window (scheduler delay, feed outage), rows go
          UNRESOLVED and are excluded, which can bias the settled sample toward liquid pairs/times.
        </p>
        {admin && (
          <>
            <div className="mt-3 max-h-96 overflow-auto">
              <table className="mono w-full text-left text-[11px]">
                <thead><tr className="text-[var(--dim)]">
                  <th className="py-1 pr-2 font-normal">v3-only segment</th><th className="pr-2 font-normal">n</th>
                  <th className="pr-2 font-normal">W</th><th className="pr-2 font-normal">L</th>
                  <th className="pr-2 font-normal">D</th><th className="pr-2 font-normal">Pend</th>
                  <th className="pr-2 font-normal">Unres</th><th className="font-normal">Win% decided (95% CI)</th>
                </tr></thead>
                <tbody>
                  {admin.v3Segments.map((g) => (
                    <tr key={`${g.group}:${g.label}`} className="border-t border-[var(--border)]">
                      <td className="py-1 pr-2">{g.group} · {g.label}</td>
                      <td className="pr-2">{g.n}</td><td className="pr-2" style={{ color: "var(--green)" }}>{g.wins}</td>
                      <td className="pr-2" style={{ color: "var(--red)" }}>{g.losses}</td><td className="pr-2">{g.draws}</td>
                      <td className="pr-2">{g.pending}</td><td className="pr-2">{g.unresolved}</td>
                      <td>{g.winRate === null ? "—" : `${g.winRate}% (${g.ciLow}–${g.ciHigh})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3 className="serif mt-4 text-lg text-[var(--accent)]">v3 Unresolved ({admin.unresolvedV3.length}) — missingness audit</h3>
            <p className="mt-1 text-xs text-[var(--dim)]">
              Every unresolved v3 row, with reason and timestamps. These are excluded from win rates;
              because missingness clusters in scan gaps and less-liquid pairs, the settled sample may
              over-represent liquid pairs and well-scanned times (missingness bias) — treat win% as
              conditional on settlement, not unconditional.
            </p>
            {admin.unresolvedV3.length === 0
              ? <p className="mt-2 text-sm text-[var(--dim)]">No unresolved v3 rows.</p>
              : <ul className="mono mt-2 max-h-80 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                  {admin.unresolvedV3.map((h) => (
                    <li key={h.id} className="flex flex-wrap gap-x-3 py-2">
                      <span>#{h.id} {pairName(h.pair)}</span>
                      <span className="text-[var(--dim)]">{h.category}</span>
                      <span style={{ color: sigColor(h.signal) }}>{sigArrow(h.signal)} {h.signal}</span>
                      <span className="text-[var(--dim)]">entry {fmtPrice(h.entryPrice)}</span>
                      <span className="text-[var(--dim)]">signal {fmtDateTime(h.signalTs)} · eval {fmtTime(h.evalTs)} · marked {h.settleTs ? fmtDateTime(h.settleTs) : "—"} Dubai{h.feedAgeSec !== null ? ` · feed ${h.feedAgeSec}s` : ""}</span>
                      <span className="w-full text-[11px] text-[var(--dim)]">{h.note ?? "Settlement window missed; not labeled win/loss."}</span>
                    </li>
                  ))}
                </ul>}
          </>
        )}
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
                      <span className="text-[var(--dim)]">{h.strategy ?? "pre-v3-momentum"}</span>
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

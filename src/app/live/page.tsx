"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Radio, Lock, ArrowLeft, LogOut, Smartphone, Monitor, Trophy, Clock } from "lucide-react";

interface LaneRow {
  lane: number;
  name?: string;
  club?: string;
  seedTime?: string;
  time?: string;
  splitTime?: string;
  reaction?: string;
  rank?: number | null;
  status?: string;
  recordTag?: string;
  relaySwimmers?: string[] | null;
  activeLeg?: number;
}

interface LivePayload {
  effectiveMode?: string;
  mode?: string;
  competitionName?: string;
  venueName?: string;
  eventNumber?: number;
  heatNumber?: number;
  eventName?: string;
  roundName?: string;
  clock?: string;
  clockRunning?: boolean;
  lastTrigger?: { side?: string; lane?: number; type?: string; abbr?: string; value?: string } | null;
  presentation?: { lane?: number; name?: string; club?: string; clubLogo?: string; photo?: string; seedTime?: string; eventName?: string } | null;
  standings?: {
    title?: string;
    mode?: string;
    teams?: Array<{ code: string; name?: string; points: number; logo?: string }>;
    topSwimmer?: { name?: string; club?: string; points?: number } | null;
  } | null;
  lanes?: LaneRow[];
  operator?: {
    sportMode?: string;
    isOfficial?: boolean;
    customMessage?: string;
    podiumStep?: number;
    marketingText?: string;
  };
  waterpolo?: {
    homeName?: string;
    awayName?: string;
    homeScore?: number;
    awayScore?: number;
    period?: number;
    periodClockSec?: number;
    shotClockSec?: number;
    possession?: string;
    homeTimeouts?: number;
    awayTimeouts?: number;
    homeExclusionSec?: number;
    awayExclusionSec?: number;
    statusText?: string;
  };
  fluxaSport?: {
    profile?: { name?: string; mode?: string };
    formattedMainClock?: string;
    formattedShotClock?: string;
    periodLabel?: string;
    homeName?: string;
    awayName?: string;
    homeScore?: number;
    awayScore?: number;
    homeFouls?: number;
    awayFouls?: number;
    matchTitle?: string;
  };
}

function fmtSec(sec?: number) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function SportWatermark({ kind }: { kind: "SWIM" | "WATERPOLO" | "COURT" | "KAYAK" }) {
  if (kind === "WATERPOLO") {
    return (
      <svg className="w-[460px] h-[460px] text-cyan-500/[0.13]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.5 10c5 2.5 12 2.5 17 0M12 3v18M5.5 6.5c3.5 1.8 9.5 1.8 13 0" />
      </svg>
    );
  }
  if (kind === "KAYAK") {
    return (
      <svg className="w-[480px] h-[480px] text-emerald-500/[0.13]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M2 16c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0" />
        <path d="M4 12l16-4-4 5-12-1z" />
        <path d="M9 5l6 14" />
      </svg>
    );
  }
  if (kind === "COURT") {
    return (
      <svg className="w-[460px] h-[460px] text-amber-500/[0.13]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3v18M6 6c3.5 3.5 3.5 8.5 0 12M18 6c-3.5 3.5-3.5 8.5 0 12" />
      </svg>
    );
  }
  return (
    <svg className="w-[480px] h-[480px] text-sky-500/[0.14]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M2 17c2.5 1.8 4.5 1.8 7 0s4.5-1.8 7 0 4.5 1.8 6 0" />
      <circle cx="16" cy="7" r="2.2" />
      <path d="M4 13l5.5-3.5 4 2.2 4.5-1.2" />
    </svg>
  );
}

export default function LivePage() {
  const [pinInput, setPinInput] = useState("");
  const [activePin, setActivePin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<LivePayload | null>(null);
  const [lastSync, setLastSync] = useState<number>(0);
  const [layoutMode, setLayoutMode] = useState<"auto" | "portrait" | "landscape">("auto");

  const fetchState = useCallback(async (pin: string) => {
    try {
      let vid = localStorage.getItem("fluxa_viewer_id") || "";
      if (!vid) {
        vid = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `v_${Math.random().toString(36).slice(2)}_${Date.now()}`;
        localStorage.setItem("fluxa_viewer_id", vid);
      }
      const res = await fetch(`/api/live/state?pin=${encodeURIComponent(pin)}&vid=${encodeURIComponent(vid)}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Prenos nije aktivan.");
        setPayload(null);
        return false;
      }
      setError("");
      setPayload(json.payload || null);
      setLastSync(Date.now());
      return true;
    } catch {
      setError("Greška u mreži. Pokušavam ponovo...");
      return false;
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlPin = params.get("pin") || localStorage.getItem("fluxa_live_pin") || "";
    if (urlPin) {
      setPinInput(urlPin);
      setActivePin(urlPin);
    }
  }, []);

  useEffect(() => {
    if (!activePin) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      await fetchState(activePin);
    };
    tick();
    const id = setInterval(tick, 600);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [activePin, fetchState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinInput.trim().toUpperCase();
    if (clean.length < 4) {
      setError("Unesite važeću šifru takmičenja (min 4 znaka).");
      return;
    }
    setLoading(true);
    setError("");
    const ok = await fetchState(clean);
    setLoading(false);
    if (ok) {
      localStorage.setItem("fluxa_live_pin", clean);
      setActivePin(clean);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("fluxa_live_pin");
    setActivePin("");
    setPayload(null);
    setError("");
  };

  if (!activePin || (!payload && error)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-cyan-50 text-slate-900 flex flex-col">
        <header className="border-b border-slate-200 bg-white/90 backdrop-blur px-4 sm:px-8 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm font-bold text-slate-700 hover:text-sky-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>FLUXA.ba</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            LIVE SEMAFOR
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">FluxaTiming Live</h1>
                <p className="text-xs text-slate-500">Unesite šifru takmičenja za praćenje rezultata uživo</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Šifra takmičenja (PIN)
              </label>
              <input
                type="text"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                placeholder="npr. 482910"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-center font-mono text-xl tracking-[0.2em] uppercase focus:outline-none focus:border-sky-500"
                autoFocus
              />
            </div>

            {error && (
              <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer shadow-sm"
            >
              {loading ? "Provjeravam..." : "Prati Uživo"}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const mode = payload?.effectiveMode || payload?.mode || "AUTO";
  const sportMode = payload?.operator?.sportMode || "SWIMMING";
  const fsData = payload?.fluxaSport;
  const wp = payload?.waterpolo;
  const isFluxaSport = Boolean(fsData && fsData.profile);
  const isWaterpolo = !isFluxaSport && sportMode === "WATERPOLO" && Boolean(wp);

  let themeBg = "from-sky-50 via-white to-cyan-50";
  let accentBorder = "border-sky-200";
  let watermarkKind: "SWIM" | "WATERPOLO" | "COURT" | "KAYAK" = "SWIM";
  if (isWaterpolo) {
    themeBg = "from-cyan-50 via-white to-sky-50";
    accentBorder = "border-cyan-200";
    watermarkKind = "WATERPOLO";
  } else if (isFluxaSport) {
    const pName = (fsData?.profile?.name || "").toLowerCase();
    if (pName.includes("kajak") || pName.includes("chrono") || pName.includes("ski")) {
      themeBg = "from-emerald-50 via-white to-teal-50";
      accentBorder = "border-emerald-200";
      watermarkKind = "KAYAK";
    } else {
      themeBg = "from-amber-50 via-white to-orange-50";
      accentBorder = "border-amber-200";
      watermarkKind = "COURT";
    }
  }

  const lanes = [...(payload?.lanes || [])];
  if (mode === "RESULTS" || mode === "PODIUM" || mode === "MEDAL_CEREMONY") {
    const grp = (r: LaneRow) => {
      if (!r.name?.trim()) return 5;
      const st = (r.status || "").toUpperCase();
      if (!st && (r.rank != null || r.time)) return 0;
      if (st === "DNF") return 1;
      if (st === "DQ" || st === "DSQ") return 2;
      if (st === "DNS") return 3;
      return 4;
    };
    lanes.sort((a, b) => {
      const ga = grp(a);
      const gb = grp(b);
      if (ga !== gb) return ga - gb;
      return (a.rank ?? 999) - (b.rank ?? 999) || a.lane - b.lane;
    });
  }

  const allFinished =
    lanes.some((r) => Boolean(r.name?.trim())) &&
    lanes.every((r) => !r.name?.trim() || Boolean(r.time) || Boolean(r.status));
  const showMedalColors = mode === "RESULTS" || (mode === "RACING" && allFinished);
  const isForceLandscape = layoutMode === "landscape";
  const isForcePortrait = layoutMode === "portrait";
  const isSpecialPause = mode === "PACE_CLOCK" || mode === "SYSTEM_TEST" || mode === "PAUSE" || mode === "IDLE_BRAND";
  const isPodium = mode === "PODIUM" || mode === "MEDAL_CEREMONY";
  const podiumStep = payload?.operator?.podiumStep ?? 3;

  return (
    <div className={`min-h-screen bg-gradient-to-br ${themeBg} text-slate-900 flex flex-col select-none relative overflow-x-hidden`}>
      {/* Subtle Sport Watermark */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-0">
        <SportWatermark kind={watermarkKind} />
      </div>

      {/* Top Bar */}
      <header className="border-b border-slate-200/90 bg-white/90 backdrop-blur px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            LIVE
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
            {isFluxaSport
              ? fsData?.matchTitle || fsData?.profile?.name || "FluxaTiming"
              : payload?.competitionName || payload?.venueName || "FluxaTiming Live"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLayoutMode(layoutMode === "portrait" ? "landscape" : layoutMode === "landscape" ? "auto" : "portrait")}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
            title="Promijeni prikaz (Auto / Portrait / Landscape)"
          >
            {layoutMode === "portrait" ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{layoutMode.toUpperCase()}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
            title="Promijeni šifru"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Izlaz</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-3 sm:p-5 max-w-6xl w-full mx-auto flex flex-col gap-3 relative z-10">
        {mode === "MESSAGE" && payload?.operator?.customMessage ? (
          <div className={`flex-1 flex items-center justify-center bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-8 text-center shadow-sm`}>
            <p className="text-2xl sm:text-4xl font-black text-sky-700">{payload.operator.customMessage}</p>
          </div>
        ) : mode === "MARKETING" ? (
          <div className={`flex-1 flex flex-col items-center justify-center bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-8 text-center shadow-sm gap-3`}>
            <span className="text-xs font-bold uppercase tracking-widest text-purple-600">Pauza · Marketing</span>
            <p className="text-xl sm:text-3xl font-extrabold text-slate-800">
              {payload?.operator?.marketingText || payload?.operator?.customMessage || "Dobrodošli na takmičenje!"}
            </p>
          </div>
        ) : mode === "SYSTEM_TEST" && payload?.lastTrigger ? (
          (() => {
            const trig = payload.lastTrigger!;
            const tType = (trig.type || "PANEL").toUpperCase();
            const badgeCls =
              tType === "BUTTON"
                ? "bg-rose-50 border-rose-300 text-rose-700"
                : tType === "BLOCK"
                ? "bg-blue-50 border-blue-300 text-blue-700"
                : "bg-amber-50 border-amber-300 text-amber-700";
            const abbr = trig.abbr || (tType === "BUTTON" ? "BT" : tType === "BLOCK" ? "SB" : "TP");
            return (
              <div className={`flex-1 flex flex-col items-center justify-center bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-8 text-center shadow-sm gap-4`}>
                <span className={`px-4 py-1.5 rounded-full border text-sm font-black uppercase ${badgeCls}`}>
                  {trig.side || "HA1"} · STAZA {trig.lane} · {abbr}
                </span>
                <div className="text-3xl sm:text-5xl font-black text-slate-900">
                  {tType === "BUTTON" ? "BUTTON (BT)" : tType === "BLOCK" ? "START BLOCK (SB)" : "TOUCH PANEL (TP)"}
                </div>
                {trig.value ? <div className="font-mono text-2xl font-bold text-slate-600">{trig.value}</div> : null}
              </div>
            );
          })()
        ) : mode === "PRESENTATION" && payload?.presentation?.name ? (
          <div className={`flex-1 flex items-center justify-center bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-6 sm:p-10 shadow-sm`}>
            <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-sky-600">
                  Staza {payload.presentation.lane} · {payload.presentation.eventName || payload.eventName || "Predstavljanje"}
                </div>
                <div className="text-2xl sm:text-4xl font-black text-slate-900 mt-1">{payload.presentation.name}</div>
                <div className="text-base font-bold text-slate-600 mt-1">{payload.presentation.club || ""}</div>
              </div>
              <div className="text-center sm:text-right px-5 py-3 rounded-xl bg-sky-50 border border-sky-200">
                <div className="text-[11px] font-bold uppercase text-sky-600">Prijava / PB</div>
                <div className="font-mono text-2xl sm:text-3xl font-black text-sky-800">{payload.presentation.seedTime || "—"}</div>
              </div>
            </div>
          </div>
        ) : mode === "TEAM_STANDINGS" && payload?.standings ? (
          <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-5 sm:p-7 shadow-sm space-y-4`}>
            <div className="text-sm font-black uppercase tracking-wider text-sky-700 border-b border-slate-200 pb-2">
              {payload.standings.title || "Ekipni plasman"}
            </div>
            <div className="divide-y divide-slate-200/80">
              {(payload.standings.teams || []).map((t, i) => (
                <div key={t.code} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-md font-mono text-xs font-black flex items-center justify-center ${i === 0 ? "bg-amber-400 text-slate-950" : "bg-slate-100 text-slate-700"}`}>
                      {i + 1}
                    </span>
                    <span className="font-extrabold text-base sm:text-lg text-slate-900">{t.name || t.code}</span>
                  </div>
                  <span className="font-mono text-lg font-black text-sky-700">{t.points} bod</span>
                </div>
              ))}
            </div>
            {payload.standings.topSwimmer?.name ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-bold text-amber-900">
                <span>Najuspješniji plivač: {payload.standings.topSwimmer.name} ({payload.standings.topSwimmer.club})</span>
                <span className="font-mono font-black">{payload.standings.topSwimmer.points} FINA</span>
              </div>
            ) : null}
          </div>
        ) : isSpecialPause ? (
          <div className={`flex-1 flex flex-col items-center justify-center bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-8 text-center shadow-sm gap-3`}>
            <Clock className="w-10 h-10 text-sky-500" />
            <h2 className="text-xl sm:text-3xl font-black text-slate-800">
              {mode === "SYSTEM_TEST" ? "Test sistema u toku" : "Pauza — Čekamo sljedeću trku"}
            </h2>
            <p className="text-sm text-slate-500">
              {payload?.competitionName || payload?.venueName || "FluxaTiming Live"}
            </p>
          </div>
        ) : isPodium ? (
          <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-5 sm:p-7 shadow-sm space-y-5`}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> Dodjela medalja
                </div>
                <div className="text-lg sm:text-2xl font-extrabold text-slate-900">{payload?.eventName || "Pobjedničko postolje"}</div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              {[
                { rank: 2, show: podiumStep >= 2, bg: "bg-slate-100 border-slate-300", badge: "bg-slate-400 text-white", label: "2. MJESTO" },
                { rank: 1, show: podiumStep >= 3, bg: "bg-amber-50 border-amber-300 sm:-translate-y-3", badge: "bg-amber-400 text-slate-950", label: "1. MJESTO" },
                { rank: 3, show: podiumStep >= 1, bg: "bg-orange-50 border-orange-200", badge: "bg-amber-700 text-white", label: "3. MJESTO" },
              ].map((slot) => {
                const winner = slot.show ? lanes.find((l) => l.rank === slot.rank) : null;
                return (
                  <div key={slot.rank} className={`rounded-2xl border p-4 text-center transition-all ${slot.bg}`}>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-black mb-2 ${slot.badge}`}>
                      {slot.label}
                    </span>
                    {winner ? (
                      <>
                        <div className="font-extrabold text-base sm:text-lg text-slate-900 truncate">{winner.name}</div>
                        <div className="text-xs text-slate-500 truncate">{winner.club}</div>
                        <div className="font-mono text-xl font-black text-sky-700 mt-1">{winner.time}</div>
                      </>
                    ) : (
                      <div className="py-4 text-xs text-slate-400 font-semibold">Čeka prozivku...</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : isFluxaSport && fsData ? (
          <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-4 sm:p-6 space-y-5 shadow-sm`}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600">
                {fsData.profile?.name || "SPORT"} · {fsData.periodLabel || "Q1"}
              </span>
              <span className="font-mono text-2xl sm:text-4xl font-black text-emerald-600">
                {fsData.formattedMainClock || "00:00"}
              </span>
            </div>
            <div className={`grid gap-4 ${isForcePortrait ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3 items-center"}`}>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-sm font-bold text-slate-600 truncate">{fsData.homeName || "DOMAĆIN"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-slate-900 mt-1">{fsData.homeScore ?? 0}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-[11px] font-bold uppercase text-slate-500">Napad / Sat</div>
                <div className="font-mono text-4xl sm:text-5xl font-black text-rose-600 mt-1">
                  {fsData.formattedShotClock || "--"}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-sm font-bold text-slate-600 truncate">{fsData.awayName || "GOST"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-slate-900 mt-1">{fsData.awayScore ?? 0}</div>
              </div>
            </div>
          </div>
        ) : isWaterpolo && wp ? (
          <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-4 sm:p-6 space-y-5 shadow-sm`}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="px-2.5 py-1 rounded bg-sky-100 text-sky-700 font-mono font-black text-sm">
                Q{wp.period || 1} {wp.statusText ? `· ${wp.statusText}` : ""}
              </span>
              <span className="font-mono text-3xl sm:text-5xl font-black text-slate-900">
                {fmtSec(wp.periodClockSec)}
              </span>
            </div>
            <div className={`grid gap-4 ${isForcePortrait ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3 items-center"}`}>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-slate-500">BIJELI</div>
                <div className="text-base font-extrabold text-slate-900 truncate">{wp.homeName || "DOMAĆIN"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-slate-900 mt-1">{wp.homeScore ?? 0}</div>
                {(wp.homeExclusionSec || 0) > 0 && (
                  <div className="mt-2 text-xs font-mono font-bold text-rose-600">Isklj: {wp.homeExclusionSec}s</div>
                )}
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-slate-500">NAPAD</div>
                <div className="font-mono text-4xl sm:text-5xl font-black text-rose-600 mt-1">{wp.shotClockSec ?? 30}</div>
              </div>
              <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-sky-700">PLAVI</div>
                <div className="text-base font-extrabold text-slate-900 truncate">{wp.awayName || "GOST"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-slate-900 mt-1">{wp.awayScore ?? 0}</div>
                {(wp.awayExclusionSec || 0) > 0 && (
                  <div className="mt-2 text-xs font-mono font-bold text-rose-600">Isklj: {wp.awayExclusionSec}s</div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* SWIMMING (Light optimistic theme — Portrait cards + Landscape full table) */
          <>
            <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm`}>
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-600 uppercase tracking-wider">
                  {payload?.eventNumber ? `Disciplina ${payload.eventNumber}` : "Plivanje"}
                  {payload?.heatNumber ? ` · Grupa ${payload.heatNumber}` : ""}
                  {mode === "RESULTS" ? (payload?.operator?.isOfficial ? " · OFFICIAL" : " · UNOFFICIAL") : ` · ${mode}`}
                </div>
                <div className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
                  {payload?.eventName || "Priprema trke"}
                </div>
              </div>
              <div className="font-mono text-3xl sm:text-5xl font-black text-sky-700 tabular-nums">
                {payload?.clock || "0.0"}
              </div>
            </div>

            <div className={`bg-white/40 backdrop-blur-[2px] border ${accentBorder} rounded-2xl overflow-hidden divide-y divide-slate-200/80 shadow-sm`}>
              {(() => {
                const rtNums = lanes
                  .map((x) => parseFloat(String(x.reaction || "").replace("+", "")))
                  .filter((v) => Number.isFinite(v) && v > 0 && v < 3);
                const minRt = rtNums.length ? Math.min(...rtNums) : Infinity;
                const maxRt = rtNums.length ? Math.max(...rtNums) : 0;
                return lanes.map((r) => {
                  const empty = !r.name?.trim();
                  const displayTime = r.status || r.time || r.splitTime || (mode === "STARTLIST" ? r.seedTime : "") || "";
                  const isStatus = Boolean(r.status);
                  const rtNum = parseFloat(String(r.reaction || "").replace("+", ""));
                  const hasRt = !empty && mode !== "STARTLIST" && Number.isFinite(rtNum) && rtNum > 0 && rtNum < 3 && Number.isFinite(minRt);
                  const rtPct = hasRt ? Math.max(22, Math.min(100, Math.round(100 - ((rtNum - minRt) / Math.max(0.08, maxRt - minRt)) * 68))) : 0;
                  const isFastestRt = hasRt && Math.abs(rtNum - minRt) < 0.005;
                  const rankBadgeClass = !showMedalColors
                    ? "bg-slate-100 text-slate-800 border border-slate-300"
                    : r.rank === 1
                    ? "bg-amber-400 text-slate-950"
                    : r.rank === 2
                    ? "bg-slate-300 text-slate-950"
                    : r.rank === 3
                    ? "bg-amber-700 text-white"
                    : "bg-slate-100 text-slate-700";

                  return (
                    <div
                      key={r.lane}
                      className={`px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 ${
                        showMedalColors && r.rank === 1 ? "bg-amber-50/80" : ""
                      } ${empty ? "opacity-40" : ""}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-7 h-7 rounded-md bg-sky-50 border border-sky-200 font-mono text-xs font-black flex items-center justify-center text-sky-700 shrink-0">
                          {r.lane}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className={`min-w-0 ${isForceLandscape ? "flex items-center justify-between gap-4" : ""}`}>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-sm sm:text-base text-slate-900 truncate">
                                {r.name || "—"}
                              </span>
                              {r.recordTag ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-black shrink-0">
                                  {r.recordTag}
                                </span>
                              ) : null}
                              {hasRt ? (
                                <span className="hidden sm:inline-flex items-center w-12 h-1.5 rounded-full bg-slate-200 overflow-hidden shrink-0" title={`RT ${r.reaction}`}>
                                  <span className={`h-full rounded-full ${isFastestRt ? "bg-amber-400" : "bg-sky-500"}`} style={{ width: `${rtPct}%` }} />
                                </span>
                              ) : null}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {r.club || ""}
                            </div>
                          </div>
                          {Array.isArray(r.relaySwimmers) && r.relaySwimmers.length > 0 ? (
                            <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 mt-0.5">
                              {r.relaySwimmers.slice(0, 4).map((sw, idx) => (
                                <span key={idx} className={r.activeLeg === idx + 1 ? "font-bold text-sky-700" : ""}>
                                  {idx + 1}.{sw}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {!empty && r.reaction && mode !== "STARTLIST" ? (
                          <span className="hidden sm:inline font-mono text-xs font-bold text-sky-600 tabular-nums">
                            {r.reaction}
                          </span>
                        ) : null}
                        <span
                          className={`font-mono text-sm sm:text-lg font-black tabular-nums ${
                            isStatus ? "text-rose-600" : r.time ? "text-emerald-700" : "text-sky-700"
                          }`}
                        >
                          {displayTime}
                        </span>
                        {r.rank != null && (
                          <span className={`w-7 h-7 rounded-md font-mono text-xs font-black flex items-center justify-center ${rankBadgeClass}`}>
                            {r.rank}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </>
        )}
      </main>

      <footer className="px-4 py-2 text-center text-[11px] text-slate-500 border-t border-slate-200/80 bg-white/70 relative z-10">
        FluxaTiming Live · PIN: <span className="font-mono font-bold text-slate-700">{activePin}</span>
        {lastSync ? ` · Ažurirano ${new Date(lastSync).toLocaleTimeString("bs-BA")}` : ""}
      </footer>
    </div>
  );
}

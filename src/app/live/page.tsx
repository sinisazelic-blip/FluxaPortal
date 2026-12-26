"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Radio, Lock, ArrowLeft, LogOut, Smartphone, Monitor } from "lucide-react";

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
  lanes?: LaneRow[];
  operator?: {
    sportMode?: string;
    isOfficial?: boolean;
    customMessage?: string;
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
      const res = await fetch(`/api/live/state?pin=${encodeURIComponent(pin)}`, { cache: "no-store" });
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
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-4 sm:px-8 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm font-bold text-slate-200 hover:text-sky-400 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>FLUXA.ba</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            LIVE SEMAFOR
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-white">FluxaTiming Live</h1>
                <p className="text-xs text-slate-400">Unesite šifru takmičenja za praćenje rezultata uživo</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Šifra takmičenja (PIN)
              </label>
              <input
                type="text"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                placeholder="npr. 482910"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-center font-mono text-xl tracking-[0.2em] uppercase focus:outline-none focus:border-sky-500"
                autoFocus
              />
            </div>

            {error && (
              <div className="text-xs font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer"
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

  const lanes = [...(payload?.lanes || [])];
  if (mode === "RESULTS") {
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

  const isForceLandscape = layoutMode === "landscape";
  const isForcePortrait = layoutMode === "portrait";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col select-none">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[11px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            LIVE
          </span>
          <span className="text-xs sm:text-sm font-bold text-white truncate">
            {isFluxaSport
              ? fsData?.matchTitle || fsData?.profile?.name || "FluxaTiming"
              : payload?.competitionName || payload?.venueName || "FluxaTiming Live"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLayoutMode(layoutMode === "portrait" ? "landscape" : layoutMode === "landscape" ? "auto" : "portrait")}
            className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
            title="Promijeni prikaz (Auto / Portrait / Landscape)"
          >
            {layoutMode === "portrait" ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{layoutMode.toUpperCase()}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
            title="Promijeni šifru"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Izlaz</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-3 sm:p-5 max-w-6xl w-full mx-auto flex flex-col gap-3">
        {mode === "MESSAGE" && payload?.operator?.customMessage ? (
          <div className="flex-1 flex items-center justify-center bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
            <p className="text-2xl sm:text-4xl font-black text-amber-300">{payload.operator.customMessage}</p>
          </div>
        ) : isFluxaSport && fsData ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400">
                {fsData.profile?.name || "SPORT"} · {fsData.periodLabel || "Q1"}
              </span>
              <span className="font-mono text-2xl sm:text-4xl font-black text-emerald-400">
                {fsData.formattedMainClock || "00:00"}
              </span>
            </div>
            <div className={`grid gap-4 ${isForcePortrait ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3 items-center"}`}>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-sm font-bold text-slate-300 truncate">{fsData.homeName || "DOMAĆIN"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-amber-400 mt-1">{fsData.homeScore ?? 0}</div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-[11px] font-bold uppercase text-slate-400">Napad / Sat</div>
                <div className="font-mono text-4xl sm:text-5xl font-black text-rose-400 mt-1">
                  {fsData.formattedShotClock || "--"}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-sm font-bold text-slate-300 truncate">{fsData.awayName || "GOST"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-amber-400 mt-1">{fsData.awayScore ?? 0}</div>
              </div>
            </div>
          </div>
        ) : isWaterpolo && wp ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="px-2.5 py-1 rounded bg-sky-500/20 text-sky-300 font-mono font-black text-sm">
                Q{wp.period || 1} {wp.statusText ? `· ${wp.statusText}` : ""}
              </span>
              <span className="font-mono text-3xl sm:text-5xl font-black text-white">
                {fmtSec(wp.periodClockSec)}
              </span>
            </div>
            <div className={`grid gap-4 ${isForcePortrait ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3 items-center"}`}>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-slate-400">BIJELI</div>
                <div className="text-base font-extrabold text-white truncate">{wp.homeName || "DOMAĆIN"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-amber-400 mt-1">{wp.homeScore ?? 0}</div>
                {(wp.homeExclusionSec || 0) > 0 && (
                  <div className="mt-2 text-xs font-mono font-bold text-rose-400">Isklj: {wp.homeExclusionSec}s</div>
                )}
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-slate-400">NAPAD</div>
                <div className="font-mono text-4xl sm:text-5xl font-black text-rose-400 mt-1">{wp.shotClockSec ?? 30}</div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center">
                <div className="text-xs font-bold uppercase text-sky-400">PLAVI</div>
                <div className="text-base font-extrabold text-white truncate">{wp.awayName || "GOST"}</div>
                <div className="font-mono text-5xl sm:text-6xl font-black text-amber-400 mt-1">{wp.awayScore ?? 0}</div>
                {(wp.awayExclusionSec || 0) > 0 && (
                  <div className="mt-2 text-xs font-mono font-bold text-rose-400">Isklj: {wp.awayExclusionSec}s</div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* SWIMMING (Portrait cards + Landscape full table) */
          <>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-400 uppercase tracking-wider">
                  {payload?.eventNumber ? `Disciplina ${payload.eventNumber}` : "Plivanje"}
                  {payload?.heatNumber ? ` · Grupa ${payload.heatNumber}` : ""}
                  {mode === "RESULTS" ? (payload?.operator?.isOfficial ? " · OFFICIAL" : " · UNOFFICIAL") : ` · ${mode}`}
                </div>
                <div className="text-base sm:text-xl font-extrabold text-white truncate">
                  {payload?.eventName || "Priprema trke"}
                </div>
              </div>
              <div className="font-mono text-3xl sm:text-5xl font-black text-amber-400 tabular-nums">
                {payload?.clock || "0.0"}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/80">
              {lanes.map((r) => {
                const empty = !r.name?.trim();
                const displayTime = r.status || r.time || r.splitTime || (mode === "STARTLIST" ? r.seedTime : "") || "";
                const isStatus = Boolean(r.status);
                return (
                  <div
                    key={r.lane}
                    className={`px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 ${
                      r.rank === 1 ? "bg-amber-500/10" : ""
                    } ${empty ? "opacity-35" : ""}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-7 h-7 rounded-md bg-slate-800 border border-slate-700 font-mono text-xs font-black flex items-center justify-center text-sky-300 shrink-0">
                        {r.lane}
                      </span>
                      <div className={`min-w-0 flex-1 ${isForceLandscape ? "flex items-center justify-between gap-4" : ""}`}>
                        <div className="font-bold text-sm sm:text-base text-white truncate">
                          {r.name || "—"}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {r.club || ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`font-mono text-sm sm:text-lg font-black tabular-nums ${
                          isStatus ? "text-rose-400" : r.time ? "text-emerald-400" : "text-amber-300"
                        }`}
                      >
                        {displayTime}
                      </span>
                      {r.rank != null && (
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-black flex items-center justify-center ${
                            r.rank === 1
                              ? "bg-amber-400 text-slate-950"
                              : r.rank === 2
                              ? "bg-slate-300 text-slate-950"
                              : r.rank === 3
                              ? "bg-amber-700 text-white"
                              : "bg-slate-800 text-slate-200"
                          }`}
                        >
                          {r.rank}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      <footer className="px-4 py-2 text-center text-[11px] text-slate-500 border-t border-slate-900">
        FluxaTiming Live · PIN: <span className="font-mono text-slate-400">{activePin}</span>
        {lastSync ? ` · Ažurirano ${new Date(lastSync).toLocaleTimeString("bs-BA")}` : ""}
      </footer>
    </div>
  );
}

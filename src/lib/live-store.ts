import fs from "fs";
import path from "path";
import os from "os";

export interface LiveSessionStats {
  activeNow: number;
  uniqueTotal: number;
  peakConcurrent: number;
}

export interface LiveSession {
  pin: string;
  active: boolean;
  updatedAt: number;
  payload: Record<string, unknown> | null;
  activeViewers?: Record<string, number>;
  uniqueViewers?: string[];
  peakConcurrent?: number;
}

const STORE_FILE = path.join(os.tmpdir(), "fluxa-live-sessions.json");
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours
const VIEWER_TTL_MS = 15 * 1000; // 15 seconds

function normalizePin(pin: string): string {
  return String(pin || "").trim().toUpperCase();
}

function readAll(): Record<string, LiveSession> {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      if (raw && typeof raw === "object") return raw;
    }
  } catch {
    // ignore corrupt temp file
  }
  return {};
}

function writeAll(map: Record<string, LiveSession>) {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(map), "utf8");
  } catch {
    // ignore write errors
  }
}

export function upsertLiveSession(pin: string, active: boolean, payload: Record<string, unknown> | null): LiveSession | null {
  const key = normalizePin(pin);
  if (!key || key.length < 4 || key.length > 24) return null;
  const all = readAll();
  const now = Date.now();
  // Prune expired sessions
  for (const k of Object.keys(all)) {
    if (now - (all[k]?.updatedAt || 0) > MAX_AGE_MS) {
      delete all[k];
    }
  }
  const prev = all[key];
  const session: LiveSession = {
    pin: key,
    active: Boolean(active),
    updatedAt: now,
    payload: active ? payload : null,
    activeViewers: prev?.activeViewers || {},
    uniqueViewers: prev?.uniqueViewers || [],
    peakConcurrent: prev?.peakConcurrent || 0,
  };
  if (!active) {
    delete all[key];
  } else {
    all[key] = session;
  }
  writeAll(all);
  return session;
}

export function recordViewerPing(pin: string, viewerId: string): LiveSessionStats {
  const key = normalizePin(pin);
  const vid = String(viewerId || "").trim().slice(0, 64);
  if (!key || !vid) return { activeNow: 0, uniqueTotal: 0, peakConcurrent: 0 };
  const all = readAll();
  const s = all[key];
  if (!s || !s.active) return { activeNow: 0, uniqueTotal: 0, peakConcurrent: 0 };
  const now = Date.now();
  const activeMap: Record<string, number> = {};
  for (const [k, ts] of Object.entries(s.activeViewers || {})) {
    if (now - ts <= VIEWER_TTL_MS) activeMap[k] = ts;
  }
  activeMap[vid] = now;
  const uniqueSet = new Set(s.uniqueViewers || []);
  uniqueSet.add(vid);
  const activeNow = Object.keys(activeMap).length;
  const peakConcurrent = Math.max(s.peakConcurrent || 0, activeNow);
  s.activeViewers = activeMap;
  s.uniqueViewers = Array.from(uniqueSet);
  s.peakConcurrent = peakConcurrent;
  all[key] = s;
  writeAll(all);
  return { activeNow, uniqueTotal: s.uniqueViewers.length, peakConcurrent };
}

export function getSessionStats(pin: string): LiveSessionStats {
  const key = normalizePin(pin);
  if (!key) return { activeNow: 0, uniqueTotal: 0, peakConcurrent: 0 };
  const all = readAll();
  const s = all[key];
  if (!s || !s.active) return { activeNow: 0, uniqueTotal: 0, peakConcurrent: 0 };
  const now = Date.now();
  let activeNow = 0;
  for (const ts of Object.values(s.activeViewers || {})) {
    if (now - ts <= VIEWER_TTL_MS) activeNow += 1;
  }
  return {
    activeNow,
    uniqueTotal: (s.uniqueViewers || []).length,
    peakConcurrent: Math.max(s.peakConcurrent || 0, activeNow),
  };
}

export function getLiveSession(pin: string): LiveSession | null {
  const key = normalizePin(pin);
  if (!key) return null;
  const all = readAll();
  const s = all[key];
  if (!s || !s.active) return null;
  if (Date.now() - s.updatedAt > 10 * 60 * 1000) {
    return null;
  }
  return s;
}

import fs from "fs";
import path from "path";
import os from "os";

export interface LiveSession {
  pin: string;
  active: boolean;
  updatedAt: number;
  payload: Record<string, unknown> | null;
}

const STORE_FILE = path.join(os.tmpdir(), "fluxa-live-sessions.json");
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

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
  const session: LiveSession = {
    pin: key,
    active: Boolean(active),
    updatedAt: now,
    payload: active ? payload : null,
  };
  if (!active) {
    delete all[key];
  } else {
    all[key] = session;
  }
  writeAll(all);
  return session;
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

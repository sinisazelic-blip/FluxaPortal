import { NextRequest, NextResponse } from "next/server";
import { upsertLiveSession } from "@/lib/live-store";

const LIVE_SECRET = process.env.FLUXA_LIVE_SECRET || "fluxa-live-2026";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const secret = String(body?.secret || req.headers.get("x-fluxa-live-secret") || "");
    if (secret !== LIVE_SECRET) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const pin = String(body?.pin || "").trim();
    if (pin.length < 4 || pin.length > 24) {
      return NextResponse.json({ ok: false, error: "Neispravna šifra (min 4 znaka)" }, { status: 400 });
    }
    const active = body?.active !== false;
    const payload = active && body?.payload && typeof body.payload === "object" ? body.payload : null;
    const saved = upsertLiveSession(pin, active, payload);
    return NextResponse.json({ ok: true, active: Boolean(saved?.active), pin: saved?.pin || pin.toUpperCase() });
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
}

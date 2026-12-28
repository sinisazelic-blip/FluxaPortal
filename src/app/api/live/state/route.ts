import { NextRequest, NextResponse } from "next/server";
import { getLiveSession, recordViewerPing } from "@/lib/live-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get("pin") || "";
  const vid = req.nextUrl.searchParams.get("vid") || "";
  if (!pin.trim()) {
    return NextResponse.json({ ok: false, error: "Unesite šifru takmičenja." }, { status: 400 });
  }
  const session = getLiveSession(pin);
  if (!session) {
    return NextResponse.json(
      { ok: false, active: false, error: "Pogrešna šifra ili Live prenos trenutno nije aktivan." },
      { status: 404 }
    );
  }
  if (vid.trim()) {
    recordViewerPing(pin, vid);
  }
  return NextResponse.json({
    ok: true,
    active: true,
    updatedAt: session.updatedAt,
    payload: session.payload,
  });
}

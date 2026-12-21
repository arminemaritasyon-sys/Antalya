import { NextResponse } from "next/server";
import { recordWhatsAppClick } from "@/lib/listings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { slug?: unknown; event?: unknown };
    const slug = typeof body.slug === "string" ? body.slug.trim() : "";
    if (!slug || slug.length > 180 || !/^[a-zA-Z0-9\u00C0-\u024F_-]+$/.test(slug) || body.event !== "whatsapp_click") {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    await recordWhatsAppClick(slug);
    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (error) {
    console.error("Listing contact tracking failed:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

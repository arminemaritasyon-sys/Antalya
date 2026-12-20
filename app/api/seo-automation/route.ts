import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
export const runtime = "nodejs";
function authorized(req: Request) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const supplied = req.headers.get("x-blog-panel-password") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Veritabanı bağlantısı eksik." }, { status: 503 });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS seo_audit_runs (id BIGSERIAL PRIMARY KEY, checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), sitemap_status INTEGER NOT NULL DEFAULT 0, pages_checked INTEGER NOT NULL DEFAULT 0, issue_count INTEGER NOT NULL DEFAULT 0, results JSONB NOT NULL DEFAULT '[]'::jsonb)`;
    const runs = await sql`SELECT id,checked_at,sitemap_status,pages_checked,issue_count,results FROM seo_audit_runs ORDER BY checked_at DESC LIMIT 10`;
    let blog = null;
    try { const rows = await sql`SELECT enabled,interval_minutes,next_run_at,last_run_at,last_status,last_message,last_post_url FROM blog_automation_settings WHERE id=1`; blog = rows[0] || null; }
    catch (error) { console.error('[seo-automation] Blog durumu okunamadı:', error); }
    return NextResponse.json({ runs, blog: blog[0] || null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[seo-automation] Rapor okunamadı:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "SEO raporu okunamadı." }, { status: 503 });
  }
}

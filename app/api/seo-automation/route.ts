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
    const [runs, blog] = await Promise.all([
      sql`SELECT id,checked_at,sitemap_status,pages_checked,issue_count,results FROM seo_audit_runs ORDER BY checked_at DESC LIMIT 10`,
      sql`SELECT enabled,interval_minutes,next_run_at,last_run_at,last_status,last_message,last_post_url FROM blog_automation_settings WHERE id=1`
    ]);
    return NextResponse.json({ runs, blog: blog[0] || null }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "SEO raporu alınamadı. İlk zamanlanmış kontrol henüz çalışmamış olabilir." }, { status: 503 });
  }
}

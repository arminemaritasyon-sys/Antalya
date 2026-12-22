import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const maxDuration = 300;

function authorized(request: Request) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const supplied = request.headers.get("x-blog-panel-password") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Veritabanı bağlantısı yapılandırılmamış." }, { status: 503 });
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET yapılandırılmamış." }, { status: 503 });

  try {
    const body = await request.json();
    const keyword = String(body.keyword || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (keyword.length < 2) return NextResponse.json({ error: "En az 2 karakterlik bir konu gir." }, { status: 400 });

    const sql: any = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS blog_automation_settings (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id=1),
      enabled BOOLEAN NOT NULL DEFAULT FALSE,
      interval_minutes INTEGER NOT NULL DEFAULT 30,
      content_intensity INTEGER NOT NULL DEFAULT 55,
      competitor_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
      keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
      keyword_index INTEGER NOT NULL DEFAULT 0,
      next_run_at TIMESTAMPTZ,
      locked_until TIMESTAMPTZ,
      last_run_at TIMESTAMPTZ,
      last_status TEXT NOT NULL DEFAULT 'idle',
      last_message TEXT NOT NULL DEFAULT '',
      last_keyword TEXT NOT NULL DEFAULT '',
      last_post_url TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`ALTER TABLE blog_automation_settings ADD COLUMN IF NOT EXISTS content_intensity INTEGER NOT NULL DEFAULT 55`;
    await sql`ALTER TABLE blog_automation_settings ADD COLUMN IF NOT EXISTS last_manual_at TIMESTAMPTZ`;
    await sql`INSERT INTO blog_automation_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING`;
    const gate = await sql`UPDATE blog_automation_settings SET last_manual_at=NOW(), updated_at=NOW() WHERE id=1 AND (last_manual_at IS NULL OR last_manual_at <= NOW() - INTERVAL '10 minutes') RETURNING last_manual_at`;
    if (!gate.length) {
      const cooldown = await sql`SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM (last_manual_at + INTERVAL '10 minutes' - NOW())))::int) AS retry_after_seconds, (last_manual_at + INTERVAL '10 minutes') AS next_available_at FROM blog_automation_settings WHERE id=1`;
      const wait = Number(cooldown[0].retry_after_seconds || 0);
      return NextResponse.json({ error: 'Yeni manuel makale için ' + Math.ceil(wait / 60) + ' dakika daha beklemelisin.', retryAfterSeconds: wait, nextAvailableAt: cooldown[0].next_available_at || null }, { status: 429 });
    }
    const rows = await sql`SELECT * FROM blog_automation_settings WHERE id=1`;
    const current = rows[0] || {};
    const existing: string[] = Array.isArray(current.keywords) ? current.keywords : [];
    const keywords = [keyword, ...existing.filter((item: string) => item.toLocaleLowerCase("tr") !== keyword.toLocaleLowerCase("tr"))].slice(0, 100);
    const urls = Array.isArray(current.competitor_urls) ? current.competitor_urls : [];
    const interval = Math.max(1, Math.min(1440, Number(current.interval_minutes) || 1440));
    const intensity = Math.max(0, Math.min(100, Number(current.content_intensity ?? 35)));
    await sql`UPDATE blog_automation_settings SET enabled=TRUE, interval_minutes=${interval},
      content_intensity=${intensity}, competitor_urls=${JSON.stringify(urls)}::jsonb,
      keywords=${JSON.stringify(keywords)}::jsonb, keyword_index=0,
      next_run_at=NOW(), locked_until=NULL, last_status='generating',
      last_message='Manuel makale isteği hemen oluşturuluyor.', updated_at=NOW()
      WHERE id=1`;

    const origin = new URL(request.url).origin;
    const generated = await fetch(new URL("/api/cron/blog-automation", origin), {
      method: "GET",
      headers: { authorization: "Bearer " + process.env.CRON_SECRET },
      cache: "no-store",
      signal: AbortSignal.timeout(290000),
    });
    const result = await generated.json().catch(() => ({}));
    if (!generated.ok || !result.ok || !result.url) {
      const message = result.error || result.message || "Makale şu anda oluşturulamadı.";
      const available = await sql`SELECT last_manual_at + INTERVAL '10 minutes' AS next_available_at FROM blog_automation_settings WHERE id=1`;
      return NextResponse.json({ error: message, nextAvailableAt: available[0].next_available_at || null }, { status: 502 });
    }
    const available = await sql`SELECT last_manual_at + INTERVAL '10 minutes' AS next_available_at FROM blog_automation_settings WHERE id=1`;
    return NextResponse.json({ ok: true, keyword, url: result.url, nextAvailableAt: available[0].next_available_at || null, message: 'Makale inceleme için taslak olarak kaydedildi.' });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Manuel makale oluşturulamadı.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

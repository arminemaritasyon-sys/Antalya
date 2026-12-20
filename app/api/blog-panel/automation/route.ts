import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";

function authorized(request: Request) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const supplied = request.headers.get("x-blog-panel-password") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
function database() {
  if (!process.env.DATABASE_URL) throw new Error("Veritabanı bağlantısı yapılandırılmamış.");
  return neon(process.env.DATABASE_URL);
}
async function ensureSettings(sql: any) {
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
}
function shape(row: any) {
  return {
    enabled: Boolean(row.enabled),
    interval_minutes: Number(row.interval_minutes || 30),
    content_intensity: Number(row.content_intensity ?? 55),
    competitor_urls: Array.isArray(row.competitor_urls) ? row.competitor_urls : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    keyword_index: Number(row.keyword_index || 0),
    next_run_at: row.next_run_at || null,
    last_run_at: row.last_run_at || null,
    last_status: row.last_status || "idle",
    last_message: row.last_message || "",
    last_keyword: row.last_keyword || "",
    last_post_url: row.last_post_url || "",
    last_manual_at: row.last_manual_at || null
  };
}
function parseUrls(value: unknown) {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const raw = String(item || "").trim();
    if (!raw) continue;
    let url: URL;
    try { url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw); }
    catch { throw new Error("Rakip bağlantılarından biri geçersiz."); }
    const host = url.hostname.toLowerCase();
    if (!["http:", "https:"].includes(url.protocol) || !host.includes(".") || url.username || url.password ||
      host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) throw new Error("Yalnızca herkese açık web sayfalarının bağlantılarını ekle.");
    url.hash = "";
    if (!result.includes(url.toString())) result.push(url.toString());
  }
  if (result.length > 30) throw new Error("En fazla 30 rakip bağlantısı ekleyebilirsin.");
  return result;
}
function parseKeywords(value: unknown) {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const word = String(item || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (word.length >= 2 && !result.some(x => x.toLocaleLowerCase("tr") === word.toLocaleLowerCase("tr"))) result.push(word);
  }
  if (result.length > 100) throw new Error("En fazla 100 anahtar kelime ekleyebilirsin.");
  return result;
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  try {
    const sql = database();
    await ensureSettings(sql);
    const rows = await sql`SELECT * FROM blog_automation_settings WHERE id=1`;
    return NextResponse.json(shape(rows[0] || {}), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Otomasyon ayarları alınamadı. Veritabanı bağlantısını kontrol et." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  try {
    const body = await request.json();
    const urls = parseUrls(body.competitor_urls);
    const keywords = parseKeywords(body.keywords);
    const interval = Math.max(1, Math.min(1440, Math.floor(Number(body.interval_minutes) || 30)));
    const enabled = Boolean(body.enabled);
    const intensity = Math.max(0, Math.min(100, Math.round(Number(body.content_intensity ?? 55) / 5) * 5));
    if (enabled && !keywords.length) return NextResponse.json({ error: "Otomasyonu başlatmak için en az bir anahtar kelime ekle." }, { status: 400 });
    const sql = database();
    await ensureSettings(sql);
    const urlJson = JSON.stringify(urls);
    const keywordJson = JSON.stringify(keywords);
    const rows = await sql`UPDATE blog_automation_settings SET
      enabled=${enabled},
      interval_minutes=${interval},
      content_intensity=${intensity},
      competitor_urls=${urlJson}::jsonb,
      keywords=${keywordJson}::jsonb,
      keyword_index=CASE
        WHEN keywords IS DISTINCT FROM ${keywordJson}::jsonb OR keyword_index >= jsonb_array_length(${keywordJson}::jsonb) THEN 0
        ELSE keyword_index
      END,
      next_run_at=CASE WHEN ${enabled} THEN NOW() ELSE NULL END,
      locked_until=NULL,
      last_status=CASE WHEN ${enabled} THEN 'queued' ELSE 'paused' END,
      last_message=CASE WHEN ${enabled} THEN 'Otomasyon açık. İlk yazı seçilen dakika aralığından sonra hazırlanacak.' ELSE 'Ayarlar kaydedildi. Otomasyon durduruldu.' END,
      updated_at=NOW()
      WHERE id=1 RETURNING *`;
    return NextResponse.json(shape(rows[0]));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ayarlar kaydedilemedi." }, { status: 400 });
  }
}

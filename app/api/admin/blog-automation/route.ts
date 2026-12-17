import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { isAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
  return neon(process.env.DATABASE_URL);
}

async function ensureTable() {
  const sql = db();
  await sql`CREATE TABLE IF NOT EXISTS blog_automation_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    interval_minutes INTEGER NOT NULL DEFAULT 10 CHECK (interval_minutes IN (1, 5, 10)),
    competitor_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    keyword_index INTEGER NOT NULL DEFAULT 0,
    next_run_at TIMESTAMPTZ,
    last_run_at TIMESTAMPTZ,
    locked_until TIMESTAMPTZ,
    last_status TEXT NOT NULL DEFAULT 'idle',
    last_message TEXT NOT NULL DEFAULT '',
    last_keyword TEXT NOT NULL DEFAULT '',
    last_post_url TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`ALTER TABLE blog_automation_settings DROP CONSTRAINT IF EXISTS blog_automation_settings_interval_minutes_check`;
  await sql`ALTER TABLE blog_automation_settings ADD CONSTRAINT blog_automation_settings_interval_minutes_check CHECK (interval_minutes IN (1, 5, 10))`;
  await sql`INSERT INTO blog_automation_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING`;
  return sql;
}

function normalizeUrls(value: unknown) {
  const values = Array.isArray(value) ? value : [];
  const result: string[] = [];
  for (const item of values) {
    const raw = String(item || "").trim();
    if (!raw) continue;
    let url: URL;
    try { url = new URL(raw); } catch { throw new Error("Rakip bağlantılarından biri geçersiz."); }
    const host = url.hostname.toLowerCase();
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host) || host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") || (url.port && !["80", "443"].includes(url.port))) {
      throw new Error("Yalnızca herkese açık http/https rakip sayfaları ekleyebilirsin.");
    }
    url.hash = "";
    const normalized = url.toString();
    if (!result.includes(normalized)) result.push(normalized);
  }
  return result.slice(0, 5);
}

function normalizeKeywords(value: unknown) {
  const values = Array.isArray(value) ? value : [];
  const result: string[] = [];
  for (const item of values) {
    const word = String(item || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (word.length < 2) continue;
    if (!result.some(existing => existing.toLocaleLowerCase("tr") === word.toLocaleLowerCase("tr"))) result.push(word);
  }
  return result.slice(0, 100);
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yönetici girişi gerekli." }, { status: 401 });
  try {
    const sql = await ensureTable();
    const rows = await sql`SELECT enabled,interval_minutes,competitor_urls,keywords,keyword_index,next_run_at,last_run_at,last_status,last_message,last_keyword,last_post_url
      FROM blog_automation_settings WHERE id=1`;
    const row: any = rows[0] || {};
    return NextResponse.json({
      enabled: Boolean(row.enabled),
      interval_minutes: Number(row.interval_minutes || 10),
      competitor_urls: Array.isArray(row.competitor_urls) ? row.competitor_urls : [],
      keywords: Array.isArray(row.keywords) ? row.keywords : [],
      keyword_index: Number(row.keyword_index || 0),
      next_run_at: row.next_run_at || null,
      last_run_at: row.last_run_at || null,
      last_status: row.last_status || "idle",
      last_message: row.last_message || "",
      last_keyword: row.last_keyword || "",
      last_post_url: row.last_post_url || ""
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Otomasyon ayarları veritabanından alınamadı." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yönetici girişi gerekli." }, { status: 401 });
  try {
    const body = await request.json();
    const urls = normalizeUrls(body.competitor_urls);
    const keywords = normalizeKeywords(body.keywords);
    const requestedInterval = Number(body.interval_minutes);
    const interval = [1, 5, 10].includes(requestedInterval) ? requestedInterval : 10;
    const enabled = Boolean(body.enabled);
    if (enabled && urls.length < 1) return NextResponse.json({ error: "Otomatik yayın için en az 1 rakip bağlantısı ekle. En fazla 5 bağlantı kullanabilirsin." }, { status: 400 });
    if (enabled && !keywords.length) return NextResponse.json({ error: "Otomatik yayın için en az bir anahtar kelime ekle." }, { status: 400 });
    const sql = await ensureTable();
    const keywordJson = JSON.stringify(keywords);
    const rows = await sql`UPDATE blog_automation_settings
      SET enabled=${enabled},
          interval_minutes=${interval},
          competitor_urls=${JSON.stringify(urls)}::jsonb,
          keywords=${keywordJson}::jsonb,
          keyword_index=CASE WHEN keywords IS DISTINCT FROM ${keywordJson}::jsonb THEN 0 ELSE LEAST(keyword_index, GREATEST(jsonb_array_length(${keywordJson}::jsonb), 0)) END,
          next_run_at=CASE WHEN ${enabled} THEN NOW() ELSE NULL END,
          locked_until=NULL,
          last_status=CASE WHEN ${enabled} THEN 'queued' ELSE 'paused' END,
          last_message=CASE WHEN ${enabled} THEN 'Otomasyon etkin. İlk zamanlanmış çalıştırma bekleniyor.' ELSE 'Otomasyon durduruldu.' END,
          updated_at=NOW()
      WHERE id=1
      RETURNING enabled,interval_minutes,competitor_urls,keywords,keyword_index,next_run_at,last_run_at,last_status,last_message,last_keyword,last_post_url`;
    const row: any = rows[0];
    return NextResponse.json({
      enabled: Boolean(row.enabled), interval_minutes: Number(row.interval_minutes),
      competitor_urls: row.competitor_urls, keywords: row.keywords,
      keyword_index: Number(row.keyword_index), next_run_at: row.next_run_at,
      last_run_at: row.last_run_at, last_status: row.last_status,
      last_message: row.last_message, last_keyword: row.last_keyword, last_post_url: row.last_post_url
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Otomasyon ayarları kaydedilemedi." }, { status: 400 });
  }
}

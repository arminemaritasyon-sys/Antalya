import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const maxDuration = 60;

const SITE = "https://www.antalyaescort.cloud";
const headers = { "User-Agent": "AntalyaSEOAudit/1.0 (+https://www.antalyaescort.cloud)" };

async function inspect(url: string) {
  const started = Date.now();
  try {
    const response = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(10000), cache: "no-store" });
    const type = response.headers.get("content-type") || "";
    const html = type.includes("text/html") ? (await response.text()).slice(0, 250000) : "";
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim() || "";
    const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1] ||
      html.match(/<meta\s+content=["']([^"']*)["']\s+name=["']description["']/i)?.[1] || "";
    const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1] || "";
    const noindex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
    const issues = [];
    if (!response.ok) issues.push("HTTP " + response.status);
    if (!title) issues.push("Başlık etiketi eksik");
    if (!description) issues.push("Meta açıklaması eksik");
    if (!canonical) issues.push("Canonical etiketi eksik");
    if (noindex) issues.push("Sayfa noindex olarak işaretli");
    return { url, status: response.status, title, description, canonical, noindex, issues, ms: Date.now() - started };
  } catch (error) {
    return { url, status: 0, title: "", description: "", canonical: "", noindex: false,
      issues: [error instanceof Error ? error.message.slice(0, 120) : "Bağlantı hatası"], ms: Date.now() - started };
  }
}

async function runAudit() {
  const secret = process.env.CRON_SECRET || "";
  if (!secret) return NextResponse.json({ error: "CRON_SECRET tanımlı değil." }, { status: 503 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Veritabanı bağlantısı eksik." }, { status: 503 });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS seo_audit_runs (
      id BIGSERIAL PRIMARY KEY, checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      sitemap_status INTEGER NOT NULL DEFAULT 0, pages_checked INTEGER NOT NULL DEFAULT 0,
      issue_count INTEGER NOT NULL DEFAULT 0, results JSONB NOT NULL DEFAULT '[]'::jsonb
    )`;
    const mapResponse = await fetch(SITE + "/sitemap.xml", { headers, redirect: "follow", signal: AbortSignal.timeout(12000), cache: "no-store" });
    const xml = mapResponse.ok ? await mapResponse.text() : "";
    const urls = [...xml.matchAll(/<loc>\s*(https?:\/\/[^<]+?)\s*<\/loc>/gi)]
      .map(match => match[1].trim())
      .filter(url => { try { return new URL(url).hostname === new URL(SITE).hostname; } catch { return false; } })
      .slice(0, 30);
    const selected = [...new Set([SITE + "/", ...urls])].slice(0, 30);
    const results = [];
    for (let i = 0; i < selected.length; i += 5) {
      results.push(...await Promise.all(selected.slice(i, i + 5).map(inspect)));
    }
    const issueCount = results.reduce((sum, item) => sum + item.issues.length, 0) + (mapResponse.ok ? 0 : 1);
    await sql`INSERT INTO seo_audit_runs(sitemap_status,pages_checked,issue_count,results)
      VALUES(${mapResponse.status},${results.length},${issueCount},${JSON.stringify(results)}::jsonb)`;
    await sql`DELETE FROM seo_audit_runs WHERE checked_at < NOW() - INTERVAL '30 days'`;
    return NextResponse.json({ ok: true, sitemap_status: mapResponse.status, pages_checked: results.length, issue_count: issueCount });
  } catch (error) {
    console.error("[seo-audit]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "SEO kontrolü başarısız." }, { status: 500 });
  }
}

function secureMatch(expected: string, supplied: string) {
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function POST(request: Request) {
  if (!secureMatch(process.env.ADMIN_PASSWORD || "", request.headers.get("x-blog-panel-password") || "")) {
    return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  }
  return runAudit();
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET || "";
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "");
  if (!secureMatch(secret, supplied)) return NextResponse.json({ error: "Cron doğrulaması başarısız." }, { status: 401 });
  return runAudit();
}

import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

type ImageBucket = {
  put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
};

function localKey(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith("/api/media/")) return null;
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com")) return null;
    return url;
  } catch { return null; }
}

export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL eksik.");
    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: ImageBucket }).LISTING_IMAGES;
    if (!bucket) throw new Error("Cloudflare Worker üzerinde LISTING_LISTING_IMAGES adlı R2 bucket bağlantısı bulunamadı.");
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`SELECT slug, images, cover_image FROM listings WHERE cover_image LIKE '%vercel-storage.com%' OR images::text LIKE '%vercel-storage.com%' ORDER BY created_at ASC LIMIT 2`;
    if (!rows.length) return NextResponse.json({ ok: true, migrated: 0, remaining: false, message: "Eski Vercel fotoğraf adresi kalmadı." });

    let migrated = 0;
    const failures: string[] = [];
    for (const row of rows) {
      const images = Array.isArray(row.images) ? row.images as string[] : [];
      const urls = Array.from(new Set([String(row.cover_image || ""), ...images].filter(Boolean)));
      const replacements = new Map<string, string>();
      for (const url of urls) {
        const legacy = localKey(url);
        if (!legacy) continue;
        try {
          const response = await fetch(legacy, { redirect: "follow" });
          if (!response.ok) throw new Error(`Kaynak HTTP ${response.status}`);
          const type = (response.headers.get("content-type") || "").split(";")[0].toLowerCase();
          const ext = type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : type === "image/webp" ? "webp" : type === "image/avif" ? "avif" : null;
          if (!ext) throw new Error("Kaynak geçerli JPEG, PNG, WebP veya AVIF değil.");
          const data = await response.arrayBuffer();
          if (data.byteLength === 0 || data.byteLength > 8 * 1024 * 1024) throw new Error("Fotoğraf boş veya 8 MB sınırını aşıyor.");
          const key = `listings/migrated/${String(row.slug).replace(/[^a-zA-Z0-9_-]/g, "-")}/${crypto.randomUUID()}.${ext}`;
          await bucket.put(key, data, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
          replacements.set(url, `/api/media/${key}`);
          migrated++;
        } catch (error) {
          failures.push(`${row.slug}: ${url} — ${error instanceof Error ? error.message : "aktarılamadı"}`);
        }
      }
      const newImages = images.map(url => replacements.get(url) || url);
      const newCover = replacements.get(String(row.cover_image || "")) || String(row.cover_image || "");
      if (replacements.size) {
        await sql`UPDATE listings SET images=${JSON.stringify(newImages)}::jsonb, cover_image=${newCover} WHERE slug=${row.slug}`;
      }
    }
    const remainingRows = await sql`SELECT COUNT(*)::int AS count FROM listings WHERE cover_image LIKE '%vercel-storage.com%' OR images::text LIKE '%vercel-storage.com%'`;
    return NextResponse.json({ ok: true, migrated, remaining: Number(remainingRows[0]?.count || 0) > 0, remainingListings: Number(remainingRows[0]?.count || 0), failures });
  } catch (error) {
    console.error("Legacy image migration failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fotoğraflar aktarılamadı." }, { status: 503 });
  }
}

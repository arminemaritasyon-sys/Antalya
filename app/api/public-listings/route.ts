import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { normalizeCity, normalizeDistrict } from "@/lib/locations";

export const runtime = "nodejs";
export const maxDuration = 60;
const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
function slugify(value: string) {
  return value.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 65) || "ilan";
}

export async function POST(request: Request) {
  let stage = "başlangıç";
  try {
    if (!process.env.DATABASE_URL) throw new Error("Veritabanı bağlantısı bulunamadı.");
    stage = "form verileri";
    const body = await request.json();
    const name = clean(body.name, 80), city = normalizeCity(clean(body.city || "Antalya", 60)), district = normalizeDistrict(clean(body.district || body.area, 60)), area = district;
    const age = Number(body.age), height = Number(body.height), weight = Number(body.weight);
    const description = clean(body.description, 2500), phone = clean(body.phone, 25);
    const availability = clean(body.availability, 80), listingType = clean(body.listingType, 40);
    const images = Array.isArray(body.images) ? body.images.filter((v: unknown): v is string => typeof v === "string") : [];
    const consent = clean(body.consent, 8);
    if (consent !== "on") return NextResponse.json({ error: "Yayın izni ve 18+ onayını işaretlemelisin." }, { status: 400 });
    if (!name || !city || !district || !description || !Number.isInteger(age) || age < 18 || age > 99 || !Number.isInteger(height) || height < 130 || height > 220 || !Number.isInteger(weight) || weight < 35 || weight > 200 || !availability || !listingType)
      return NextResponse.json({ error: "İlan bilgilerini kontrol et. Yaş 18 veya üzeri olmalı." }, { status: 400 });
    if (images.length < 5 || images.length > 8) return NextResponse.json({ error: "5 ile 8 arasında fotoğraf eklemelisin." }, { status: 400 });
    const siteOrigin = new URL(request.url).origin;
    for (const imageUrl of images) {
      let parsed: URL;
      try { parsed = new URL(imageUrl, siteOrigin); } catch { return NextResponse.json({ error: "Fotoğraf bağlantısı geçersiz." }, { status: 400 }); }
      const cloudflareImage = parsed.origin === siteOrigin && parsed.pathname.startsWith("/api/media/listings/");
      const legacyBlobImage = parsed.protocol === "https:" && parsed.hostname.endsWith(".public.blob.vercel-storage.com") && parsed.pathname.startsWith("/listings/");
      if (!cloudflareImage && !legacyBlobImage)
        return NextResponse.json({ error: "Fotoğraf depolama bağlantısı doğrulanamadı." }, { status: 400 });
    }
    stage = "veritabanı bağlantısı";
    const sql = neon(process.env.DATABASE_URL);
    stage = "ilan tablosu";
    await sql`CREATE TABLE IF NOT EXISTS listings (
      id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age >= 18), description TEXT NOT NULL DEFAULT '',
      images JSONB NOT NULL DEFAULT '[]'::jsonb, cover_image TEXT NOT NULL DEFAULT '', published BOOLEAN NOT NULL DEFAULT TRUE,
      contact_phone TEXT NOT NULL DEFAULT '', height INTEGER NOT NULL DEFAULT 0, weight INTEGER NOT NULL DEFAULT 0,
      availability TEXT NOT NULL DEFAULT 'Ev · Otel · Rezidans', listing_type TEXT NOT NULL DEFAULT 'Bireysel',
      seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT 'Antalya', district TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS height INTEGER NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS weight INTEGER NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS availability TEXT NOT NULL DEFAULT 'Ev · Otel · Rezidans'`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'Bireysel'`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Antalya'`;
    await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS district TEXT NOT NULL DEFAULT ''`;
    await sql`UPDATE listings SET district = area WHERE district = ''`;
    stage = "SEO bilgilerini hazırlama";
    const slug = slugify(name) + "-" + Date.now().toString(36);
    const seoTitle = `${city} ${district} Profil İlanı | ${name}`.slice(0, 65);
    const cleanExcerpt = description.replace(/\\s+/g, " ").trim();
    const seoDescription = (`${city} ${district} bölgesinde ${name} profili. ${age} yaş, ${height} cm, ${weight} kg. ${availability}. ` + cleanExcerpt).slice(0, 158);
    stage = "ilanı kaydetme";
    await sql`INSERT INTO listings(slug,name,area,city,district,age,description,images,cover_image,published,contact_phone,height,weight,availability,listing_type,seo_title,seo_description)
      VALUES(${slug},${name},${district},${city},${district},${age},${description},${JSON.stringify(images)}::jsonb,${images[0] || ""},TRUE,${phone},${height},${weight},${availability},${listingType},${seoTitle},${seoDescription})`;
    return NextResponse.json({ ok: true, slug });
  } catch (error) {
    console.error("public listing publish error at", stage, error);
    return NextResponse.json({ error: "İlan yayınlanamadı (" + stage + "): " + (error instanceof Error ? error.message : "Bilinmeyen hata") }, { status: 503 });
  }
}

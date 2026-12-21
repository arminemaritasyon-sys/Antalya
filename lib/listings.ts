import { neon } from "@neondatabase/serverless";
import type { Listing } from "@/app/data";
import { normalizeCity, normalizeDistrict } from "@/lib/locations";


// Reuse database reads inside warm Cloudflare Worker isolates. This keeps the
// public pages responsive without making listing changes permanent; entries
// expire quickly and failed requests are never cached.
type QueryCacheEntry<T> = { expiresAt: number; promise: Promise<T> };
const queryCache = new Map<string, QueryCacheEntry<unknown>>();

function cachedQuery<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
 const now = Date.now();
 const existing = queryCache.get(key) as QueryCacheEntry<T> | undefined;
 if (existing && existing.expiresAt > now) return existing.promise;
 const promise = load().catch((error) => {
  if (queryCache.get(key)?.promise === promise) queryCache.delete(key);
  throw error;
 });
 queryCache.set(key, { expiresAt: now + ttlMs, promise });
 if (queryCache.size > 150) {
  for (const [cacheKey, entry] of queryCache) {
   if (entry.expiresAt <= now || queryCache.size > 150) queryCache.delete(cacheKey);
   if (queryCache.size <= 120) break;
  }
 }
 return promise;
}

function sqlClient(){if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");return neon(process.env.DATABASE_URL);}
async function ensureTable(){
 const sql=sqlClient();
 await sql`CREATE TABLE IF NOT EXISTS listings (
  id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 18), description TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb, cover_image TEXT NOT NULL DEFAULT '', published BOOLEAN NOT NULL DEFAULT TRUE,
  contact_phone TEXT NOT NULL DEFAULT '', seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS cover_image TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS contact_phone TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS height INTEGER NOT NULL DEFAULT 0`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS weight INTEGER NOT NULL DEFAULT 0`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS availability TEXT NOT NULL DEFAULT 'Ev · Otel · Rezidans'`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'Bireysel'`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_title TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_description TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_intro TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Antalya'`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS district TEXT NOT NULL DEFAULT ''`;
 await sql`UPDATE listings SET district = area WHERE district = ''`;
 return sql;
}
function toListing(row:any):Listing{
 const city = normalizeCity(row.city || "Antalya");
 const district = normalizeDistrict(row.district || row.area || "");
 return {
  slug:String(row.slug),name:String(row.name),area:district,city,district,age:Number(row.age),
  description:String(row.description||""),coverImage:String(row.cover_image||""),initials:String(row.name).slice(0,2).toLocaleUpperCase("tr"),
  tags:[district],images:Array.isArray(row.images)?row.images:[],
  contactPhone:String(row.contact_phone||""),height:Number(row.height||0),weight:Number(row.weight||0),availability:String(row.availability||"Ev · Otel · Rezidans"),listingType:String(row.listing_type||"Bireysel"),seoTitle:String(row.seo_title||""),seoDescription:String(row.seo_description||""),seoIntro:String(row.seo_intro||"")
 };
}
const columns = "slug,name,area,city,district,age,description,images,cover_image,contact_phone,height,weight,availability,listing_type,seo_title,seo_description,seo_intro";
export async function getPublicListings():Promise<Listing[]>{
 return cachedQuery("public-listings", 60_000, async () => {
  const sql=sqlClient();
  const rows=await sql`SELECT slug,name,area,city,district,age,description,CASE WHEN jsonb_typeof(images) = 'array' THEN (SELECT COALESCE(jsonb_agg(photo ORDER BY position), '[]'::jsonb) FROM (SELECT value AS photo, ordinality AS position FROM jsonb_array_elements(images) WITH ORDINALITY AS entry(value, ordinality) WHERE ordinality <= 4) AS first_photos) ELSE '[]'::jsonb END AS images,cover_image,contact_phone,height,weight,availability,listing_type,seo_title,seo_description,seo_intro FROM listings WHERE published=TRUE ORDER BY created_at DESC`;
  return rows.map(toListing);
 });
}
export async function getPublicListing(slug:string):Promise<Listing|null>{
 return cachedQuery("public-listing:" + slug, 30_000, async () => {
  const sql=sqlClient();
  const rows=await sql`SELECT slug,name,area,city,district,age,description,images,cover_image,contact_phone,height,weight,availability,listing_type,seo_title,seo_description,seo_intro FROM listings WHERE published=TRUE AND slug=${slug} LIMIT 1`;
  return rows.length?toListing(rows[0]):null;
 });
}

export async function getRelatedListings(slug:string):Promise<Listing[]>{
 return cachedQuery("related-listings:" + slug, 30_000, async () => {
  const sql=sqlClient();
  const rows=await sql`SELECT slug,name,area,city,district,age,description,images,cover_image,contact_phone,height,weight,availability,listing_type,seo_title,seo_description,seo_intro FROM listings WHERE published=TRUE AND slug <> ${slug} AND city = (SELECT city FROM listings WHERE slug=${slug} AND published=TRUE LIMIT 1) ORDER BY CASE WHEN LOWER(district) = LOWER((SELECT district FROM listings WHERE slug=${slug} AND published=TRUE LIMIT 1)) THEN 0 ELSE 1 END, created_at DESC LIMIT 4`;
  return rows.map(toListing);
 });
}

/** Aggregate WhatsApp CTA clicks per public listing. No phone number or message is stored. */
let contactEventsTablePromise: Promise<ReturnType<typeof sqlClient>> | undefined;

function ensureContactEventsTable(): Promise<ReturnType<typeof sqlClient>> {
 if (!contactEventsTablePromise) {
  const sql = sqlClient();
  contactEventsTablePromise = (async () => {
   await sql`CREATE TABLE IF NOT EXISTS listing_contact_events (
    id BIGSERIAL PRIMARY KEY,
    listing_slug TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('whatsapp_click')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`;
   await sql`CREATE INDEX IF NOT EXISTS listing_contact_events_slug_created_idx ON listing_contact_events (listing_slug, created_at DESC)`;
   return sql;
  })().catch((error) => {
   contactEventsTablePromise = undefined;
   throw error;
  });
 }
 return contactEventsTablePromise;
}

export async function recordWhatsAppClick(slug: string): Promise<void> {
 const sql = await ensureContactEventsTable();
 await sql`INSERT INTO listing_contact_events (listing_slug, event_type)
  SELECT ${slug}, 'whatsapp_click'
  WHERE EXISTS (SELECT 1 FROM listings WHERE slug = ${slug} AND published = TRUE)`;
}

export async function getWhatsAppClickCount(slug: string): Promise<number> {
 const sql = await ensureContactEventsTable();
 const rows = await sql`SELECT COUNT(*)::int AS total FROM listing_contact_events
  WHERE listing_slug = ${slug} AND event_type = 'whatsapp_click'`;
 return Number(rows[0]?.total || 0);
}

import { neon } from "@neondatabase/serverless";
import { listings as fallback } from "@/app/data";

export async function getPublicListings() {
 if(!process.env.DATABASE_URL) return fallback;
 try {
  const sql=neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS listings (id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL, age INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '', images JSONB NOT NULL DEFAULT '[]'::jsonb, published BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  const rows=await sql`SELECT slug,name,area,age,description,images FROM listings WHERE published=TRUE ORDER BY created_at DESC`;
  if(!rows.length) return fallback;
  return rows.map((x:any)=>({...x,initials:String(x.name).slice(0,2).toLocaleUpperCase("tr"),tags:[x.area],images:Array.isArray(x.images)?x.images:[]}));
 } catch { return fallback; }
}

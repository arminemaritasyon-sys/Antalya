import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { isAdmin } from "@/lib/admin-auth";
import { normalizeCity, normalizeDistrict } from "@/lib/locations";

function sqlClient(){if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");return neon(process.env.DATABASE_URL);}
async function ensureTable(){
 const sql=sqlClient();
 await sql`CREATE TABLE IF NOT EXISTS listings (id BIGSERIAL PRIMARY KEY,slug TEXT UNIQUE NOT NULL,name TEXT NOT NULL,area TEXT NOT NULL,age INTEGER NOT NULL,description TEXT NOT NULL DEFAULT '',images JSONB NOT NULL DEFAULT '[]'::jsonb,cover_image TEXT NOT NULL DEFAULT '',published BOOLEAN NOT NULL DEFAULT TRUE,contact_phone TEXT NOT NULL DEFAULT '',seo_title TEXT NOT NULL DEFAULT '',seo_description TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS cover_image TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS contact_phone TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_title TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_description TEXT NOT NULL DEFAULT ''`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Antalya'`;
 await sql`ALTER TABLE listings ADD COLUMN IF NOT EXISTS district TEXT NOT NULL DEFAULT ''`;
 await sql`UPDATE listings SET district = area WHERE district = ''`;
 return sql;
}
export async function GET(){
 if(!(await isAdmin()))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{const sql=await ensureTable();const rows=await sql`SELECT slug,name,area,city,district,age,description,images,cover_image,published,contact_phone,seo_title,seo_description,created_at FROM listings ORDER BY created_at DESC`;return NextResponse.json(rows);}
 catch{return NextResponse.json({error:"İlanlar alınamadı."},{status:503});}
}
export async function POST(req:Request){
 if(!(await isAdmin()))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const body=await req.json();const {name,age,description,images,coverImage,contactPhone,seoTitle,seoDescription,published=true}=body;
  const city=normalizeCity(body.city||"Antalya");
  const district=normalizeDistrict(body.district||body.area||"");
  if(Array.isArray(images)&&images.length>15)return NextResponse.json({error:"Detay galerisine en fazla 15 görsel eklenebilir."},{status:400});
  if(!name||!district||!coverImage||!Number.isInteger(Number(age))||Number(age)<18)return NextResponse.json({error:"Ad, şehir, ilçe, kapak görseli ve 18+ yaş bilgisi gerekli."},{status:400});
  const slug=String(name).toLocaleLowerCase("tr").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Date.now().toString(36);
  const sql=await ensureTable();
  await sql`INSERT INTO listings(slug,name,area,city,district,age,description,images,cover_image,published,contact_phone,seo_title,seo_description) VALUES(${slug},${name},${district},${city},${district},${Number(age)},${description||""},${JSON.stringify(Array.isArray(images)?images:[])}::jsonb,${coverImage||""},${Boolean(published)},${contactPhone||""},${seoTitle||""},${seoDescription||""})`;
  return NextResponse.json({ok:true,slug});
 }catch{return NextResponse.json({error:"Kayıt başarısız."},{status:503});}
}
export async function PATCH(req:Request){
 if(!(await isAdmin()))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const body=await req.json();const {slug,name,age,description,images,coverImage,contactPhone,seoTitle,seoDescription,published}=body;
  const city=normalizeCity(body.city||"Antalya");
  const district=normalizeDistrict(body.district||body.area||"");
  if(Array.isArray(images)&&images.length>15)return NextResponse.json({error:"Detay galerisine en fazla 15 görsel eklenebilir."},{status:400});
  if(!slug||!name||!district||!coverImage||!Number.isInteger(Number(age))||Number(age)<18)return NextResponse.json({error:"Kapak görseli ve zorunlu alanları kontrol et."},{status:400});
  const sql=await ensureTable();
  const rows=await sql`UPDATE listings SET name=${name},area=${district},city=${city},district=${district},age=${Number(age)},description=${description||""},images=${JSON.stringify(Array.isArray(images)?images:[])}::jsonb,cover_image=${coverImage||""},contact_phone=${contactPhone||""},seo_title=${seoTitle||""},seo_description=${seoDescription||""},published=${Boolean(published)} WHERE slug=${slug} RETURNING slug`;
  if(!rows.length)return NextResponse.json({error:"İlan bulunamadı."},{status:404});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:"Güncelleme başarısız."},{status:503});}
}
export async function DELETE(req:Request){
 if(!(await isAdmin()))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{const {slug}=await req.json();if(!slug)return NextResponse.json({error:"İlan seçilmedi."},{status:400});const sql=await ensureTable();await sql`DELETE FROM listings WHERE slug=${slug}`;return NextResponse.json({ok:true});}
 catch{return NextResponse.json({error:"Silme işlemi başarısız."},{status:503});}
}

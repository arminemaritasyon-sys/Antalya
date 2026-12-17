import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { isAdmin } from "@/lib/admin-auth";

function sqlClient(){if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");return neon(process.env.DATABASE_URL);}
async function ensureTable(){
 const sql=sqlClient();
 await sql`CREATE TABLE IF NOT EXISTS listings (id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL, age INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '', images JSONB NOT NULL DEFAULT '[]'::jsonb, published BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
 return sql;
}
export async function GET(){
 if(!(await isAdmin())) return NextResponse.json({error:"Yetkisiz."},{status:401});
 try { const sql=await ensureTable(); const rows=await sql`SELECT slug,name,area,age,description,images,created_at FROM listings ORDER BY created_at DESC`; return NextResponse.json(rows); }
 catch(e){return NextResponse.json({error:e instanceof Error&&e.message==="DATABASE_URL_MISSING"?"Veritabanı bağlantısı henüz yapılmadı.":"İlanlar alınamadı."},{status:503});}
}
export async function POST(req:Request){
 if(!(await isAdmin())) return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const {name,area,age,description,images}=await req.json();
  if(!name||!area||!Number.isInteger(Number(age))||Number(age)<18) return NextResponse.json({error:"Ad, bölge ve 18+ yaş bilgisi gerekli."},{status:400});
  const slug=String(name).toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Date.now().toString(36);
  const sql=await ensureTable();
  await sql`INSERT INTO listings (slug,name,area,age,description,images,published) VALUES (${slug},${name},${area},${Number(age)},${description||""},${JSON.stringify(Array.isArray(images)?images:[])}::jsonb,TRUE)`;
  return NextResponse.json({ok:true,slug});
 }catch(e){return NextResponse.json({error:e instanceof Error&&e.message==="DATABASE_URL_MISSING"?"Neon veritabanı bağlanmalı.":"Kayıt başarısız."},{status:503});}
}

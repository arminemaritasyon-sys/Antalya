import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { isAdmin } from "@/lib/admin-auth";
export const runtime = "nodejs";
function db(){ if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING"); return neon(process.env.DATABASE_URL); }
async function ensureTable(){
  const sql=db();
  await sql`CREATE TABLE IF NOT EXISTS blog_automation_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id=1), enabled BOOLEAN NOT NULL DEFAULT FALSE,
    interval_minutes INTEGER NOT NULL DEFAULT 30, competitor_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb, keyword_index INTEGER NOT NULL DEFAULT 0,
    next_run_at TIMESTAMPTZ, last_run_at TIMESTAMPTZ, locked_until TIMESTAMPTZ,
    last_status TEXT NOT NULL DEFAULT 'idle', last_message TEXT NOT NULL DEFAULT '',
    last_keyword TEXT NOT NULL DEFAULT '', last_post_url TEXT NOT NULL DEFAULT '', updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`ALTER TABLE blog_automation_settings DROP CONSTRAINT IF EXISTS blog_automation_settings_interval_minutes_check`;
  await sql`DO $ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='blog_automation_settings_interval_range_check' AND conrelid='blog_automation_settings'::regclass) THEN ALTER TABLE blog_automation_settings ADD CONSTRAINT blog_automation_settings_interval_range_check CHECK (interval_minutes BETWEEN 1 AND 1440); END IF; END $`;
  await sql`INSERT INTO blog_automation_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING`;
  return sql;
}
function normalizeUrls(value:unknown){
  const values=Array.isArray(value)?value:[]; const result:string[]=[];
  for(const item of values){
    const raw=String(item||"").trim(); if(!raw) continue;
    let url:URL; try{url=new URL(raw);}catch{throw new Error("Rakip bağlantılarından biri geçersiz.");}
    const host=url.hostname.toLowerCase();
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password||!host.includes(".")||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||(url.port&& !["80","443"].includes(url.port))) throw new Error("Yalnızca herkese açık http/https rakip sayfaları ekleyebilirsin.");
    url.hash=""; const normalized=url.toString(); if(!result.includes(normalized)) result.push(normalized);
  }
  if(result.length>5) throw new Error("En fazla 5 rakip bağlantısı ekleyebilirsin.");
  return result;
}
function normalizeKeywords(value:unknown){
  const values=Array.isArray(value)?value:[]; const result:string[]=[];
  for(const item of values){const word=String(item||"").trim().replace(/\s+/g," ").slice(0,120); if(word.length<2) continue; if(!result.some(x=>x.toLocaleLowerCase("tr")===word.toLocaleLowerCase("tr"))) result.push(word);}
  return result.slice(0,100);
}
function shape(row:any){
 return {enabled:Boolean(row.enabled),interval_minutes:Number(row.interval_minutes||30),competitor_urls:Array.isArray(row.competitor_urls)?row.competitor_urls:[],keywords:Array.isArray(row.keywords)?row.keywords:[],keyword_index:Number(row.keyword_index||0),next_run_at:row.next_run_at||null,last_run_at:row.last_run_at||null,last_status:row.last_status||"idle",last_message:row.last_message||"",last_keyword:row.last_keyword||"",last_post_url:row.last_post_url||""};
}
export async function GET(){
 if(!(await isAdmin())) return NextResponse.json({error:"Yönetici girişi gerekli."},{status:401});
 try{const sql=await ensureTable();const rows=await sql`SELECT * FROM blog_automation_settings WHERE id=1`;return NextResponse.json(shape(rows[0]||{}),{headers:{"Cache-Control":"no-store"}});}
 catch{return NextResponse.json({error:"Otomasyon ayarları veritabanından alınamadı."},{status:503});}
}
export async function PUT(request:Request){
 if(!(await isAdmin())) return NextResponse.json({error:"Yönetici girişi gerekli."},{status:401});
 try{
  const body=await request.json();const urls=normalizeUrls(body.competitor_urls);const keywords=normalizeKeywords(body.keywords);
  const interval=Math.max(1,Math.min(1440,Math.floor(Number(body.interval_minutes)||30)));const enabled=Boolean(body.enabled);
  if(enabled&&!keywords.length)return NextResponse.json({error:"Otomatik yayın için en az bir anahtar kelime ekle."},{status:400});
  const sql=await ensureTable();const urlJson=JSON.stringify(urls);const keywordJson=JSON.stringify(keywords);
  const rows=await sql`UPDATE blog_automation_settings SET enabled=${enabled},interval_minutes=${interval},
   competitor_urls=${urlJson}::jsonb,keywords=${keywordJson}::jsonb,
   keyword_index=CASE WHEN keywords IS DISTINCT FROM ${keywordJson}::jsonb THEN 0 ELSE LEAST(keyword_index,GREATEST(jsonb_array_length(${keywordJson}::jsonb),0)) END,
   next_run_at=CASE WHEN ${enabled} THEN NOW()+(${interval}*INTERVAL '1 minute') ELSE NULL END,
   locked_until=NULL,last_status=CASE WHEN ${enabled} THEN 'queued' ELSE 'paused' END,
   last_message=CASE WHEN ${enabled} THEN 'Otomasyon etkin. İlk blog belirlenen aralıkta oluşturulacak.' ELSE 'Ayarlar kaydedildi; otomasyon kapalı.' END,updated_at=NOW()
   WHERE id=1 RETURNING *`;
  return NextResponse.json(shape(rows[0]));
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Otomasyon ayarları kaydedilemedi."},{status:400});}
}

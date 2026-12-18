import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

export const runtime="nodejs";
export const maxDuration=60;
const clean=(v:FormDataEntryValue|null,max:number)=>String(v||"").trim().slice(0,max);
function slugify(value:string){
 return value.toLocaleLowerCase("tr-TR").replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,65)||"ilan";
}
export async function POST(request:Request){
 try{
  if(!process.env.DATABASE_URL)throw new Error("Veritabanı bağlantısı bulunamadı.");
  if(!process.env.BLOB_READ_WRITE_TOKEN)throw new Error("Fotoğraf depolama ayarı bulunamadı.");
  const form=await request.formData();
  const name=clean(form.get("name"),80),area=clean(form.get("area"),60);
  const age=Number(form.get("age")),description=clean(form.get("description"),2500),phone=clean(form.get("phone"),25);
  const files=form.getAll("images").filter((x):x is File=>x instanceof File&&x.size>0);
  if(!name||!area||!description||!Number.isInteger(age)||age<18||age>99)return NextResponse.json({error:"İlan bilgilerini kontrol et. Yaş 18 veya üzeri olmalı."},{status:400});
  if(files.length>6)return NextResponse.json({error:"En fazla 6 fotoğraf ekleyebilirsin."},{status:400});
  if(files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8*1024*1024))return NextResponse.json({error:"Fotoğraflar JPG, PNG veya WEBP olmalı ve 8 MB'ı geçmemeli."},{status:400});
  const images:string[]=[];
  for(const file of files){
   const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
   const saved=await put("listings/"+randomUUID()+"."+ext,file,{access:"public",addRandomSuffix:false});
   images.push(saved.url);
  }
  const sql=neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS listings (
   id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL,
   age INTEGER NOT NULL CHECK (age >= 18), description TEXT NOT NULL DEFAULT '',
   images JSONB NOT NULL DEFAULT '[]'::jsonb, cover_image TEXT NOT NULL DEFAULT '', published BOOLEAN NOT NULL DEFAULT TRUE,
   contact_phone TEXT NOT NULL DEFAULT '', seo_title TEXT NOT NULL DEFAULT '',
   seo_description TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  let slug=slugify(name)+"-"+Date.now().toString(36);
  await sql`INSERT INTO listings(slug,name,area,age,description,images,cover_image,published,contact_phone)
   VALUES(${slug},${name},${area},${age},${description},${JSON.stringify(images)}::jsonb,${images[0]||""},TRUE,${phone})`;
  return NextResponse.json({ok:true,slug});
 }catch(error){
  console.error("public listing publish error",error);
  return NextResponse.json({error:error instanceof Error?error.message:"İlan yayınlanamadı."},{status:503});
 }
}

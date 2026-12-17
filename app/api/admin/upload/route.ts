import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin-auth";

export const runtime="nodejs";
export async function POST(req:Request){
 if(!(await isAdmin())) return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const form=await req.formData();
  const cover=form.get("cover");
  const files=form.getAll("files").filter((x):x is File=>x instanceof File);
  if(!(cover instanceof File)&&!files.length) return NextResponse.json({error:"Görsel seç."},{status:400});
  if(files.length>15) return NextResponse.json({error:"Detay galerisine tek seferde en fazla 15 görsel yüklenebilir."},{status:400});
  const uploadOne=async(file:File)=>{
   if(!file.type.startsWith("image/")||file.size>8*1024*1024) throw new Error("Yalnızca 8 MB altı görsel yüklenebilir.");
   const blob=await put(`listings/${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`,file,{access:"public"});
   return blob.url;
  };
  let coverUrl="";
  if(cover instanceof File)coverUrl=await uploadOne(cover);
  const urls:string[]=[];
  for(const file of files){
   urls.push(await uploadOne(file));
  }
  return NextResponse.json({urls,coverUrl});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Fotoğraf yüklenemedi."},{status:400});}
}

import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "@/lib/admin-auth";

export const runtime="nodejs";
export async function POST(req:Request){
 if(!(await isAdmin())) return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const form=await req.formData();
  const files=form.getAll("files").filter((x):x is File=>x instanceof File);
  if(!files.length) return NextResponse.json({error:"Fotoğraf seç."},{status:400});
  if(files.length>5) return NextResponse.json({error:"Tek seferde en fazla 5 fotoğraf."},{status:400});
  const urls:string[]=[];
  for(const file of files){
   if(!file.type.startsWith("image/")||file.size>8*1024*1024) return NextResponse.json({error:"Yalnızca 8 MB altı görsel yüklenebilir."},{status:400});
   const blob=await put(`listings/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`,file,{access:"public"});
   urls.push(blob.url);
  }
  return NextResponse.json({urls});
 }catch{return NextResponse.json({error:"Fotoğraf yüklenemedi."},{status:500});}
}

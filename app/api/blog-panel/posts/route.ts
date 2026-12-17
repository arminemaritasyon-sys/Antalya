import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ensureBlogTable, makeBlogSlug } from "@/lib/blogs";
export const runtime="nodejs";
function authorized(req:Request){
 const expected=process.env.ADMIN_PASSWORD||"", supplied=req.headers.get("x-blog-panel-password")||"";
 if(!expected||!supplied)return false;const a=Buffer.from(expected),b=Buffer.from(supplied);
 return a.length===b.length&&timingSafeEqual(a,b);
}
const clean=(v:unknown,n:number)=>String(v??"").trim().slice(0,n);
function values(body:any){
 const title=clean(body.title,180),excerpt=clean(body.excerpt,360),content=clean(body.content,30000);
 const seoTitle=clean(body.seo_title,65),seoDescription=clean(body.seo_description,170);
 const keywords=Array.isArray(body.keywords)?body.keywords.map((x:unknown)=>clean(x,80)).filter(Boolean).slice(0,15):[];
 const status=body.status==="published"?"published":"draft";
 if(!title||!content)return null;
 return {title,excerpt,content,seoTitle,seoDescription,keywords,status};
}
export async function GET(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Panel şifresi hatalı."},{status:401});
 try{const sql=await ensureBlogTable();const rows=await sql`SELECT id,slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status,created_at,updated_at FROM blog_posts ORDER BY updated_at DESC`;
 return NextResponse.json(rows.map((r:any)=>({...r,id:Number(r.id),keywords:Array.isArray(r.keywords)?r.keywords:[],cover_image:String(r.cover_image||"")})),{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Blog listesi alınamadı."},{status:503});}
}
export async function POST(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Panel şifresi hatalı."},{status:401});
 try{const b=await req.json(),v=values(b);if(!v)return NextResponse.json({error:"Başlık ve içerik gerekli."},{status:400});
 const sql=await ensureBlogTable(),slug=makeBlogSlug(v.title)+"-"+Date.now().toString(36);
 const rows=await sql`INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status) VALUES(${slug},${v.title},${v.excerpt},${v.content},${v.seoTitle},${v.seoDescription},${JSON.stringify(v.keywords)}::jsonb,'',${v.status}) RETURNING id,slug`;
 return NextResponse.json({ok:true,id:Number(rows[0].id),slug:rows[0].slug});
 }catch{return NextResponse.json({error:"Blog kaydedilemedi."},{status:503});}
}
export async function PATCH(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Panel şifresi hatalı."},{status:401});
 try{const b=await req.json(),id=Number(b.id),v=values(b);if(!Number.isInteger(id)||id<1||!v)return NextResponse.json({error:"Blog bilgilerini kontrol et."},{status:400});
 const sql=await ensureBlogTable();const rows=await sql`UPDATE blog_posts SET title=${v.title},excerpt=${v.excerpt},content=${v.content},seo_title=${v.seoTitle},seo_description=${v.seoDescription},keywords=${JSON.stringify(v.keywords)}::jsonb,status=${v.status},updated_at=NOW() WHERE id=${id} RETURNING id`;
 if(!rows.length)return NextResponse.json({error:"Blog bulunamadı."},{status:404});return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:"Blog güncellenemedi."},{status:503});}
}
export async function DELETE(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Panel şifresi hatalı."},{status:401});
 try{const b=await req.json(),id=Number(b.id);if(!Number.isInteger(id)||id<1)return NextResponse.json({error:"Blog seçilmedi."},{status:400});
 const sql=await ensureBlogTable();await sql`DELETE FROM blog_posts WHERE id=${id}`;return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:"Blog silinemedi."},{status:503});}
}

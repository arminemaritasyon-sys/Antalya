import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
export const runtime = "nodejs";
function authorized(req: Request) {
  const expected=process.env.ADMIN_PASSWORD||"", supplied=req.headers.get("x-blog-panel-password")||"";
  if(!expected||!supplied)return false;
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  return a.length===b.length&&timingSafeEqual(a,b);
}
function db(){if(!process.env.DATABASE_URL)throw new Error("Veritabanı bağlantısı yapılandırılmamış.");return neon(process.env.DATABASE_URL);}
async function ensure(sql:any){
 await sql`CREATE TABLE IF NOT EXISTS backlink_prospects (
  id BIGSERIAL PRIMARY KEY, domain TEXT NOT NULL, page_url TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', method TEXT NOT NULL DEFAULT 'editorial',
  anchor_text TEXT NOT NULL DEFAULT '', link_type TEXT NOT NULL DEFAULT 'nofollow',
  status TEXT NOT NULL DEFAULT 'prospect', notes TEXT NOT NULL DEFAULT '',
  http_status INTEGER, last_checked TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 )`;
}
const clean=(v:unknown,n=500)=>String(v??"").trim().slice(0,n);
function validUrl(raw:string){
 let u:URL;try{u=new URL(raw);}catch{throw new Error("Geçerli bir sayfa URL'si gir.");}
 const h=u.hostname.toLowerCase();
 if(!["http:","https:"].includes(u.protocol)||u.username||u.password||h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local")||h.endsWith(".internal")||h==="0.0.0.0"||h==="127.0.0.1"||h==="::1"||/^10\./.test(h)||/^192\.168\./.test(h)||/^172\.(1[6-9]|2\d|3[01])\./.test(h))throw new Error("Yalnızca herkese açık HTTP/HTTPS adresleri kullanılabilir.");
 return u;
}
function shape(r:any){return {...r,id:Number(r.id),http_status:r.http_status==null?null:Number(r.http_status)};}
export async function GET(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{const sql=db();await ensure(sql);const rows=await sql`SELECT * FROM backlink_prospects ORDER BY updated_at DESC LIMIT 300`;return NextResponse.json(rows.map(shape),{headers:{"Cache-Control":"no-store"}});}
 catch{return NextResponse.json({error:"Backlink kayıtları alınamadı."},{status:503});}
}

async function discover(query:string){
 const queries=[
  `Antalya ${query} blog konuk yazar tanıtım yazısı`,
  `Antalya ${query} firma rehberi işletme rehberi`,
  `Antalya ${query} haber sitesi iletişim`,
  `Antalya turizm yaşam blogu iletişim`
 ];
 const found=new Map<string,{title:string,url:string,snippet:string}>();
 const excluded=/duckduckgo|google|bing\\.|facebook|instagram|youtube|tiktok|linkedin|pinterest|x\\.com/i;
 const add=(raw:string,titleRaw:string,snippetRaw:string)=>{
  try{
   const u=new URL(raw);
   if(!["http:","https:"].includes(u.protocol)||excluded.test(u.hostname))return;
   const title=titleRaw.replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&#x27;/g,"'").replace(/&quot;/g,'"').replace(/\\s+/g," ").trim();
   if(!title||found.has(u.hostname))return;
   const snippet=snippetRaw.replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/\\s+/g," ").trim().slice(0,220);
   found.set(u.hostname,{title,url:u.origin,snippet:snippet||"Arama sonucundan bulundu; yayın ve iletişim koşulları kontrol edilmeli."});
  }catch{}
 };
 await Promise.all(queries.map(async q=>{
  try{
   const url="https://html.duckduckgo.com/html/?q="+encodeURIComponent(q);
   const res=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/122 Safari/537.36","Accept":"text/html,application/xhtml+xml"},signal:AbortSignal.timeout(12000)});
   if(!res.ok)return;
   const html=(await res.text()).slice(0,900000);
   const re=/<a\\b([^>]*)>([\\s\\S]*?)<\\/a>/gi;let m:RegExpExecArray|null;
   while((m=re.exec(html))&&found.size<24){
    const attrs=m[1];if(!/class=["'][^"']*result__a/i.test(attrs))continue;
    const href=attrs.match(/href=["']([^"']+)["']/i)?.[1];if(!href)continue;
    let target=href;
    try{const parsed=new URL(href,"https://html.duckduckgo.com");target=parsed.searchParams.get("uddg")||href;target=decodeURIComponent(target);}catch{}
    const snippet=html.slice(re.lastIndex,re.lastIndex+700).match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\\s\\S]*?)<\\//i)?.[1]||"";
    add(target,m[2],snippet);
   }
  }catch{}
 }));
 return [...found.values()].slice(0,15);
}

export async function POST(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const b=await req.json();
  if(b.action==="discover"){const results=await discover(clean(b.keywords,180)||"yerel yaşam");return NextResponse.json({ok:true,results,message:results.length?results.length+" olası yayıncı bulundu.":"Arama motoru sonuç döndürmedi; biraz sonra tekrar dene."},{headers:{"Cache-Control":"no-store"}});}
  const domain=clean(b.domain,180),page=clean(b.page_url,1000);
  if(!domain)return NextResponse.json({error:"Site adı veya alan adı gerekli."},{status:400});
  if(page)validUrl(page);
  const sql=db();await ensure(sql);
  const rows=await sql`INSERT INTO backlink_prospects(domain,page_url,contact,category,method,anchor_text,link_type,status,notes)
   VALUES(${domain},${page},${clean(b.contact,300)},${clean(b.category,120)},${clean(b.method,40)},${clean(b.anchor_text,160)},${["follow","nofollow","sponsored","ugc"].includes(b.link_type)?b.link_type:"nofollow"},${["prospect","contacted","approved","live","rejected"].includes(b.status)?b.status:"prospect"},${clean(b.notes,2000)}) RETURNING *`;
  return NextResponse.json({ok:true,item:shape(rows[0])});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Kayıt eklenemedi."},{status:400});}
}
export async function PATCH(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const b=await req.json(),id=Number(b.id);if(!Number.isInteger(id)||id<1)return NextResponse.json({error:"Kayıt seçilmedi."},{status:400});
  const page=clean(b.page_url,1000);if(page)validUrl(page);
  const sql=db();await ensure(sql);
  const rows=await sql`UPDATE backlink_prospects SET domain=${clean(b.domain,180)},page_url=${page},contact=${clean(b.contact,300)},category=${clean(b.category,120)},method=${clean(b.method,40)},anchor_text=${clean(b.anchor_text,160)},link_type=${["follow","nofollow","sponsored","ugc"].includes(b.link_type)?b.link_type:"nofollow"},status=${["prospect","contacted","approved","live","rejected"].includes(b.status)?b.status:"prospect"},notes=${clean(b.notes,2000)},updated_at=NOW() WHERE id=${id} RETURNING *`;
  if(!rows.length)return NextResponse.json({error:"Kayıt bulunamadı."},{status:404});return NextResponse.json({ok:true,item:shape(rows[0])});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Güncellenemedi."},{status:400});}
}
export async function DELETE(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{const b=await req.json(),id=Number(b.id);if(!Number.isInteger(id)||id<1)return NextResponse.json({error:"Kayıt seçilmedi."},{status:400});const sql=db();await ensure(sql);await sql`DELETE FROM backlink_prospects WHERE id=${id}`;return NextResponse.json({ok:true});}
 catch{return NextResponse.json({error:"Silinemedi."},{status:503});}
}
export async function PUT(req:Request){
 if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
 try{
  const b=await req.json(),id=Number(b.id);if(!Number.isInteger(id)||id<1)throw new Error("Kayıt seçilmedi.");
  const sql=db();await ensure(sql);const rows=await sql`SELECT page_url FROM backlink_prospects WHERE id=${id}`;
  if(!rows.length)return NextResponse.json({error:"Kayıt bulunamadı."},{status:404});
  const raw=String(rows[0].page_url||"");if(!raw)throw new Error("Önce bağlantının bulunduğu sayfa URL'sini ekle.");
  const u=validUrl(raw);let code:number|null=null,found=false,detail="";
  try{
   const res=await fetch(u.toString(),{redirect:"manual",signal:AbortSignal.timeout(12000),headers:{"User-Agent":"Mozilla/5.0 (compatible; BacklinkMonitor/1.0)"}});
   code=res.status;
   if(res.status>=300&&res.status<400){detail="Yönlendirme tespit edildi; güvenlik nedeniyle takip edilmedi.";}
   else if(res.ok){const html=(await res.text()).slice(0,1500000);const escaped=(u.hostname.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));found=new RegExp("<a\\b[^>]*href=[\"'][^\"']*"+escaped,"i").test(html)||html.includes("antalyaescort.cloud");detail=found?"Sayfada hedef alan adına ait metin bulundu; bağlantı niteliğini manuel kontrol et.":"Sayfa açıldı ancak hedef alan adına ait bağlantı doğrulanamadı.";}
   else detail="Sayfa HTTP "+res.status+" döndürdü.";
  }catch(e){detail=e instanceof Error?e.message:"Sayfa kontrol edilemedi.";}
  const updated=await sql`UPDATE backlink_prospects SET http_status=${code},last_checked=NOW(),status=CASE WHEN ${found} THEN 'live' ELSE status END,updated_at=NOW() WHERE id=${id} RETURNING *`;
  return NextResponse.json({ok:true,item:shape(updated[0]),verified:found,detail});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Kontrol başarısız."},{status:400});}
}

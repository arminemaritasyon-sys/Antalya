import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sqlClient, ensureBacklinkTables, checkDomain, scanBacklinkTargets, runBacklinkCycle } from "@/lib/backlink-automation";
export const runtime = "nodejs";
export const maxDuration = 60;

function authorized(req: Request) {
  const expected=process.env.ADMIN_PASSWORD||"", supplied=req.headers.get("x-blog-panel-password")||"";
  if(!expected||!supplied)return false;
  const a=Buffer.from(expected),b=Buffer.from(supplied);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export async function GET(req:Request) {
  if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
  try {
    const sql=sqlClient(); await ensureBacklinkTables(sql);
    const settings=await sql`SELECT * FROM backlink_auto_settings WHERE id=1`;
    const targets=await sql`SELECT * FROM backlink_auto_targets ORDER BY id`;
    const logs=await sql`SELECT * FROM backlink_auto_logs ORDER BY id DESC LIMIT 30`;
    return NextResponse.json({settings:settings[0],targets,logs},{headers:{"Cache-Control":"no-store"}});
  } catch(e) { return NextResponse.json({error:e instanceof Error?e.message:"Veriler alınamadı."},{status:503}); }
}
export async function POST(req:Request) {
  if(!authorized(req))return NextResponse.json({error:"Yetkisiz."},{status:401});
  try {
    const b=await req.json();
    if(b.action==="settings") {
      const domain=checkDomain(String(b.domain||""));
      const title=String(b.title||"").trim().slice(0,180), description=String(b.description||"").trim().slice(0,1200), email=String(b.email||"").trim().slice(0,240);
      if(email&&(!email.includes("@")||/\s/.test(email)))throw new Error("E-posta biçimini kontrol et.");
      const sql=sqlClient();await ensureBacklinkTables(sql);
      await sql`UPDATE backlink_auto_settings SET domain=${domain},title=${title},description=${description},email=${email},updated_at=NOW() WHERE id=1`;
      return NextResponse.json({ok:true});
    }
    if(b.action==="toggle") {
      const id=Number(b.id); if(!Number.isInteger(id)||id<1)throw new Error("Hedef seçilmedi.");
      const sql=sqlClient();await ensureBacklinkTables(sql);
      const rows=await sql`UPDATE backlink_auto_targets SET enabled=NOT enabled,status=CASE WHEN enabled THEN 'paused' ELSE 'approved' END WHERE id=${id} RETURNING name,enabled`;
      if(!rows.length)return NextResponse.json({error:"Hedef bulunamadı."},{status:404});
      await sql`INSERT INTO backlink_auto_logs(target,status,detail) VALUES(${rows[0].name},${rows[0].enabled?"approved":"paused"},${rows[0].enabled?"Kullanıcı otomatik gönderimi açtı.":"Kullanıcı otomatik gönderimi durdurdu."})`;
      return NextResponse.json({ok:true});
    }
    if(b.action==="scan")return NextResponse.json(await scanBacklinkTargets());
    if(b.action==="run")return NextResponse.json(await runBacklinkCycle());
    return NextResponse.json({error:"Bilinmeyen işlem."},{status:400});
  } catch(e) { return NextResponse.json({error:e instanceof Error?e.message:"İşlem başarısız."},{status:400}); }
}

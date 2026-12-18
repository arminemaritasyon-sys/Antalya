import { NextResponse } from "next/server";
import { runBacklinkCycle } from "@/lib/backlink-automation";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req:Request) {
  const secret=process.env.CRON_SECRET||"";
  if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"Yetkisiz."},{status:401});
  try { return NextResponse.json(await runBacklinkCycle()); }
  catch(e) { console.error("[backlink-automation]",e); return NextResponse.json({error:e instanceof Error?e.message:"Otomasyon başarısız."},{status:500}); }
}

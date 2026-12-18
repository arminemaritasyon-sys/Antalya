import { NextResponse } from "next/server";
import { discoverBacklinkOpportunities } from "@/lib/backlink-discovery";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req:Request) {
  const secret=process.env.CRON_SECRET||"";
  if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"Yetkisiz."},{status:401});
  try {
    const result=await discoverBacklinkOpportunities("adult directory escort directory Antalya");
    console.info("[backlink-finder] Daily scan complete", { discovered: result.total, saved: result.saved });
    return NextResponse.json({ok:true,discovered:result.total,saved:result.saved,message:"Günlük backlink fırsatı taraması tamamlandı."});
  } catch(e) {
    console.error("[backlink-finder]",e);
    return NextResponse.json({error:e instanceof Error?e.message:"Backlink taraması başarısız."},{status:500});
  }
}

import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { adminCookie, signature, isAdmin } from "@/lib/admin-auth";

export async function GET() {
  try {
    return NextResponse.json({ authenticated: await isAdmin() });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}

export async function POST(req: Request) {
  const { password } = await req.json();
  const expected = process.env.ADMIN_PASSWORD || "";
  const a = Buffer.from(String(password || ""));
  const b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !timingSafeEqual(a,b)) {
    return NextResponse.json({error:"Şifre hatalı."},{status:401});
  }
  const res = NextResponse.json({ok:true});
  res.cookies.set(adminCookie, signature(), {httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:60*60*24*30});
  return res;
}
export async function DELETE() {
 const res=NextResponse.json({ok:true});
 res.cookies.set(adminCookie,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:0});
 return res;
}

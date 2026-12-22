import { clearBlogSession } from "@/lib/blog-access";

export const runtime = "nodejs";
export async function DELETE(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return Response.json({error:"Geçersiz istek."},{status:403});
  return Response.json({ok:true},{headers:{"Set-Cookie":clearBlogSession(),"Cache-Control":"private, no-store"}});
}

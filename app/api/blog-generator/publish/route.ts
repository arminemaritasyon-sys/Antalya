import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ensureBlogTable, makeBlogSlug } from "@/lib/blogs";

export const runtime = "nodejs";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const configuredPassword = process.env.ADMIN_PASSWORD || "";
  const suppliedPassword = request.headers.get("x-blog-panel-password") || "";
  if (!configuredPassword || !suppliedPassword || !safeEqual(suppliedPassword, configuredPassword)) {
    return NextResponse.json({ error: "Panel şifresi hatalı." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const title = String(body.title || "").trim().slice(0, 180);
    const seoTitle = String(body.seoTitle || title).trim().slice(0, 65);
    const seoDescription = String(body.metaDescription || "").trim().slice(0, 170);
    const topic = String(body.topic || "").trim().slice(0, 180);
    let content = String(body.markdown || "").trim().slice(0, 30000);
    if (!title || !content) return NextResponse.json({ error: "Yayınlanacak başlık ve içerik bulunamadı." }, { status: 400 });
    content = content.replace(/^#\s+[^\n]+\n*/m, "").trim();
    const excerpt = content.split(/\n\s*\n/).map((part: string) => part.replace(/^#+\s*/, "").replace(/[*_\`]/g, "").trim()).find(Boolean)?.slice(0, 350) || seoDescription;
    const keywords = topic.split(/[,;]+/).map((word: string) => word.trim()).filter(Boolean).slice(0, 12);
    const sql = await ensureBlogTable();
    const base = makeBlogSlug(title);
    const slug = base + "-" + Date.now().toString(36);
    const rows = await sql\`INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status)
      VALUES(\${slug},\${title},\${excerpt},\${content},\${seoTitle},\${seoDescription},\${JSON.stringify(keywords)}::jsonb,'','published')
      RETURNING id,slug\`;
    return NextResponse.json({ ok: true, id: Number(rows[0].id), slug: rows[0].slug, url: "/blog/" + rows[0].slug });
  } catch {
    return NextResponse.json({ error: "Blog yayınlanamadı. Veritabanı bağlantısını kontrol et." }, { status: 503 });
  }
}

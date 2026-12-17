import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { ensureBlogTable, makeBlogSlug } from "@/lib/blogs";

export const runtime = "nodejs";

function clean(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const sql = await ensureBlogTable();
    const rows = await sql`SELECT id,slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status,created_at,updated_at
      FROM blog_posts ORDER BY updated_at DESC`;
    return NextResponse.json(rows.map((row: any) => ({
      ...row, id: Number(row.id), keywords: Array.isArray(row.keywords) ? row.keywords : [], cover_image: String(row.cover_image || "")
    })));
  } catch {
    return NextResponse.json({ error: "Blog kayıtları alınamadı. Veritabanı bağlantısını kontrol et." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    const title = clean(body.title, 180);
    const excerpt = clean(body.excerpt, 360);
    const content = clean(body.content, 30000);
    const seoTitle = clean(body.seo_title, 65);
    const seoDescription = clean(body.seo_description, 170);
    const keywords = Array.isArray(body.keywords) ? body.keywords.map((x: unknown) => clean(x, 60)).filter(Boolean).slice(0, 12) : [];
    const coverImage = clean(body.cover_image, 2000);
    const status = body.status === "published" ? "published" : "draft";
    if (!title || !content) return NextResponse.json({ error: "Başlık ve blog içeriği gerekli." }, { status: 400 });
    const sql = await ensureBlogTable();
    const base = makeBlogSlug(title);
    const slug = `${base}-${Date.now().toString(36)}`;
    const rows = await sql`INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,status)
      VALUES(${slug},${title},${excerpt},${content},${seoTitle},${seoDescription},${JSON.stringify(keywords)}::jsonb,${coverImage},${status})
      RETURNING id,slug`;
    return NextResponse.json({ ok: true, ...rows[0], id: Number(rows[0].id) });
  } catch {
    return NextResponse.json({ error: "Blog kaydedilemedi." }, { status: 503 });
  }
}

export async function PATCH(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    const id = Number(body.id);
    const title = clean(body.title, 180);
    const excerpt = clean(body.excerpt, 360);
    const content = clean(body.content, 30000);
    const seoTitle = clean(body.seo_title, 65);
    const seoDescription = clean(body.seo_description, 170);
    const keywords = Array.isArray(body.keywords) ? body.keywords.map((x: unknown) => clean(x, 60)).filter(Boolean).slice(0, 12) : [];
    const coverImage = clean(body.cover_image, 2000);
    const status = body.status === "published" ? "published" : "draft";
    if (!Number.isInteger(id) || id < 1 || !title || !content) {
      return NextResponse.json({ error: "Blog başlığı ve içeriğini kontrol et." }, { status: 400 });
    }
    const sql = await ensureBlogTable();
    const rows = await sql`UPDATE blog_posts SET title=${title},excerpt=${excerpt},content=${content},
      seo_title=${seoTitle},seo_description=${seoDescription},keywords=${JSON.stringify(keywords)}::jsonb,cover_image=${coverImage},
      status=${status},updated_at=NOW() WHERE id=${id} RETURNING id,slug`;
    if (!rows.length) return NextResponse.json({ error: "Blog bulunamadı." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Blog güncellenemedi." }, { status: 503 });
  }
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const { id } = await req.json();
    if (!Number.isInteger(Number(id)) || Number(id) < 1) return NextResponse.json({ error: "Blog seçilmedi." }, { status: 400 });
    const sql = await ensureBlogTable();
    await sql`DELETE FROM blog_posts WHERE id=${Number(id)}`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Blog silinemedi." }, { status: 503 });
  }
}

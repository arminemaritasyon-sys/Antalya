import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { isAdmin } from "@/lib/admin-auth";

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
  return neon(process.env.DATABASE_URL);
}
async function ensureTable() {
  const sql = db();
  await sql`CREATE TABLE IF NOT EXISTS blog_posts (
    id BIGSERIAL PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '',
    seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '',
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb, published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  return sql;
}
const blocked = /escort|seks|sex|erotik|cinsel|partner bul|randevu|masaj salonu|yetişkin hizmet/i;
function valid(body: any) {
  const text = [body.title, body.excerpt, body.content, body.seo_title, body.seo_description, ...(Array.isArray(body.keywords) ? body.keywords : [])].join(" ");
  return !blocked.test(text);
}
function slugify(value: string) {
  return value.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
}
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const sql = await ensureTable();
    const rows = await sql`SELECT id,slug,title,excerpt,content,seo_title,seo_description,keywords,published,created_at,updated_at FROM blog_posts ORDER BY updated_at DESC`;
    return NextResponse.json(rows);
  } catch { return NextResponse.json({ error: "Blog kayıtları alınamadı." }, { status: 503 }); }
}
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    if (!body.title?.trim() || !body.content?.trim()) return NextResponse.json({ error: "Başlık ve içerik zorunludur." }, { status: 400 });
    if (!valid(body)) return NextResponse.json({ error: "Bu panel yalnızca Antalya turizmi, ulaşım, gezi ve yerel yaşam gibi genel bilgilendirici içerikler içindir." }, { status: 400 });
    const sql = await ensureTable();
    const base = slugify(body.slug || body.title) || "antalya-rehberi";
    const slug = base + "-" + Date.now().toString(36);
    const rows = await sql`INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,published)
      VALUES(${slug},${body.title.trim()},${body.excerpt || ""},${body.content},${body.seo_title || body.title},${body.seo_description || body.excerpt || ""},${JSON.stringify(Array.isArray(body.keywords) ? body.keywords : [])}::jsonb,${Boolean(body.published)}) RETURNING id,slug`;
    return NextResponse.json({ ok: true, ...rows[0] });
  } catch { return NextResponse.json({ error: "Blog kaydedilemedi." }, { status: 503 }); }
}
export async function PATCH(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const body = await req.json();
    if (!body.id || !body.title?.trim() || !body.content?.trim()) return NextResponse.json({ error: "Kayıt, başlık ve içerik zorunludur." }, { status: 400 });
    if (!valid(body)) return NextResponse.json({ error: "Bu panel yalnızca Antalya turizmi, ulaşım, gezi ve yerel yaşam gibi genel bilgilendirici içerikler içindir." }, { status: 400 });
    const sql = await ensureTable();
    const rows = await sql`UPDATE blog_posts SET title=${body.title.trim()},excerpt=${body.excerpt || ""},content=${body.content},seo_title=${body.seo_title || body.title},seo_description=${body.seo_description || body.excerpt || ""},keywords=${JSON.stringify(Array.isArray(body.keywords) ? body.keywords : [])}::jsonb,published=${Boolean(body.published)},updated_at=NOW() WHERE id=${Number(body.id)} RETURNING id,slug`;
    if (!rows.length) return NextResponse.json({ error: "Blog bulunamadı." }, { status: 404 });
    return NextResponse.json({ ok: true, ...rows[0] });
  } catch { return NextResponse.json({ error: "Blog güncellenemedi." }, { status: 503 }); }
}
export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: "Blog seçilmedi." }, { status: 400 });
    const sql = await ensureTable();
    await sql`DELETE FROM blog_posts WHERE id=${Number(id)}`;
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Blog silinemedi." }, { status: 503 }); }
}

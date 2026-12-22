import { authorized, blogReadHeaders } from "@/lib/blog-access";
import { neon } from "@neondatabase/serverless";
import { ensureBlogTable, makeBlogSlug, invalidateBlogList } from "@/lib/blogs";

export const runtime = "nodejs";
const error = (message: string, status: number) => Response.json({ error: message }, { status });
const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function GET(req: Request) {
  if (!authorized(req)) return error("Panel şifresi hatalı.", 401);
  try {
    // The production schema already exists. Listing posts must not run DDL or legacy writes on every sign-in.
    const database = process.env.DATABASE_URL;
    if (!database) return error("Veritabanı bağlantısı yapılandırılmamış.", 503);
    const sql = neon(database);
    const params = new URL(req.url).searchParams;
    const headers = blogReadHeaders(req);
    if (params.get("view") === "list") {
      const size = 20;
      const requested = Number(params.get("page") || "1");
      const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 1000000) : 1;
      const rawFilter = params.get("filter");
      const filter = rawFilter === "published" || rawFilter === "draft" ? rawFilter : "all";
      const query = clean(params.get("q"), 120).toLocaleLowerCase("tr-TR");
      const rows = await sql`WITH filtered AS (
        SELECT id, slug, title, status, focus_keyword, updated_at FROM blog_posts
        WHERE (${filter} = 'all' OR status = ${filter})
          AND (${query} = '' OR strpos(lower(title || ' ' || slug || ' ' || coalesce(focus_keyword,'')), ${query}) > 0)
      ), page_rows AS (
        SELECT * FROM filtered ORDER BY updated_at DESC, id DESC LIMIT ${size} OFFSET ${(page-1)*size}
      )
      SELECT (SELECT COUNT(*) FROM filtered) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.updated_at DESC, p.id DESC) FROM page_rows p),'[]'::jsonb) AS posts`;
      const result = rows[0];
      const posts = Array.isArray(result?.posts) ? result.posts.map((row: Record<string, unknown>) => ({...row, id:Number(row.id)})) : [];
      return Response.json({ posts, total: Number(result?.total || 0), page, pageSize: size },
        { headers });
    }
    if (params.get("view") === "editor") {
      const rawId = Number(params.get("articleId") || "0");
      const articleId = Number.isSafeInteger(rawId) && rawId > 0 ? rawId : 0;
      const posts = await sql`SELECT id,slug,title,excerpt,CASE WHEN id=${articleId} THEN content ELSE left(content,400) END AS content,seo_title,seo_description,keywords,focus_keyword,cover_image,cover_alt,status,created_at,updated_at
        FROM blog_posts ORDER BY updated_at DESC,id DESC`;
      return Response.json(posts.map(row=>({...row,id:Number(row.id),keywords:Array.isArray(row.keywords)?row.keywords:[]})),{headers});
    }
    const posts = await sql`SELECT id,slug,title,excerpt,content,seo_title,seo_description,keywords,focus_keyword,cover_image,cover_alt,status,created_at,updated_at
      FROM blog_posts ORDER BY updated_at DESC`;
    return Response.json(posts.map(row => ({
      ...row, id: Number(row.id), keywords: Array.isArray(row.keywords) ? row.keywords : []
    })), { headers });
  } catch {
    return error("Yazılar alınamadı.", 503);
  }
}

async function save(req: Request, edit: boolean) {
  if (!authorized(req)) return error("Panel şifresi hatalı.", 401);
  try {
    const body = await req.json();
    const id = Number(body.id), title = clean(body.title, 180);
    const excerpt = clean(body.excerpt, 360), content = clean(body.content, 30000);
    const seoTitle = clean(body.seo_title, 65), description = clean(body.seo_description, 170);
    const focus = clean(body.focus_keyword, 80);
    const keywords = Array.isArray(body.keywords) ? body.keywords.map((v: unknown) => clean(v, 80)).filter(Boolean).slice(0, 15) : [];
    const status = body.status === "published" ? "published" : "draft";
    if (edit && (!Number.isSafeInteger(id) || id < 1)) return error("Yazı seçilmedi.", 400);
    if (!title || (status === "published" && !content)) return error("Başlık ve yayın için metin gerekli.", 400);
    if (String(body.content ?? "").trim().length > 30000) return error("Metin en fazla 30.000 karakter olabilir.", 400);
    const cover = clean(body.cover_image, 500);
    if (cover && !/^\/api\/media\/blog\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/.test(cover)) return error("Geçersiz kapak görseli.", 400);
    const alt = cover ? clean(body.cover_alt, 180) : "";
    const updateCover = typeof body.cover_image === "string";
    const sql = await ensureBlogTable();
    const slug = makeBlogSlug(clean(body.slug, 100) || title);
    const rows = edit
      ? await sql`UPDATE blog_posts SET title=${title},excerpt=${excerpt},content=${content},
          seo_title=${seoTitle},seo_description=${description},keywords=${JSON.stringify(keywords)}::jsonb,
          focus_keyword=CASE WHEN ${typeof body.focus_keyword === "string"} THEN ${focus} ELSE focus_keyword END,
          cover_image=CASE WHEN ${updateCover} THEN ${cover} ELSE cover_image END,
          cover_alt=CASE WHEN ${updateCover} THEN ${alt} ELSE cover_alt END,
          status=${status},updated_at=NOW() WHERE id=${id} RETURNING id,slug`
      : await sql`INSERT INTO blog_posts(slug,title,excerpt,content,seo_title,seo_description,keywords,focus_keyword,cover_image,cover_alt,status)
          VALUES(${slug},${title},${excerpt},${content},${seoTitle},${description},${JSON.stringify(keywords)}::jsonb,${focus},${cover},${alt},${status})
          ON CONFLICT (slug) DO NOTHING RETURNING id,slug`;
    if (!rows.length) return edit ? error("Yazı bulunamadı.", 404) : error("Bu adres kullanılıyor. Yazı adresini değiştirin.", 409);
    invalidateBlogList();
    return Response.json({ ok: true, id: Number(rows[0].id), slug: rows[0].slug });
  } catch {
    return error("Yazı kaydedilemedi. İçeriğiniz bu ekranda duruyor.", 503);
  }
}

export async function POST(req: Request) { return save(req, false); }
export async function PATCH(req: Request) { return save(req, true); }
export async function DELETE(req: Request) {
  if (!authorized(req)) return error("Panel şifresi hatalı.", 401);
  try {
    const id = Number((await req.json()).id);
    if (!Number.isSafeInteger(id) || id < 1) return error("Yazı seçilmedi.", 400);
    const sql = await ensureBlogTable();
    await sql`DELETE FROM blog_posts WHERE id=${id}`;
    invalidateBlogList();
    return Response.json({ ok: true });
  } catch {
    return error("Yazı silinemedi.", 503);
  }
}

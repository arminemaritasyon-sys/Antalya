import { neon } from "@neondatabase/serverless";

export type BlogPost = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  seo_title: string;
  seo_description: string;
  keywords: string[];
  focus_keyword?: string;
  cover_image: string;
  cover_alt: string;
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
};

function sqlClient() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
  return neon(process.env.DATABASE_URL);
}

export async function ensureBlogTable() {
  const sql = sqlClient();
  await sql`CREATE TABLE IF NOT EXISTS blog_posts (
    id BIGSERIAL PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    seo_title TEXT NOT NULL DEFAULT '',
    seo_description TEXT NOT NULL DEFAULT '',
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    cover_image TEXT NOT NULL DEFAULT '',
    cover_alt TEXT NOT NULL DEFAULT '',
    focus_keyword TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`ALTER TABLE blog_posts
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft',
    ADD COLUMN IF NOT EXISTS cover_image TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS cover_alt TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS focus_keyword TEXT NOT NULL DEFAULT ''`;
  const legacy = await sql`SELECT 1 FROM information_schema.columns WHERE table_name = 'blog_posts' AND column_name = 'published' LIMIT 1`;
  if (legacy.length) {
    await sql`UPDATE blog_posts SET status = CASE WHEN published THEN 'published' ELSE 'draft' END WHERE status = 'draft'`;
  }
  return sql;
}

let publishedBlogsCache: { expiresAt: number; promise: Promise<BlogPost[]> } | undefined;

export async function getPublishedBlogs(): Promise<BlogPost[]> {
  // Homepage needs only preview fields. Avoid transferring full article bodies.
  const now = Date.now();
  if (publishedBlogsCache && publishedBlogsCache.expiresAt > now) return publishedBlogsCache.promise;
  const promise = (async () => {
    const sql = sqlClient();
    const rows = await sql`SELECT id,slug,title,excerpt,''::text AS content,''::text AS seo_title,''::text AS seo_description,'[]'::jsonb AS keywords,cover_image,''::text AS cover_alt,status,created_at,updated_at
      FROM blog_posts WHERE status='published' ORDER BY created_at DESC, id DESC`;
    return rows.map((row: any) => ({
      ...row,
      id: Number(row.id),
      keywords: [],
      cover_image: String(row.cover_image || ""),
      status: "published" as const
    }));
  })().catch((error) => {
    if (publishedBlogsCache?.promise === promise) publishedBlogsCache = undefined;
    throw error;
  });
  publishedBlogsCache = { expiresAt: now + 60_000, promise };
  return promise;
}

export async function getPublishedBlog(slug: string): Promise<BlogPost | null> {
  const sql = await ensureBlogTable();
  const rows = await sql`SELECT id,slug,title,excerpt,content,seo_title,seo_description,keywords,cover_image,cover_alt,status,created_at,updated_at
    FROM blog_posts WHERE status='published' AND slug=${slug} LIMIT 1`;
  if (!rows.length) return null;
  const row: any = rows[0];
  return {
    ...row,
    id: Number(row.id),
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    cover_image: String(row.cover_image || ""),
    status: "published"
  };
}

export { makeBlogSlug } from "./blog-format";

export function invalidateBlogList() {
  publishedBlogsCache = undefined;
}

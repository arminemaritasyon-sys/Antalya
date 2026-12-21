import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";
type ImageBucket = { put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown> };

function ext(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return null;
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Geçersiz istek kaynağı." }, { status: 403 });
    }
    const form = await request.formData();
    const files = form.getAll("files").filter((v): v is File => v instanceof File);
    if (files.length < 5 || files.length > 8) return NextResponse.json({ error: "5 ile 8 arasında fotoğraf seçmelisin." }, { status: 400 });
    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: ImageBucket }).LISTING_IMAGES;
    if (!bucket) return NextResponse.json({ error: "Cloudflare R2 fotoğraf deposu henüz bağlanmadı." }, { status: 503 });

    const urls: string[] = [];
    for (const file of files) {
      const extension = ext(file.type);
      if (!extension || file.size < 1 || file.size > 8 * 1024 * 1024) {
        return NextResponse.json({ error: "Fotoğraflar JPEG, PNG veya WebP olmalı ve 8 MB sınırını aşmamalı." }, { status: 400 });
      }
      const key = `listings/public/${crypto.randomUUID()}.${extension}`;
      await bucket.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" }
      });
      urls.push(`/api/media/${key}`);
    }
    return NextResponse.json({ urls });
  } catch (error) {
    console.error("Public R2 image upload failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fotoğraflar yüklenemedi." }, { status: 503 });
  }
}

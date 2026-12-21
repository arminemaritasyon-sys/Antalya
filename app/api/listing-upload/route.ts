import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";

type ImageBucket = {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<unknown>;
};

function extension(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return null;
}

/**
 * Cloudflare R2 replacement for the former Vercel Blob client upload route.
 * Accepts multipart/form-data with one or more "files" fields and returns
 * same-origin /api/media URLs, so no Vercel storage credentials are required.
 */
export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Geçersiz istek kaynağı." }, { status: 403 });
    }

    const form = await request.formData();
    const files = form.getAll("files").filter((value): value is File => value instanceof File);
    if (files.length < 1 || files.length > 15) {
      return NextResponse.json({ error: "1 ile 15 arasında fotoğraf seçmelisin." }, { status: 400 });
    }

    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: ImageBucket }).LISTING_IMAGES;
    if (!bucket) {
      return NextResponse.json({ error: "Cloudflare R2 fotoğraf deposu bağlı değil." }, { status: 503 });
    }

    const urls: string[] = [];
    for (const file of files) {
      const ext = extension(file.type);
      if (!ext || file.size < 1 || file.size > 8 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Yalnızca JPEG, PNG veya WebP ve 8 MB altı görseller yüklenebilir." },
          { status: 400 }
        );
      }

      const key = `listings/public/${crypto.randomUUID()}.${ext}`;
      await bucket.put(key, await file.arrayBuffer(), {
        httpMetadata: {
          contentType: file.type,
          cacheControl: "public, max-age=31536000, immutable"
        }
      });
      urls.push(`/api/media/${key}`);
    }

    return NextResponse.json({ urls });
  } catch (error) {
    console.error("Cloudflare R2 listing upload failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Fotoğraflar yüklenemedi." },
      { status: 503 }
    );
  }
}

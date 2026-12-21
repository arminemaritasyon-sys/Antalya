import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

type ImageBucket = {
  put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
};

function extension(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return null;
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  try {
    const form = await req.formData();
    const cover = form.get("cover");
    const files = form.getAll("files").filter((x): x is File => x instanceof File);
    if (!(cover instanceof File) && !files.length) return NextResponse.json({ error: "Görsel seç." }, { status: 400 });
    if (files.length > 15) return NextResponse.json({ error: "Detay galerisine tek seferde en fazla 15 görsel yüklenebilir." }, { status: 400 });

    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: ImageBucket }).LISTING_IMAGES;
    if (!bucket) return NextResponse.json({ error: "Cloudflare R2 LISTING_IMAGES bağlantısı bulunamadı. Worker ayarlarında LISTING_LISTING_IMAGES adlı R2 bucket binding gerekli." }, { status: 503 });

    const uploadOne = async (file: File) => {
      const ext = extension(file.type);
      if (!ext || file.size > 8 * 1024 * 1024) throw new Error("Yalnızca JPEG, PNG veya WebP ve 8 MB altı görseller yüklenebilir.");
      const key = `listings/${crypto.randomUUID()}.${ext}`;
      await bucket.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" }
      });
      return `/api/media/${key}`;
    };

    const coverUrl = cover instanceof File ? await uploadOne(cover) : "";
    const urls: string[] = [];
    for (const file of files) urls.push(await uploadOne(file));
    return NextResponse.json({ urls, coverUrl });
  } catch (error) {
    console.error("Cloudflare R2 listing upload failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Fotoğraf yüklenemedi." }, { status: 400 });
  }
}

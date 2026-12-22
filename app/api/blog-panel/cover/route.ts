import { getCloudflareContext } from "@opennextjs/cloudflare";
import { authorized } from "@/lib/blog-access";

export const runtime = "nodejs";

type Bucket = {
  put(key: string, data: ArrayBuffer, options: { httpMetadata: { contentType: string; cacheControl: string } }): Promise<unknown>;
};

function imageType(bytes: Uint8Array) {
  const starts = (...expected: number[]) => expected.every((n, i) => bytes[i] === n);
  if (starts(255, 216, 255)) return ["image/jpeg", "jpg"];
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return ["image/png", "png"];
  if (starts(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return ["image/webp", "webp"];
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Yönetici girişi gerekli." }, { status: 401 });
  try {
    const file = (await request.formData()).get("cover");
    if (!(file instanceof File) || !file.size || file.size > 8 * 1024 * 1024) {
      return Response.json({ error: "En fazla 8 MB boyutunda bir görsel seçin." }, { status: 400 });
    }
    const data = await file.arrayBuffer();
    const type = imageType(new Uint8Array(data));
    if (!type || type[0] !== file.type) {
      return Response.json({ error: "JPEG, PNG veya WebP dosyası gerekli." }, { status: 400 });
    }
    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: Bucket }).LISTING_IMAGES;
    if (!bucket) throw new Error("Missing media bucket");
    const key = "blog/" + crypto.randomUUID() + "." + type[1];
    await bucket.put(key, data, { httpMetadata: { contentType: type[0], cacheControl: "public, max-age=31536000, immutable" } });
    return Response.json({ url: "/api/media/" + key });
  } catch {
    return Response.json({ error: "Kapak görseli yüklenemedi. Yeniden deneyin." }, { status: 503 });
  }
}

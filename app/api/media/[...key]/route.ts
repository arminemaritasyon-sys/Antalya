import { getCloudflareContext } from "@opennextjs/cloudflare";

type ImageBucket = { get(key: string): Promise<any> };

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = parts.join("/");
  if (!key || key.split("/").some(part => part === "." || part === "..")) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { LISTING_IMAGES?: ImageBucket }).LISTING_IMAGES;
    if (!bucket) return new Response("Image storage unavailable", { status: 503 });
    const object = await bucket.get(key);
    if (!object) return new Response("Not found", { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata?.(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "public, max-age=31536000, immutable");
    headers.set("x-content-type-options", "nosniff");
    if (!headers.has("content-type")) headers.set("content-type", "application/octet-stream");
    return new Response(object.body, { headers });
  } catch (error) {
    console.error("R2 image read failed:", error);
    return new Response("Image unavailable", { status: 503 });
  }
}

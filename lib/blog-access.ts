import { timingSafeEqual } from "node:crypto";

export function authorized(req: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  const supplied = req.headers.get("x-blog-panel-password");
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

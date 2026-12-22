import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "antalya_blog_session";
const SESSION_SECONDS = 12 * 60 * 60;

function equal(a: string, b: string) {
  const one = Buffer.from(a), two = Buffer.from(b);
  return one.length === two.length && timingSafeEqual(one, two);
}

function passwordAuthorized(req: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  const supplied = req.headers.get("x-blog-panel-password");
  return !!expected && !!supplied && equal(expected, supplied);
}

function signature(expiry: string, secret: string) {
  return createHmac("sha256", secret).update("blog-panel:v1:" + expiry).digest("hex");
}

function validSession(req: Request) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return false;
  const raw = req.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!raw) return false;
  const [expiry, mac, extra] = raw.split(".");
  if (extra !== undefined || !expiry || !mac || !/^\d+$/.test(expiry) || !/^[a-f0-9]{64}$/.test(mac)) return false;
  const at = Number(expiry), now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(at) || at <= now || at > now + SESSION_SECONDS) return false;
  return equal(mac, signature(expiry, secret));
}

export function authorized(req: Request) {
  if (passwordAuthorized(req)) return true;
  if (!validSession(req)) return false;
  // The browser sends Origin on modifying same-origin fetches. Do not allow
  // cookie-based writes from another origin, including another subdomain.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.get("origin") !== new URL(req.url).origin) return false;
  return true;
}

export function blogReadHeaders(req: Request) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const secret = process.env.ADMIN_PASSWORD;
  if (secret && passwordAuthorized(req)) {
    const expiry = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
    const value = expiry + "." + signature(expiry, secret);
    headers.set("Set-Cookie", COOKIE + "=" + value + "; Max-Age=" + SESSION_SECONDS + "; Path=/api/blog-panel; HttpOnly; Secure; SameSite=Strict");
  }
  return headers;
}

export function clearBlogSession() {
  return COOKIE + "=; Max-Age=0; Path=/api/blog-panel; HttpOnly; Secure; SameSite=Strict";
}

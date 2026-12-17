import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const cookieName = "antalya_admin";
function signature() {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) throw new Error("ADMIN_PASSWORD is not configured");
  return createHmac("sha256", secret).update("antalya-admin-session-v1").digest("hex");
}
export async function isAdmin() {
  const value = (await cookies()).get(cookieName)?.value || "";
  const expected = signature();
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a,b);
}
export const adminCookie = cookieName;
export { signature };

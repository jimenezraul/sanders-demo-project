import { createHmac, timingSafeEqual } from "node:crypto";
import type { AstroCookies } from "astro";

const token = import.meta.env.SANITY_API_READ_TOKEN;
const COOKIE = "sanity-preview";
const HOURS = 12;

// Local development only: always show drafts. A deployed site ignores this setting
export const alwaysPreview =
  import.meta.env.DEV && import.meta.env.PUBLIC_SANITY_VISUAL_EDITING_ENABLED === "true";

// Deployed, the Studio is on another domain, so the cookie must be allowed inside its frame.
// "partitioned" keeps it there: the same browser still sees published content in a normal tab
const cookieOptions = import.meta.env.PROD
  ? ({ path: "/", httpOnly: true, secure: true, sameSite: "none", partitioned: true } as const)
  : ({ path: "/", httpOnly: true, sameSite: "lax" } as const);

// Signed with the read token, which only the server knows, so a visitor can't make their own cookie
const sign = (expires: string) => createHmac("sha256", token!).update(`preview:${expires}`).digest("hex");

export function startPreview(cookies: AstroCookies) {
  const expires = String(Date.now() + HOURS * 60 * 60 * 1000);
  cookies.set(COOKIE, `${expires}.${sign(expires)}`, { ...cookieOptions, maxAge: HOURS * 60 * 60 });
}

export function stopPreview(cookies: AstroCookies) {
  cookies.delete(COOKIE, cookieOptions);
}

export function isPreview(cookies: AstroCookies): boolean {
  if (!token) return false;
  if (alwaysPreview) return true;

  const [expires, signature] = (cookies.get(COOKIE)?.value ?? "").split(".");
  if (!expires || !signature || !(Number(expires) > Date.now())) return false;

  const expected = Buffer.from(sign(expires));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

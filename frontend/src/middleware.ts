import { defineMiddleware } from "astro:middleware";
import { langFromPath } from "./utils/i18n";
import { isPreview } from "./utils/preview";
import { findRedirect } from "./utils/redirects";

// Files and endpoints never redirect: /_astro/..., /api/..., /favicon.svg
const skipRedirects = (path: string) => path.startsWith("/_") || path.startsWith("/api/") || /\.[a-z0-9]+$/i.test(path);

// Sends old URLs to their new place, then decides for each request whether to show drafts
// (editors in Presentation) or published content, and in which language
export const onRequest = defineMiddleware(async ({ cookies, locals, isPrerendered, originPathname, url, redirect }, next) => {
  // Redirects from the Studio, like the URLs of the old site
  if (!isPrerendered && !skipRedirects(url.pathname)) {
    const match = await findRedirect(url.pathname);
    if (match) return redirect(match.destination + url.search, match.permanent ? 301 : 302);
  }

  locals.preview = !isPrerendered && isPreview(cookies);
  // English, or Spanish for URLs under /es. The URL the visitor asked for, so a Spanish page
  // that rewrites to /404 still shows it in Spanish
  locals.lang = langFromPath(originPathname);
  const response = await next();
  // Drafts must never be stored in a shared cache
  if (locals.preview) response.headers.set("Cache-Control", "private, no-store");
  return response;
});

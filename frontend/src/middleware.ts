import { defineMiddleware } from "astro:middleware";
import { langFromPath, videoCategoryPath, VIDEOS_PATH } from "./utils/i18n";
import { isPreview } from "./utils/preview";
import { findRedirect } from "./utils/redirects";

// Files and endpoints never redirect: /_astro/..., /api/..., /favicon.svg. Nor do the pages of video
// categories (src/pages/video-category/[slug].astro), which the import once sent to /videos with
// Redirect documents
const skipRedirects = (path: string) =>
  path.startsWith("/_") || path.startsWith("/api/") || path.startsWith("/video-category/") || /\.[a-z0-9]+$/i.test(path);

// Adds the query of the old URL (like ?utm_source=...) to the destination, which can have its own
// (like /videos?category=car-accidents). The destination's values win
function withSearch(destination: string, search: string): string {
  if (!search) return destination;
  const [path, hash = ""] = destination.split("#");
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(search);
  new URLSearchParams(query).forEach((value, key) => params.set(key, value));
  const merged = params.toString();
  return `${base}${merged ? `?${merged}` : ""}${hash ? `#${hash}` : ""}`;
}

// Sends old URLs to their new place, then decides for each request whether to show drafts
// (editors in Presentation) or published content, and in which language
export const onRequest = defineMiddleware(async ({ cookies, locals, isPrerendered, originPathname, url, redirect }, next) => {
  // Redirects from the Studio, like the URLs of the old site
  if (!isPrerendered && !skipRedirects(url.pathname)) {
    const match = await findRedirect(url.pathname);
    if (match) return redirect(withSearch(match.destination, url.search), match.permanent ? 301 : 302);
  }

  // Each video category has its own page: /videos?category=car-accidents (a Filter Dropdown without
  // JavaScript, or an old shared link) goes to /video-category/car-accidents/
  const videoCategory = url.searchParams.get("category");
  if (videoCategory && /^[\w-]{1,96}$/.test(videoCategory) && url.pathname.replace(/\/+$/, "") === VIDEOS_PATH) {
    const search = new URLSearchParams(url.search);
    search.delete("category");
    const rest = search.toString();
    return redirect(`${videoCategoryPath(videoCategory)}${rest ? `?${rest}` : ""}`, 301);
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

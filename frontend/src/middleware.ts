import { defineMiddleware } from "astro:middleware";
import { langFromPath } from "./utils/i18n";
import { isPreview } from "./utils/preview";

// Decides for each request whether to show drafts (editors in Presentation) or published content
export const onRequest = defineMiddleware(async ({ cookies, locals, isPrerendered, originPathname }, next) => {
  locals.preview = !isPrerendered && isPreview(cookies);
  // English, or Spanish for URLs under /es. The URL the visitor asked for, so a Spanish page
  // that rewrites to /404 still shows it in Spanish
  locals.lang = langFromPath(originPathname);
  const response = await next();
  // Drafts must never be stored in a shared cache
  if (locals.preview) response.headers.set("Cache-Control", "private, no-store");
  return response;
});

import { defineMiddleware } from "astro:middleware";
import { isPreview } from "./utils/preview";

// Decides for each request whether to show drafts (editors in Presentation) or published content
export const onRequest = defineMiddleware(async ({ cookies, locals, isPrerendered }, next) => {
  locals.preview = !isPrerendered && isPreview(cookies);
  const response = await next();
  // Drafts must never be stored in a shared cache
  if (locals.preview) response.headers.set("Cache-Control", "private, no-store");
  return response;
});

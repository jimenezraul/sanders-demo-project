import { validatePreviewUrl } from "@sanity/preview-url-secret";
import type { APIRoute } from "astro";
import { sanityClient } from "sanity:client";
import { startPreview } from "../../../utils/preview";

const token = import.meta.env.SANITY_API_READ_TOKEN;

// Presentation opens this with a short-lived secret that only a logged-in Studio user can create
export const GET: APIRoute = async ({ request, cookies, redirect }) => {
  if (!token) return new Response("SANITY_API_READ_TOKEN is missing", { status: 500 });

  const { isValid, redirectTo = "/" } = await validatePreviewUrl(
    sanityClient.withConfig({ token }),
    request.url,
  );
  if (!isValid) return new Response("Invalid or expired preview link", { status: 401 });

  startPreview(cookies);
  // One leading slash only, so the link can't lead to another site
  return redirect(redirectTo.replace(/^\/+/, "/"), 307);
};

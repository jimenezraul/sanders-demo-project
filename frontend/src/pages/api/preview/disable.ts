import type { APIRoute } from "astro";
import { stopPreview } from "../../../utils/preview";

// Back to the published site
export const GET: APIRoute = ({ cookies, redirect }) => {
  stopPreview(cookies);
  return redirect("/", 307);
};

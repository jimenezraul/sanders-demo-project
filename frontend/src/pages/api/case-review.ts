import type { APIRoute } from "astro";
import {
  deliverCaseReview,
  NotConnectedError,
  WHAT_HAPPENED,
  type CaseReview,
} from "../../utils/case-review";

const json = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// Receives the Case Review form. Answers { ok: true }, or { ok: false, fields } for invalid fields
export const POST: APIRoute = async ({ request }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return json(400, { ok: false });
  }

  const read = (name: string, max: number) => {
    const value = data.get(name);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  };

  // Hidden field people never see. Only bots fill it in, so drop the message quietly
  if (read("website", 200)) return json(200, { ok: true });

  const review: CaseReview = {
    firstName: read("firstName", 100),
    lastName: read("lastName", 100),
    phone: read("phone", 40),
    email: read("email", 200),
    whatHappened: read("whatHappened", 100),
    details: read("details", 5000),
  };

  const digits = review.phone.replace(/\D/g, "").length;
  const invalid = [
    !review.firstName && "firstName",
    !review.lastName && "lastName",
    (digits < 10 || digits > 15) && "phone",
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(review.email) && "email",
    !WHAT_HAPPENED.includes(review.whatHappened) && "whatHappened",
    !review.details && "details",
    data.get("consent") !== "yes" && "consent",
  ].filter(Boolean);
  if (invalid.length) return json(422, { ok: false, fields: invalid });

  try {
    await deliverCaseReview(review);
    return json(200, { ok: true });
  } catch (error) {
    // Never log the submission itself: it holds private details
    console.error("Case review not delivered:", error instanceof Error ? error.message : "unknown error");
    return json(error instanceof NotConnectedError ? 503 : 502, { ok: false });
  }
};

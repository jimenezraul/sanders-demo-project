// Shared by the Case Review form and its endpoint (pages/api/case-review.ts)

export const WHAT_HAPPENED = [
  "Motor Vehicle Accident",
  "Construction Accident",
  "Workplace Accident",
  "Slip and Fall",
  "Medical Malpractice",
  "Other",
];

export interface CaseReview {
  firstName: string;
  lastName: string;
  /** Cleaned by normalizePhone */
  phone: string;
  email: string;
  whatHappened: string;
  details: string;
}

/**
 * Turns any way of typing a US number into 10 digits: "(516) 741-4799" and "+1 516.741.4799"
 * both become "5167414799". Numbers from other countries keep their + and country code.
 * Returns null when it isn't a valid number.
 */
export function normalizePhone(input: string): string | null {
  // Leave out an extension, like "ext. 12" or "x12"
  const number = input.trim().replace(/\s*(?:extension|ext\.?|x|#)\s*\d+$/i, "");
  // Letters are a mistake here, except in an extension
  if (/[a-z]/i.test(number)) return null;

  const digits = number.replace(/\D/g, "");
  const international = number.startsWith("+") ? digits : digits.startsWith("011") ? digits.slice(3) : null;
  if (international && !international.startsWith("1")) {
    return /^\d{8,15}$/.test(international) ? `+${international}` : null;
  }

  const local = (international ?? digits).replace(/^1/, "");
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(local) ? local : null;
}

/** Thrown while there is nowhere to send submissions */
export class NotConnectedError extends Error {}

/**
 * Sends a submission to the firm. Not connected yet: until this delivers somewhere (email,
 * a CRM...), the form asks visitors to call instead of pretending the message was sent.
 * Don't store submissions in the Sanity dataset: they hold private medical and legal details.
 */
export async function deliverCaseReview(_review: CaseReview): Promise<void> {
  throw new NotConnectedError("Case review submissions are not connected to a destination yet");
}

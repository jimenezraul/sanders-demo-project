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
  phone: string;
  email: string;
  whatHappened: string;
  details: string;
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

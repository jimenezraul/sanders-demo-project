/** A date like "December 18, 2026", or "18 de diciembre de 2026" in Spanish */
export function formatDate(date: string, lang: "en" | "es" = "en") {
  return new Date(date).toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
    // The firm's time zone, so the day is the same wherever the server runs
    timeZone: "America/New_York",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Formats a case result amount the way the site shows it:
 * 2250000 → "$2.25M", 1200000000 → "$1.20B", 850000 → "$850K", 5000 → "$5,000"
 */
export function formatAmount(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  // $1.025M, not $1.02M: a third decimal only when the amount has one
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(amount % 10_000 ? 3 : 2)}M`;
  if (amount >= 100_000) return `$${Math.round(amount / 1_000)}K`;
  return `$${amount.toLocaleString("en-US")}`;
}

/** The number in an amount written by hand: "$1.5M" is 1500000. Text like "Full Policy" is 0 */
export function amountValue(text: string | null | undefined): number {
  const [, number, unit] = text?.replace(/,/g, "").match(/([\d.]+)\s*(k|m|b)?/i) ?? [];
  return (Number(number) || 0) * ({ k: 1e3, m: 1e6, b: 1e9 }[unit?.toLowerCase() ?? ""] ?? 1);
}

/** "5167414799" becomes "516-741-4799". Anything else is shown as it is */
export function formatPhone(phone: string): string {
  return phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
}

/** A US phone number in a text: "(833) 726-3377", "833-SANDERS" */
export const PHONE_TEXT = /(?:\+?\b1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.–-]*(?:\d{3}[\s.–-]?\d{4}\b|SANDERS\b)/gi;

/** Text to a link anchor: "Why Choose Us?" becomes "why-choose-us" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

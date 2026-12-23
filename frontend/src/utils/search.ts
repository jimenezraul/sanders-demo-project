// Turns what a visitor types in the search box into GROQ conditions (see searchSite in ./sanity.ts)
import type { Lang } from "./i18n";

const MAX_WORDS = 8;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "");
const ACCENTS: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú", n: "ñ" };

/** "Truck Accident's" is ["truck", "accident"]: words of 2 or more letters or numbers */
export function searchWords(query: string): string[] {
  const words = query.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words)].filter((word) => word.length > 1).slice(0, MAX_WORDS);
}

/**
 * The patterns that find a word, also as the start of a longer one. Sanity tells "medica" and "médica"
 * apart, so a Spanish word is looked for without accents and with each accent it can have
 */
export function searchPatterns(word: string, lang: Lang): string[] {
  const bare = plain(word);
  const spellings = new Set([word, bare]);
  if (lang === "es") {
    [...bare].forEach((letter, index) => {
      if (ACCENTS[letter]) spellings.add(bare.slice(0, index) + ACCENTS[letter] + bare.slice(index + 1));
    });
  }
  return [...spellings].map((spelling) => `${spelling}*`);
}

/** A text cut at a word, for the summary of a result */
export function excerpt(text: string, length = 240): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= length) return clean;
  return `${clean.slice(0, clean.lastIndexOf(" ", length)).replace(/[\s,;:.–—-]+$/, "")}…`;
}

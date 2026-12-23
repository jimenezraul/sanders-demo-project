// Phone numbers in rich text, as links to the phone in Settings. On the old site many showed
// "(833) SANDERS" and dialed another number, or weren't links.
import { randomBytes } from "node:crypto";

/** A US phone number in a text: (833) 726-3377, 833-SANDERS, 1-800-FAIR-PLAY (1-800-324-7752) */
export const PHONE = /(?:1-800-FAIR-PLAY\s*\(1-800-324-7752\)|(?:\+?\b1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.–-]*(?:\d{3}[\s.–-]?\d{4}\b|SANDERS\b))/gi;

const isTel = (url) => typeof url === "string" && /^tel:/i.test(url.trim());
const key = () => randomBytes(6).toString("hex");

/**
 * A copy of a value with every phone in its rich text linked to Settings, and written as `label`.
 * Texts with the address of an office (`zips`) keep the number of that office. Attorneys and
 * offices have their phone in a field, not in rich text, so it isn't touched
 */
export function phonesToSettings(value, { label, zips = [] }) {
  if (Array.isArray(value)) return value.map((item) => phonesToSettings(item, { label, zips }));
  if (!value || typeof value !== "object") return value;
  if (value._type === "block" && Array.isArray(value.children)) return block(value, { label, zips });
  const copy = Object.fromEntries(Object.entries(value).map(([field, item]) => [field, phonesToSettings(item, { label, zips })]));
  if (copy._type === "buttonWidget" && copy.linkType !== "phone" && isTel(copy.url)) {
    copy.linkType = "phone";
    delete copy.url;
  }
  return copy;
}

function block(value, { label, zips }) {
  const text = value.children.map((child) => child.text ?? "").join("");
  if (zips.some((zip) => text.includes(zip))) return value;
  const markDefs = (value.markDefs ?? []).map((def) => {
    if (def._type !== "link" || !isTel(def.href)) return def;
    const { href, ...rest } = def;
    return { ...rest, linkType: "phone" };
  });
  const links = new Map(markDefs.filter((def) => def._type === "link").map((def) => [def._key, def]));

  const children = value.children.flatMap((child) => {
    if (typeof child.text !== "string") return [child];
    const link = (child.marks ?? []).map((mark) => links.get(mark)).find(Boolean);
    if (link?.linkType === "phone") return [{ ...child, text: child.text.replace(PHONE, label) }];
    // A number in the text of another link: that link stays
    if (link) return [child];
    const parts = [];
    let end = 0;
    for (const match of child.text.matchAll(PHONE)) {
      const def = { _key: key(), _type: "link", linkType: "phone" };
      markDefs.push(def);
      if (match.index > end) parts.push({ text: child.text.slice(end, match.index), marks: child.marks ?? [] });
      parts.push({ text: label, marks: [...(child.marks ?? []), def._key] });
      end = match.index + match[0].length;
    }
    if (!parts.length) return [child];
    if (end < child.text.length) parts.push({ text: child.text.slice(end), marks: child.marks ?? [] });
    return parts.map((part, index) => ({ ...child, ...part, _key: index ? key() : child._key }));
  });
  return { ...value, markDefs, children };
}

// Reads a WordPress export (WXR) into plain objects: posts with their custom fields and terms,
// attachments, terms, and the Polylang translation groups.
import { readFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";

const LISTS = new Set(["item", "wp:postmeta", "category", "wp:term", "wp:category", "wp:tag", "wp:author"]);

const text = (value) => {
  if (value == null) return "";
  if (typeof value === "object") return String(value["#text"] ?? "");
  return String(value);
};

/** The path of a URL, without the domain and trailing slash: "/about/team" */
export function pathOf(url) {
  try {
    const path = new URL(url, "https://example.com").pathname.replace(/\/+$/, "");
    return path || "/";
  } catch {
    return undefined;
  }
}

/**
 * PHP serialized arrays, as WordPress stores some custom fields: the values of
 * a:2:{i:0;s:3:"410";i:1;s:3:"361";} are ["410", "361"]. Only flat arrays of strings and numbers
 */
export function unserializeList(value) {
  if (!value || !value.startsWith("a:")) return [];
  // Keys and values alternate: i:0 s:3:"410" i:1 s:3:"361" ...
  const tokens = [...value.matchAll(/s:\d+:"([^"]*)"|i:(\d+)|b:([01])/g)].map((match) => match[1] ?? match[2] ?? match[3]);
  return tokens.filter((_, index) => index % 2 === 1);
}

/** Polylang term descriptions like a:2:{s:2:"en";i:12;s:2:"es";i:34;} as { en: "12", es: "34" } */
export function unserializeMap(value) {
  const map = {};
  for (const match of (value ?? "").matchAll(/s:\d+:"([^"]+)";(?:i:(\d+)|s:\d+:"([^"]*)");/g)) {
    map[match[1]] = match[2] ?? match[3];
  }
  return map;
}

export function readExport(file) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    textNodeName: "#text",
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: false,
    processEntities: true,
    isArray: (name) => LISTS.has(name),
  });
  const channel = parser.parse(readFileSync(file, "utf8")).rss.channel;

  const terms = (channel["wp:term"] ?? []).map((term) => ({
    id: text(term["wp:term_id"]).trim(),
    taxonomy: text(term["wp:term_taxonomy"]).trim(),
    slug: decodeURIComponent(text(term["wp:term_slug"]).trim()),
    name: text(term["wp:term_name"]).trim(),
    parent: text(term["wp:term_parent"]).trim(),
    description: text(term["wp:term_description"]),
  }));

  const posts = (channel.item ?? []).map((item) => {
    const meta = {};
    for (const row of item["wp:postmeta"] ?? []) meta[text(row["wp:meta_key"])] = text(row["wp:meta_value"]);
    const categories = (item.category ?? []).map((category) => ({
      domain: category.domain,
      slug: decodeURIComponent(category.nicename ?? ""),
      name: text(category).trim(),
    }));
    const link = text(item.link).trim();
    return {
      id: text(item["wp:post_id"]).trim(),
      type: text(item["wp:post_type"]).trim(),
      status: text(item["wp:status"]).trim(),
      title: text(item.title).trim(),
      slug: decodeURIComponent(text(item["wp:post_name"]).trim()),
      link,
      path: pathOf(link),
      date: text(item["wp:post_date_gmt"]).trim(),
      localDate: text(item["wp:post_date"]).trim(),
      parent: text(item["wp:post_parent"]).trim(),
      menuOrder: Number(text(item["wp:menu_order"]).trim() || 0),
      content: text(item["content:encoded"]),
      excerpt: text(item["excerpt:encoded"]),
      attachmentUrl: text(item["wp:attachment_url"]).trim(),
      meta,
      categories,
      terms: (domain) => categories.filter((category) => category.domain === domain),
      language: categories.find((category) => category.domain === "language")?.slug,
      translationGroup: categories.find((category) => category.domain === "post_translations")?.slug,
    };
  });

  return {
    siteUrl: text(channel.link).trim().replace(/\/+$/, ""),
    terms,
    posts,
  };
}

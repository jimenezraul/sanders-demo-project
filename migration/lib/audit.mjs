// Checks that nothing was lost: takes every text, image, video and link of a WordPress post straight
// from the export, and looks for each one in the Sanity document. It doesn't use the converter, so a
// widget the converter forgets shows up here.

/** Letters and numbers only: quotes, dashes, spaces and tags don't matter */
export const squash = (text) =>
  decodeEntities(String(text ?? ""))
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();

const NAMED = { amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", sect: "§", copy: "©", reg: "®", trade: "™", eacute: "é" };
function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (entity, name) => NAMED[name.toLowerCase()] ?? entity);
}

const BREAKS = /<\/?(?:p|div|h[1-6]|li|ul|ol|table|thead|tbody|tr|td|th|blockquote|section|details|summary|figure|figcaption|iframe|button|hr|br)\b[^>]*>|\n\s*\n|\r?\n/gi;

const youtubeId = (url) => url?.match(/(?:v=|embed\/|shorts\/|youtu\.be\/)([\w-]{11})/)?.[1];

/** The texts, images, videos and links in some HTML */
export function piecesOfHtml(html, pieces = { texts: [], images: [], videos: [], links: [] }) {
  const source = String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script|noscript|form|svg)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\[\/?[a-z_][\w-]*(?:\s[^\]]*)?\]/gi, "");
  for (const match of source.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) pieces.images.push(match[1]);
  for (const match of source.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) pieces.links.push(decodeEntities(match[1]).trim());
  for (const match of source.matchAll(/https?:\/\/[^\s"'<]*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s"'<]+/gi)) {
    // A link to YouTube in a sentence is a link, checked above
    if (youtubeId(match[0]) && source[match.index - 1] !== '"') pieces.videos.push(match[0]);
    else if (youtubeId(match[0]) && /src=$/.test(source.slice(0, match.index - 1))) pieces.videos.push(match[0]);
  }
  for (const text of source.replace(BREAKS, "\u0000").replace(/<[^>]*>/g, "").split("\u0000")) {
    const value = decodeEntities(text).replace(/\s+/g, " ").trim();
    if (squash(value).length > 1 && !/^https?:\/\/\S+$/.test(value)) pieces.texts.push(value);
  }
  return pieces;
}

// Settings of an Elementor widget that are code, style or messages nobody sees
const NOT_CONTENT = /^_|css|typography|font|color|icon|query|nothing_found|animation|html_tag|condition|dce_|shape|align|size|position|aria|prefix|suffix|classes|mul_form|slide_title|anchor|schema|alt$|^id$|^source$|title_tag|item_title_icon/i;

/** The same for an Elementor page: every setting with words, of every widget, known or not */
export function piecesOfElementor(elements) {
  const pieces = { texts: [], images: [], videos: [], links: [] };
  const setting = (name, value, dynamic) => {
    if (NOT_CONTENT.test(name) || dynamic?.[name]) return;
    if (Array.isArray(value)) value.forEach((item) => setting(name, item));
    else if (value && typeof value === "object") {
      if (/image|photo/.test(name) && value.url) pieces.images.push(value.url);
      else if (/link/.test(name)) value.url && pieces.links.push(decodeEntities(value.url).trim());
      else for (const [field, item] of Object.entries(value)) setting(field, item);
    } else if (typeof value === "string") {
      if (/youtube_url|vimeo_url/.test(name)) pieces.videos.push(value);
      else if (/\s|<|[^\x00-\x7f]|^[$A-Z]/.test(value) && /[\p{L}\p{N}]/u.test(value) && !/^(https?:|#|rgba?\()/.test(value)) piecesOfHtml(value, pieces);
    }
  };
  const walk = (element) => {
    const settings = Array.isArray(element.settings) ? {} : (element.settings ?? {});
    const dynamic = settings.__dynamic__ ?? {};
    const type = element.widgetType;
    for (const [name, value] of Object.entries(settings)) {
      if (["__globals__", "__dynamic__", "display_condition_list"].includes(name)) continue;
      // Every video widget has an example URL for the kinds of video it isn't
      if (/^(youtube|vimeo|dailymotion|videopress)_url$/.test(name) && !name.startsWith(settings.video_type || "youtube")) continue;
      if (!type && !["background_image", "link"].includes(name)) continue;
      if (type === "divider" || type === "breadcrumbs" || /gf-styler/.test(type ?? "") || /^loop-/.test(type ?? "")) continue;
      if (type === "nested-accordion" && JSON.stringify(dynamic).includes("table_of_contents")) continue;
      setting(name, value, dynamic);
    }
    for (const child of element.elements ?? []) walk(child);
  };
  elements.forEach(walk);
  return pieces;
}

/** Everything in a Sanity document: its texts, assets, videos, links and references */
export function piecesOfDocument(value, out = { texts: [], assets: new Set(), videos: new Set(), links: new Set(), refs: new Set() }) {
  if (Array.isArray(value)) value.forEach((item) => piecesOfDocument(item, out));
  else if (value && typeof value === "object") {
    if (value._ref) (/^(image|file)-/.test(value._ref) ? out.assets : out.refs).add(value._ref);
    if (value._type === "block") out.texts.push((value.children ?? []).map((child) => child.text ?? "").join(""));
    for (const [field, item] of Object.entries(value)) {
      if (field === "_ref" || (value._type === "block" && field === "children")) continue;
      piecesOfDocument(item, out);
    }
  } else if (typeof value === "string" || typeof value === "number") {
    const id = youtubeId(String(value));
    if (id) out.videos.add(id);
    if (/^(https?:|\/|tel:|mailto:|#)/.test(value)) out.links.add(String(value));
    out.texts.push(String(value));
  }
  return out;
}

/** The digits of a phone link, without the country code */
const phoneOf = (href) => (/^tel:/i.test(href) ? href.replace(/\D/g, "").slice(-10) : undefined);

/**
 * What a post has that its document doesn't. `assetId(url)` and `link(href)` are how the migration
 * writes an image and a link; `isReplaced(text)` is true for text that now comes from a document.
 * An email or phone link counts when the document has that email or phone in a field
 */
export function missingFrom(source, documentPieces, { hasImage, link, isReplaced = () => false }) {
  const text = documentPieces.texts.map(squash).join("\u0000");
  const links = new Set([...documentPieces.links].map((href) => href.replace(/\/$/, "") || "/"));
  const unique = (list) => [...new Set(list)];
  return {
    texts: unique(source.texts).filter((value) => !text.includes(squash(value)) && !isReplaced(value)),
    images: unique(source.images).filter((url) => !hasImage(url) && !isReplaced(url)),
    videos: unique(source.videos).filter((url) => youtubeId(url) && !documentPieces.videos.has(youtubeId(url))),
    links: unique(source.links).filter((href) => {
      const target = link(href);
      if (/^mailto:/i.test(href) && text.includes(squash(href.slice(7).split("?")[0]))) return false;
      if (phoneOf(href) && text.includes(phoneOf(href))) return false;
      return target && !links.has(target.replace(/\/$/, "") || "/") && !isReplaced(href);
    }),
  };
}

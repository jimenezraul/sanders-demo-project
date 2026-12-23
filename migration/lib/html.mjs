// Turns WordPress HTML into Portable Text for the Studio's rich text (blockContent):
// paragraphs, headings H1 to H4, quotes, bullet lists, bold, italic, underline, links,
// images (Image widget) and YouTube videos (Video widget).
import { randomUUID } from "node:crypto";
import { htmlToPortableText } from "@portabletext/html";
import { compileSchema, defineSchema } from "@portabletext/schema";
import { JSDOM, VirtualConsole } from "jsdom";

export const key = () => randomUUID().replace(/-/g, "").slice(0, 12);

const schema = compileSchema(
  defineSchema({
    styles: [
      { name: "normal" },
      { name: "h1" },
      { name: "h2" },
      { name: "h3" },
      { name: "h4" },
      { name: "blockquote" },
    ],
    lists: [{ name: "bullet" }, { name: "number" }],
    decorators: [{ name: "strong" }, { name: "em" }, { name: "underline" }],
    annotations: [{ name: "link", fields: [{ name: "href", type: "string" }] }],
    blockObjects: [
      { name: "imageWidget", fields: [{ name: "src", type: "string" }] },
      { name: "videoEmbed", fields: [{ name: "url", type: "string" }] },
    ],
  }),
);

// Without a console, so the inline styles of the old pages don't print "Could not parse CSS stylesheet"
const virtualConsole = new VirtualConsole();
// One window for everything: a window per text stays in memory and runs out of it
const { window } = new JSDOM("", { virtualConsole });
const parser = new window.DOMParser();
const parseHtml = (html) => parser.parseFromString(html, "text/html");

const YOUTUBE = /^https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?[^\s<"]*v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}[^\s<"]*$/i;

const BLOCK_TAGS =
  "table|thead|tfoot|caption|col|colgroup|tbody|tr|td|th|div|dl|dd|dt|ul|ol|li|pre|form|blockquote|address|style|p|h[1-6]|hr|fieldset|legend|section|article|aside|header|footer|nav|figure|figcaption|details|summary|iframe";

/**
 * WordPress saves paragraphs as blank lines and adds the <p> tags when it shows the page
 * (wpautop). This does the same, enough for the export: text between blank lines becomes a
 * paragraph, and single line breaks become <br>
 */
export function wpautop(html) {
  if (!html?.trim()) return "";
  let source = html.replace(/\r\n?/g, "\n");
  source = source.replace(new RegExp(`(<(?:${BLOCK_TAGS})[\\s/>])`, "gi"), "\n\n$1");
  source = source.replace(new RegExp(`(</(?:${BLOCK_TAGS})>)`, "gi"), "$1\n\n");
  const startsWithBlock = new RegExp(`^</?(?:${BLOCK_TAGS})[\\s/>]`, "i");
  return source
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (startsWithBlock.test(part) ? part : `<p>${part.replace(/\n/g, "<br>\n")}</p>`))
    .join("\n");
}

/**
 * Removes what only worked on WordPress: styles, scripts, forms (Gravity Forms), shortcodes like
 * [wpes_search_form], comments and empty paragraphs. YouTube links on their own line, and YouTube
 * players, become a placeholder that turns into a Video widget
 */
export function cleanHtml(html) {
  if (!html) return "";
  let source = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script|noscript|form|svg|button|select|textarea)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\[\/?[a-z_][\w-]*(?:\s[^\]]*)?\]/gi, "");
  // A YouTube link alone on a line is an embed in WordPress
  source = source.replace(/^\s*(https?:\/\/\S+)\s*$/gim, (line, url) =>
    YOUTUBE.test(url) ? `<div data-video="${url}"></div>` : line,
  );
  source = source.replace(/<iframe\b[^>]*\ssrc="([^"]+)"[^>]*>\s*<\/iframe>/gi, (tag, src) => {
    const id = src.match(/(?:youtube(?:-nocookie)?\.com\/embed\/|youtu\.be\/)([\w-]{11})/)?.[1];
    return id ? `<div data-video="https://www.youtube.com/watch?v=${id}"></div>` : "";
  });
  return wpautop(source);
}

/** The text of some HTML, without tags: for plain text fields */
export function htmlToText(html) {
  if (!html) return "";
  const document = parseHtml(`<body>${wpautop(html)}</body>`);
  document.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  document.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, div").forEach((el) => el.append("\n"));
  return (document.body.textContent ?? "")
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The address of every image in some HTML, for uploading them before converting the HTML */
export function imageUrls(html) {
  const document = parseHtml(`<body>${html ?? ""}</body>`);
  return [...document.querySelectorAll("img")].map((img) => img.getAttribute("src")).filter(Boolean);
}

/**
 * Prepares the HTML for the converter: links to the old site become paths (/about), headings past
 * H4 become H4, numbered lists become bullet lists (unless the Studio has numbered ones), and images stand on their own instead of inside
 * a paragraph or link
 */
function prepare(document, { siteUrl, numbered, plainTables }) {
  const site = new URL(siteUrl);
  for (const link of document.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href").trim();
    try {
      const url = new URL(href, siteUrl);
      if (url.hostname.replace(/^www\./, "") === site.hostname.replace(/^www\./, "")) {
        if (url.pathname.startsWith("/wp-content/")) continue;
        const path = url.pathname.replace(/\/+$/, "") || "/";
        link.setAttribute("href", `${path}${url.search}${url.hash}`);
      }
    } catch {
      // Not a URL, like "javascript:"; the converter drops the link
    }
  }
  for (const heading of document.querySelectorAll("h5, h6")) {
    const h4 = document.createElement("h4");
    h4.innerHTML = heading.innerHTML;
    heading.replaceWith(h4);
  }
  for (const list of numbered ? [] : document.querySelectorAll("ol")) {
    const ul = document.createElement("ul");
    ul.innerHTML = list.innerHTML;
    list.replaceWith(ul);
  }
  // A table becomes one line per row, "Cell | Cell", with the links and bold of each cell
  for (const table of plainTables ? [] : document.querySelectorAll("table")) {
    for (const row of table.querySelectorAll("tr")) {
      const cells = [...row.querySelectorAll("th, td")];
      if (!cells.some((cell) => cell.textContent.trim())) continue;
      const line = document.createElement("p");
      const header = cells.every((cell) => cell.tagName === "TH");
      line.innerHTML = cells
        .map((cell) => cell.innerHTML.replace(/<\/(p|li|div|h[1-6])>\s*(?=<)|<br\s*\/?>/gi, " ").replace(/<\/?(p|li|ul|ol|div|h[1-6])\b[^>]*>/gi, "").trim())
        .map((cell) => (header ? `<strong>${cell}</strong>` : cell))
        .join(" | ");
      table.before(line);
    }
    table.remove();
  }
  // Images out of paragraphs and links, so each becomes an Image widget
  for (const img of document.querySelectorAll("img")) {
    let top = img;
    while (top.parentElement && top.parentElement !== document.body && /^(P|A|SPAN|STRONG|EM|B|I|FIGURE|DIV)$/.test(top.parentElement.tagName)) {
      top = top.parentElement;
    }
    if (top !== img) top.before(img);
  }
  // Remove what's left empty, like a paragraph that only had an image
  for (const el of document.querySelectorAll("p, figure, span, div:not([data-video])")) {
    if (!el.textContent.trim() && !el.querySelector("img, [data-video]")) el.remove();
  }
}

/**
 * HTML to Portable Text. `image(src)` gives the Sanity asset ID of an uploaded image, or nothing to
 * leave the image out. `plainTables` drops the links and bold inside tables, as the first version of
 * the migration did: to recognize what it wrote
 */
export function htmlToBlocks(html, { siteUrl, image = () => undefined, numbered = false, plainTables = false } = {}) {
  const cleaned = cleanHtml(html);
  if (!cleaned.trim()) return [];
  const document = parseHtml(`<body>${cleaned}</body>`);
  prepare(document, { siteUrl, numbered, plainTables });

  const blocks = htmlToPortableText(document.body.innerHTML, {
    schema,
    keyGenerator: key,
    whitespaceMode: "normalize",
    parseHtml,
    rules: [
      {
        // YouTube placeholders from cleanHtml
        deserialize(el, next, createBlock) {
          const url = el.getAttribute?.("data-video");
          if (!url) return undefined;
          return createBlock({ _type: "videoEmbed", url });
        },
      },
      {
        // With plainTables: one line per row, with the header row in bold
        deserialize(el) {
          if (el.tagName?.toLowerCase() !== "table") return undefined;
          return [...el.querySelectorAll("tr")].flatMap((row) => {
            const cells = [...row.querySelectorAll("th, td")].map((cell) => cell.textContent.replace(/\s+/g, " ").trim());
            if (!cells.some(Boolean)) return [];
            const header = row.querySelector("th") && !row.querySelector("td");
            return [{
              _type: "block",
              _key: key(),
              style: "normal",
              markDefs: [],
              children: [{ _type: "span", _key: key(), text: cells.join(" | "), marks: header ? ["strong"] : [] }],
            }];
          });
        },
      },
    ],
    types: {
      image: ({ context, value, isInline }) => {
        if (isInline || !value.src) return undefined;
        return { _key: context.keyGenerator(), _type: "imageWidget", src: value.src, alt: value.alt };
      },
    },
  });

  return finish(blocks, image);
}

/** Puts the converted blocks in the shape of the Studio's widgets and drops empty ones */
function finish(blocks, image) {
  const result = [];
  for (const block of blocks) {
    if (block._type === "imageWidget") {
      const assetId = image(block.src);
      if (!assetId) continue;
      result.push({
        _type: "imageWidget",
        _key: block._key,
        image: { _type: "image", asset: { _type: "reference", _ref: assetId } },
        ...(block.alt ? { alt: block.alt } : {}),
      });
      continue;
    }
    if (block._type === "videoEmbed") {
      result.push({ _type: "videoEmbed", _key: block._key, source: "youtube", url: block.url });
      continue;
    }
    if (block._type !== "block") continue;
    const children = (block.children ?? []).filter((child) => child._type === "span");
    const text = children.map((child) => child.text).join("");
    if (!text.trim()) continue;
    result.push({
      ...block,
      style: block.style ?? "normal",
      children: children.map((child) => ({ ...child, marks: child.marks ?? [] })),
      markDefs: (block.markDefs ?? []).map((def) =>
        def._type === "link" ? { _key: def._key, _type: "link", linkType: "url", href: def.href } : def,
      ),
    });
  }
  return result;
}

/**
 * Takes out the lists that follow a label, like "Education" and its <ul>, as on the lawyer pages
 * of the old site. Returns the lists by label and the HTML without them
 */
export function extractLabeledLists(html, labels) {
  const document = parseHtml(`<body>${cleanHtml(html)}</body>`);
  const found = {};
  const normalize = (value) => value.replace(/[:\s]+$/g, "").trim().toLowerCase();
  for (const list of [...document.querySelectorAll("ul")]) {
    let label = list.previousElementSibling;
    // The label can be a paragraph or a heading right before the list
    if (!label || label.textContent.trim().length > 60) continue;
    const field = labels[normalize(label.textContent)];
    if (!field) continue;
    found[field] = [...list.querySelectorAll("li")].map((li) => li.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
    label.remove();
    list.remove();
  }
  return { lists: found, html: document.body.innerHTML };
}

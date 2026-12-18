// Translates the Spanish copies of the pages built in the Studio (the Home Page, the Settings...)
// with the text of the Spanish pages of the old site.
//
// On WordPress each Spanish page was an Elementor page of its own, made from the English one: the
// same widgets, mostly in the same order, with the text translated. Lining up the widgets of the two
// pages gives a dictionary: English text to Spanish text, English paragraph to Spanish paragraph
// (with its links) and English link to Spanish link. The English Studio page, whose text came
// from the English WordPress page, is then translated with it.
import { htmlToBlocks } from "./html.mjs";
import { pathOf } from "./wxr.mjs";

/** The form of a text used to look it up: case, quotes, dashes and spaces don't matter */
export const normalize = (text) =>
  (text ?? "")
    .normalize("NFKC")
    .replace(/[‘’′]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Text for people, not a setting like "uppercase", "flex-start", "h2", a URL or a color */
const isText = (value) =>
  typeof value === "string" &&
  /\p{L}/u.test(value) &&
  !/^[a-z0-9_-]+$/.test(value.trim()) &&
  !/^(https?:|mailto:|tel:|#|\/|rgba?\()/i.test(value.trim());

const hasHtml = (value) => /<[a-z][^>]*>/i.test(value);
// Without a DOM: each one the HTML helpers make stays in memory, too many for the whole site
const stripTags = (html) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const blockText = (block) => (block.children ?? []).map((child) => child.text ?? "").join("");
const textBlocks = (html, siteUrl) => htmlToBlocks(html, { siteUrl }).filter((block) => block._type === "block");

/** The widgets of an Elementor page, in reading order */
function widgetsOf(elements, out = []) {
  for (const element of elements ?? []) {
    if (element.widgetType) out.push(element);
    widgetsOf(element.elements, out);
  }
  return out;
}

/** The settings of a widget as [path, value], "icon_list.0.text": "Free consultation" */
function flatten(value, path = "", out = []) {
  if (Array.isArray(value)) value.forEach((item, index) => flatten(item, `${path}.${index}`, out));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (key.startsWith("_")) continue;
      flatten(item, path ? `${path}.${key}` : key, out);
    }
  } else if (typeof value === "string") out.push([path, value]);
  return out;
}

/**
 * Pairs the widgets of two pages: the best run of widgets of the same type in the same order. A
 * translated widget keeps the style of the English one and a text of about the same length, and
 * sometimes a text that isn't translated (a name, a phone number): pairs like that score higher,
 * so a widget only one page has (a banner) is left out instead of shifting the others
 */
function alignWidgets(english, spanish) {
  const describe = (widget) => {
    const entries = flatten(widget.settings);
    const texts = entries.filter(([, value]) => isText(value)).map(([, value]) => normalize(stripTags(value)));
    const style = new Set(entries.filter(([, value]) => !isText(value)).map(([path, value]) => `${path}=${value}`));
    return { texts: new Set(texts), length: texts.join(" ").length, style };
  };
  const en = english.map(describe);
  const es = spanish.map(describe);
  const score = (i, j) => {
    if (english[i].widgetType !== spanish[j].widgetType) return -1;
    const a = en[i];
    const b = es[j];
    let shared = 0;
    for (const entry of a.style) if (b.style.has(entry)) shared++;
    const union = a.style.size + b.style.size - shared;
    const style = union ? shared / union : 1;
    const length = a.length || b.length ? Math.min(a.length, b.length) / Math.max(a.length, b.length) : 1;
    const sameText = [...a.texts].some((text) => b.texts.has(text)) ? 1 : 0;
    return 1 + 2 * style + length + 2 * sameText;
  };
  const n = english.length;
  const m = spanish.length;
  const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const pair = score(i, j);
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], pair > 0 ? pair + best[i + 1][j + 1] : -Infinity);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const pair = score(i, j);
    if (pair > 0 && best[i][j] === pair + best[i + 1][j + 1]) pairs.push([english[i++], spanish[j++]]);
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

/**
 * A dictionary from pairs of Elementor pages, { english, spanish, texts }: the Elementor data of
 * both and other [English, Spanish] texts, like the SEO title. When pages disagree on a
 * translation, the one most pages use wins, then the one of the first page
 */
export async function createDictionary(pagePairs, { siteUrl }) {
  const entries = { texts: new Map(), blocks: new Map(), paths: new Map() };
  let order = 0;
  const add = (kind, from, to, key = normalize(to)) => {
    if (!from) return;
    const candidates = entries[kind].get(from) ?? new Map();
    const candidate = candidates.get(key) ?? { value: to, count: 0, order: order++ };
    candidate.count++;
    candidates.set(key, candidate);
    entries[kind].set(from, candidates);
  };
  const isInternal = (url) => url.startsWith("/") || url.includes(new URL(siteUrl).hostname);
  const addLink = (from, to) => {
    // "#" is a link not made yet on the Spanish page (it becomes "/#" when converted)
    if (!from || !to || /^\/?#/.test(to.trim()) || !isInternal(from) || !isInternal(to)) return;
    const enPath = pathOf(from);
    const esPath = pathOf(to);
    // A Spanish page doesn't link to the English home page: that was a "#" too, once converted
    if (!enPath || !esPath || enPath === esPath || (esPath === "/" && enPath !== "/")) return;
    add("paths", enPath, esPath, esPath);
  };
  const addText = (from, to) => {
    const key = normalize(from);
    if (key && key !== normalize(to)) add("texts", key, to.trim());
  };

  for (const { english: englishData, spanish: spanishData, texts = [] } of pagePairs) {
    // The HTML converter's memory is only freed between turns of the event loop
    await new Promise((resolve) => setImmediate(resolve));
    for (const [from, to] of texts) if (from && to) addText(from, to);
    for (const [enWidget, esWidget] of alignWidgets(widgetsOf(englishData), widgetsOf(spanishData))) {
      const spanish = new Map(flatten(esWidget.settings));
      for (const [path, enValue] of flatten(enWidget.settings)) {
        const esValue = spanish.get(path);
        if (typeof esValue !== "string") continue;
        if (/(^|\.)url$/.test(path)) {
          addLink(enValue, esValue);
          continue;
        }
        if (!isText(enValue) || !isText(esValue)) continue;
        if (!hasHtml(enValue) && !hasHtml(esValue)) {
          addText(enValue, esValue);
          continue;
        }
        // Rich text: as a whole for plain text fields, and paragraph by paragraph
        const enBlocks = textBlocks(enValue, siteUrl);
        const esBlocks = textBlocks(esValue, siteUrl);
        addText(enBlocks.map(blockText).join("\n\n"), esBlocks.map(blockText).join("\n\n"));
        if (enBlocks.length !== esBlocks.length) continue;
        enBlocks.forEach((enBlock, index) => {
          const esBlock = esBlocks[index];
          const from = normalize(blockText(enBlock));
          if (!from || from === normalize(blockText(esBlock))) return;
          add("blocks", from, esBlock, normalize(blockText(esBlock)));
          addText(blockText(enBlock), blockText(esBlock));
          const enLinks = (enBlock.markDefs ?? []).filter((def) => def._type === "link");
          const esLinks = (esBlock.markDefs ?? []).filter((def) => def._type === "link");
          if (enLinks.length === esLinks.length) enLinks.forEach((def, i) => addLink(def.href, esLinks[i].href));
        });
      }
    }
  }

  const resolve = (candidates) =>
    [...candidates.values()].sort((a, b) => b.count - a.count || a.order - b.order)[0].value;
  const lookup = (kind) => {
    const resolved = new Map([...entries[kind]].map(([from, candidates]) => [from, resolve(candidates)]));
    return (from) => resolved.get(from);
  };
  return { text: lookup("texts"), block: lookup("blocks"), path: lookup("paths"), size: entries.texts.size };
}

/** Looks a text up in the first dictionary that has it */
export function layered(...dictionaries) {
  const first = (kind) => (from) => {
    for (const dictionary of dictionaries) {
      const value = dictionary[kind](from);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  return { text: first("text"), block: first("block"), path: first("path") };
}

// Fields whose value is a link, and fields left as they are
const LINK_FIELDS = new Set(["url", "href"]);
const KEEP_FIELDS = new Set(["_key", "_type", "_weak", "slug", "current", "language", "linkType"]);

/**
 * Translates a document, or part of one. `dictionary` comes from createDictionary or layered,
 * `url(value)` gives the Spanish version of a link (or nothing to keep it) and `ref(id)` the ID
 * of the Spanish version of a document (or nothing to keep it). Returns the translated value and
 * the texts no dictionary had
 */
export function translateDocument(value, { dictionary, url = () => undefined, ref = () => undefined }) {
  const missing = new Set();

  const linkDefs = (enDefs = [], esDefs = []) => {
    const enLinks = enDefs.filter((def) => def._type === "link");
    const esLinks = esDefs.filter((def) => def._type === "link");
    // The links of the Studio, translated, under the keys the Spanish text uses
    if (enLinks.length === esLinks.length) return esLinks.map((def, i) => ({ ...walk(enLinks[i]), _key: def._key }));
    return esLinks.map((def) => (def.href?.startsWith("tel:") ? { ...def, linkType: "phone" } : def));
  };

  const translateBlock = (block) => {
    const full = blockText(block);
    if (!isText(full)) return block;
    const spanish = dictionary.block(normalize(full));
    if (spanish) {
      // Keys made from the English block's, so translating again gives the same document
      const markDefs = linkDefs(block.markDefs, spanish.markDefs);
      const markKeys = new Map(markDefs.map((def, i) => [def._key, `${block._key}-link${i}`]));
      return {
        ...block,
        children: spanish.children.map((child, i) => ({
          ...child,
          _key: `${block._key}-span${i}`,
          marks: (child.marks ?? []).map((mark) => markKeys.get(mark) ?? mark),
        })),
        markDefs: markDefs.map((def) => ({ ...def, _key: markKeys.get(def._key) })),
      };
    }
    const children = block.children ?? [];
    const plain = children.every((child) => !child.marks?.length) && !block.markDefs?.length;
    const text = dictionary.text(normalize(full));
    if (text && plain) return { ...block, children: [{ ...children[0], text }] };
    // Span by span, for a line whose parts were translated one by one
    let complete = true;
    const translated = children.map((child) => {
      if (!isText(child.text)) return child;
      const spanText = dictionary.text(normalize(child.text));
      if (!spanText) complete = false;
      return spanText ? { ...child, text: child.text.replace(child.text.trim(), spanText) } : child;
    });
    if (!complete) missing.add(full.trim());
    return { ...block, children: translated, markDefs: (block.markDefs ?? []).map(walk) };
  };

  function walk(node, field = "") {
    if (Array.isArray(node)) return node.map((item) => walk(item, field));
    if (node && typeof node === "object") {
      if (node._type === "block" && Array.isArray(node.children)) return translateBlock(node);
      const result = {};
      for (const [key, item] of Object.entries(node)) {
        if (key === "_ref") result[key] = ref(item) ?? item;
        else if (KEEP_FIELDS.has(key)) result[key] = item;
        else result[key] = walk(item, key);
      }
      return result;
    }
    if (typeof node !== "string") return node;
    if (LINK_FIELDS.has(field)) return url(node) ?? node;
    if (!isText(node)) return node;
    const text = dictionary.text(normalize(node));
    if (text) return text;
    missing.add(node.trim());
    return node;
  }

  return { value: walk(value), missing: [...missing] };
}

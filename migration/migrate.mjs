// Moves the content of the old WordPress site (thesandersfirm.com) into Sanity.
//
//   npm run migrate --workspace=migration -- --dataset staging --dry-run
//   npm run migrate --workspace=migration -- --dataset staging
//
// See migration/PLAN.md for what moves where, and README.md for the steps.
//
// Safe to run again: documents get fixed IDs (wp-<type>-<wordpress id>) or the ID of the document
// that already has the same URL, images are uploaded once, and only the fields that come from
// WordPress are written. Pages built in the Studio (like the Home Page and About) are left alone.
// Elementor pages become the sections and widgets of the Studio (lib/elementor.mjs). Content an
// earlier run wrote is replaced only while nobody has edited it (--rebuild <url> replaces it anyway).
// At the end every text, image, video and link of the export is looked up in the result
// (lib/audit.mjs): output/MISSING.md lists what isn't there.
// Their Spanish copies are translated with the Spanish pages of the old site, as long as nobody
// has edited them in the Studio (--retranslate replaces them anyway).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createClient } from "@sanity/client";
import { createImageStore } from "./lib/assets.mjs";
import { missingFrom, piecesOfDocument, piecesOfElementor, piecesOfHtml, squash } from "./lib/audit.mjs";
import { createConverter, createReport, widgetsIn } from "./lib/elementor.mjs";
import { extractLabeledLists, htmlToBlocks, htmlToText, imageUrls, key } from "./lib/html.mjs";
import { flatten, mergeMenu } from "./lib/menus.mjs";
import { PHONE, phonesToSettings } from "./lib/phones.mjs";
import { writeMissing } from "./lib/report.mjs";
import { readStudioSchema } from "./lib/schema.mjs";
import { createDictionary, layered, translateDocument } from "./lib/translate.mjs";
import { pathOf, readExport, unserializeList } from "./lib/wxr.mjs";

const here = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------------------------
// Settings

const { values: args } = parseArgs({
  options: {
    dataset: { type: "string" },
    file: { type: "string", default: join(here, "thesanderslawfirm.WordPress.2026-12-18.xml") },
    "dry-run": { type: "boolean", default: false },
    "skip-images": { type: "boolean", default: false },
    retranslate: { type: "boolean", default: false },
    // Pages to convert again even when they were edited in the Studio: --rebuild /faq --rebuild /es/ubicaciones
    rebuild: { type: "string", multiple: true, default: [] },
    // Upload the whole WordPress media library, not only the images in use
    "all-media": { type: "boolean", default: false },
    "project-id": { type: "string" },
  },
});

const projectId = args["project-id"] ?? process.env.SANITY_STUDIO_PROJECT_ID;
const dataset = args.dataset;
const dryRun = args["dry-run"];
// A dry run only reads, so the read token of the frontend is enough
const token = process.env.SANITY_WRITE_TOKEN ?? (dryRun ? process.env.SANITY_API_READ_TOKEN : undefined);

const log = {
  info: (message) => console.log(message),
  warnings: [],
  warn(message) {
    this.warnings.push(message);
    console.warn(`  ! ${message}`);
  },
};

if (!projectId || !dataset) {
  console.error("Usage: npm run migrate --workspace=migration -- --dataset <dataset> [--dry-run] [--skip-images]");
  console.error("The project ID comes from studio/.env (SANITY_STUDIO_PROJECT_ID) or --project-id.");
  process.exit(1);
}
if (!dryRun && !token) {
  console.error("Set SANITY_WRITE_TOKEN to a token with Editor rights. See README.md, Migrating from WordPress.");
  process.exit(1);
}
if (!existsSync(args.file)) {
  console.error(`WordPress export not found: ${args.file}`);
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  apiVersion: "2025-02-19",
  token,
  useCdn: false,
  perspective: "raw",
});

const SITE_NAME = "The Sanders Law Firm";
const LANGUAGES = ["en", "es"];
// The same as studio/src/i18n.ts and frontend/src/utils/i18n.ts
const SEGMENTS = { lawyer: { en: "attorneys", es: "abogados" }, news: { en: "news", es: "news" } };
// The location tags of practice areas, and the Office documents they mean
const OFFICE_BY_LOCATION = {
  brooklyn: "office-brooklyn",
  "long-island": "office-long-island",
  manhattan: "office-manhattan",
  queens: "office-queens",
};
// Where case results and testimonials go, since they have no page of their own anymore
const RESULTS_PATH = { en: "/results", es: "/es/veredictos" };
const TESTIMONIALS_PATH = { en: "/testimonials", es: "/es" };
// The labels of the lists on the lawyer pages, and the Lawyer fields they fill
const CREDENTIAL_LABELS = {
  education: "education",
  "educación": "education",
  "formación académica": "education",
  "bar admission": "barAdmissions",
  "bar admissions": "barAdmissions",
  "admisión al colegio de abogados": "barAdmissions",
  "admisión al ejercicio profesional": "barAdmissions",
  "licencias para ejercer la abogacía": "barAdmissions",
  languages: "languages",
  idiomas: "languages",
  "speaking/events": "speakingEvents",
  "conferencias y eventos": "speakingEvents",
  "conferencias y participación en eventos": "speakingEvents",
  publications: "publications",
  publicaciones: "publications",
};
const CLIENT_HEADING = /^(hear from our clients|lo que dicen nuestros clientes|escuche a nuestros clientes|testimonios( de nuestros clientes)?)$/i;
/** A line of a lawyer page that only labels something not migrated into the bio */
const isLabelLine = (text) => {
  const value = text.replace(/[:\s]+$/g, "").trim();
  return CLIENT_HEADING.test(value) || Boolean(CREDENTIAL_LABELS[value.toLowerCase()]);
};

// ---------------------------------------------------------------------------------------------
// Helpers

const prefix = (lang) => (lang === "en" ? "" : `/${lang}`);
const ref = (id) => (id ? { _type: "reference", _ref: id } : undefined);
const refItem = (id) => ({ _type: "reference", _ref: id, _key: key() });
const shortHash = (value) => createHash("sha1").update(value).digest("hex").slice(0, 12);
const compact = (object) =>
  Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && !value.length)),
  );
const digits = (value) => (value ?? "").replace(/\D/g, "");

/** The URL of a document on the new site */
function urlOf(type, slug, lang = "en") {
  if (type === "homePage") return prefix(lang) || "/";
  if (type === "video") return `/videos/${slug}`;
  // Case results and testimonials have no page of their own
  if (type === "caseResult" || type === "testimonial") return undefined;
  if (SEGMENTS[type]) return `${prefix(lang)}/${SEGMENTS[type][lang]}/${slug}`;
  return `${prefix(lang)}/${slug}`;
}

/** Yoast titles like "%%title%% %%sep%% %%sitename%%" */
function yoastTitle(template, title) {
  if (!template) return undefined;
  const value = template
    .replace(/%%title%%/g, title)
    .replace(/%%sep%%/g, "|")
    .replace(/%%sitename%%/g, SITE_NAME)
    .replace(/%%[a-z_]+%%/g, "")
    .replace(/\s+\|\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return value && value !== title ? value : undefined;
}

function seoOf(post) {
  return compact({
    metaTitle: yoastTitle(post.meta._yoast_wpseo_title, post.title),
    metaDescription: htmlToText(post.meta._yoast_wpseo_metadesc) || undefined,
    noIndex: post.meta["_yoast_wpseo_meta-robots-noindex"] === "1" ? true : undefined,
  });
}

/** "$2.25M" is 2250000, "185K" is 185000, "1,100,000" is 1100000 */
function parseAmount(value) {
  const match = (value ?? "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([kmb])?/i);
  if (!match) return undefined;
  const scale = { k: 1e3, m: 1e6, b: 1e9 }[match[2]?.toLowerCase()] ?? 1;
  return Math.round(Number(match[1]) * scale);
}

function resultType(text) {
  if (/verdict|veredicto/i.test(text)) return "verdict";
  if (/award|arbitra|laudo|premio/i.test(text)) return "award";
  return "settlement";
}

// ---------------------------------------------------------------------------------------------
// Read the export and the dataset

log.info(`Reading ${args.file}`);
const wp = readExport(args.file);
const published = wp.posts.filter((post) => post.status === "publish");
const postById = new Map(wp.posts.map((post) => [post.id, post]));
const attachmentUrl = (id) => postById.get(id)?.attachmentUrl || undefined;
const featuredImageUrl = (post) => attachmentUrl(post.meta._thumbnail_id);

log.info("Reading the Studio's schema");
const outputDir = join(here, "output");
const schema = readStudioSchema({ studioDir: resolve(here, "../studio"), outputFile: join(outputDir, "schema.json") });

log.info(`Reading the "${dataset}" dataset of project ${projectId}`);
const existing = await client.fetch(
  `*[_type in ["homePage", "page", "practiceArea", "lawyer", "news", "caseResult", "testimonial", "video",
    "caseCategory", "newsCategory", "videoCategory", "clientExperience", "office", "settings", "redirect", "translation.metadata"]]{
    _id, _type, "slug": slug.current, name, title, language, street, "refs": translations[].value._ref
  }`,
);
/** The documents whose content the migration writes, in full, to see what an editor changed */
const fullById = new Map(
  (await client.fetch(`*[_type in ["page", "practiceArea", "lawyer", "news", "video", "caseResult", "testimonial", "office"]]`)).map((doc) => [doc._id, doc]),
);
const isDraft = (id) => id.startsWith("drafts.") || id.startsWith("versions.");
const publishedIds = new Set(existing.filter((doc) => !isDraft(doc._id)).map((doc) => doc._id));
const draftIds = new Set(existing.filter((doc) => doc._id.startsWith("drafts.")).map((doc) => doc._id));
const existingDocs = existing.filter((doc) => !isDraft(doc._id));
const lower = (value) => (value ?? "").trim().toLowerCase();
const existingKey = (doc) => {
  const lang = doc.language ?? "en";
  if (["testimonial"].includes(doc._type)) return `${doc._type}|${lang}|${lower(doc.name)}`;
  if (["caseResult"].includes(doc._type)) return `${doc._type}|${lang}|${lower(doc.title)}`;
  if (["caseCategory", "newsCategory", "videoCategory", "clientExperience"].includes(doc._type)) return `${doc._type}|${doc.slug}`;
  return `${doc._type}|${lang}|${doc.slug}`;
};
const existingByKey = new Map(existingDocs.map((doc) => [existingKey(doc), doc]));
// Documents already linked to a translation by an editor. Ours start with "wp-"
const alreadyTranslated = new Set(
  existingDocs
    .filter((doc) => doc._type === "translation.metadata" && !doc._id.startsWith("wp-"))
    .flatMap((doc) => doc.refs ?? []),
);
const englishHome = existingDocs.find((doc) => doc._id === "homePage");
const spanishHome = existingDocs.find((doc) => doc._type === "homePage" && doc.language === "es");

// ---------------------------------------------------------------------------------------------
// Decide the Sanity document of every WordPress post

const TYPES = { attorneys: "lawyer", news: "news", "case-result": "caseResult", testimonials: "testimonial", videos: "video" };
const isPracticeArea = (post) => post.terms("page-type").some((term) => term.slug === "practice-area");

/** wordpress post ID to { id, type, lang, slug, url, existing, post } */
const docs = new Map();
/** new-site path (/about, /es/abogados/jane) to doc, for links in menus and custom fields */
const docByPath = new Map();

for (const post of published) {
  const lang = post.type === "videos" ? undefined : LANGUAGES.includes(post.language) ? post.language : "en";
  let type = TYPES[post.type];
  let slug = post.slug;
  if (post.type === "page") {
    const path = post.path.replace(/^\/es(?=\/|$)/, "");
    slug = path.replace(/^\//, "");
    type = !slug ? "homePage" : isPracticeArea(post) ? "practiceArea" : "page";
  }
  if (!type) continue;

  let match;
  if (type === "homePage") match = lang === "en" ? englishHome : spanishHome;
  else if (type === "testimonial") match = existingByKey.get(`testimonial|${lang}|${lower(post.title)}`);
  else if (type === "caseResult") match = existingByKey.get(`caseResult|${lang}|${lower(post.title)}`);
  else match = existingByKey.get(`${type}|${lang ?? "en"}|${slug}`);
  // A practice area on WordPress can already be a page in the Studio, or the other way around
  if (!match && (type === "page" || type === "practiceArea")) {
    const other = existingByKey.get(`${type === "page" ? "practiceArea" : "page"}|${lang}|${slug}`);
    if (other) {
      match = other;
      type = other._type;
    }
  }

  const doc = {
    id: match?._id ?? (type === "homePage" ? `wp-homePage-${lang}` : `wp-${type}-${post.id}`),
    type,
    lang,
    slug,
    url: urlOf(type, slug, lang),
    existing: Boolean(match),
    post,
  };
  docs.set(post.id, doc);
  if (doc.url) docByPath.set(doc.url, doc);
}

const docOfPost = (id) => docs.get(String(id));
/** A link on the old site to the document it opens now */
const docOfLink = (href) => {
  const path = pathOf(href);
  return path ? docByPath.get(path) : undefined;
};
const isOldSite = (url) => url.hostname.replace(/^www\./, "") === new URL(wp.siteUrl).hostname.replace(/^www\./, "");
/** A link to a file in the old site's uploads, like a PDF */
const isUpload = (href) => {
  try {
    const url = new URL(href, wp.siteUrl);
    return isOldSite(url) && url.pathname.startsWith("/wp-content/");
  } catch {
    return false;
  }
};
const linksIn = (html) => [...(html ?? "").matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

// ---------------------------------------------------------------------------------------------
// Categories: case, news and video categories and the testimonials' Client Experience, one
// document per WordPress category

const CATEGORY_TYPES = {
  "case-category": "caseCategory",
  "news-category": "newsCategory",
  "video-category": "videoCategory",
  "client-experience": "clientExperience",
};
const categoryDocs = new Map();
const categoryById = new Map();
for (const term of wp.terms) {
  const type = CATEGORY_TYPES[term.taxonomy];
  if (!type) continue;
  const sameSlug = categoryDocs.get(`${type}|${term.slug}`);
  if (sameSlug) {
    categoryById.set(`${term.taxonomy}|${term.slug}`, sameSlug.id);
    continue;
  }
  const match = existingByKey.get(`${type}|${term.slug}`);
  const doc = { id: match?._id ?? `wp-${type}-${term.id}`, type, title: term.name, slug: term.slug, description: term.description };
  categoryDocs.set(`${type}|${term.slug}`, doc);
  categoryById.set(`${term.taxonomy}|${term.slug}`, doc.id);
}
const categoryOf = (post, taxonomy) => {
  const term = post.terms(taxonomy)[0];
  return term ? categoryById.get(`${taxonomy}|${term.slug}`) : undefined;
};
// Every category of a post in a taxonomy, for posts that can have more than one
const categoriesOf = (post, taxonomy) => [
  ...new Set(post.terms(taxonomy).map((term) => categoryById.get(`${taxonomy}|${term.slug}`)).filter(Boolean)),
];

/** The Elementor page of a post, when it was built with Elementor */
const elementorData = (post) => {
  try {
    const data = post?.meta._elementor_data ? JSON.parse(post.meta._elementor_data) : undefined;
    return Array.isArray(data) && data.length ? data : undefined;
  } catch {
    return undefined;
  }
};

// ---------------------------------------------------------------------------------------------
// Images

const images = createImageStore({
  client,
  dryRun,
  attachmentUrls: wp.posts.filter((post) => post.type === "attachment").map((post) => post.attachmentUrl),
  log,
});
if (args["skip-images"]) log.info("Images: skipped (--skip-images)");
{
  const urls = [];
  for (const doc of docs.values()) {
    urls.push(featuredImageUrl(doc.post));
    urls.push(...imageUrls(doc.post.content));
    const elementor = elementorData(doc.post);
    if (elementor) urls.push(...piecesOfElementor(elementor).images);
  }
  if (args["all-media"]) urls.push(...wp.posts.filter((post) => post.type === "attachment" && !/\.woff2?$/.test(post.attachmentUrl)).map((post) => post.attachmentUrl));
  // Files the content links to, like a PDF
  for (const doc of docs.values()) {
    for (const href of [...linksIn(doc.post.content), ...piecesOfElementor(elementorData(doc.post) ?? []).links]) if (isUpload(href)) urls.push(new URL(href, wp.siteUrl).href);
  }
  // With --skip-images, only the images uploaded by an earlier run are used
  await images.uploadAll(args["skip-images"] ? [] : urls);
}
/** The rich text of an earlier run: everything in the WordPress HTML, without the widgets */
const flatBlocks = (html) => htmlToBlocks(html, { siteUrl: wp.siteUrl, image: images.assetId, plainTables: true });
/** The same, with the links to uploaded files */
const blocks = (html) =>
  htmlToBlocks(html, { siteUrl: wp.siteUrl, image: images.assetId, numbered: schema.blockOptions("blockContent", "listItem").has("number") }).map(trimmed).map((block) =>
    block.markDefs?.some((def) => isUpload(def.href))
      ? { ...block, markDefs: block.markDefs.map((def) => (isUpload(def.href) ? { ...def, href: siteLink(def.href) } : def)) }
      : block,
  );

/** Without the line break WordPress leaves at the start of a paragraph after a list */
const trimmed = (block) =>
  block._type === "block" && /^\s/.test(block.children[0]?.text ?? "")
    ? { ...block, children: block.children.map((child, index) => (index ? child : { ...child, text: child.text.trimStart() })) }
    : block;

/** A link of the old site on the new one: "/about", a full URL to another site, tel: or mailto: */
function siteLink(href) {
  const value = (href ?? "").trim();
  if (!value || value === "#") return undefined;
  if (/^(tel:|mailto:|#)/i.test(value)) return value;
  try {
    const url = new URL(value, wp.siteUrl);
    if (!/^https?:$/.test(url.protocol)) return undefined;
    if (!isOldSite(url)) return value;
    if (url.pathname.startsWith("/wp-content/")) return images.fileUrl(url.href) ?? url.href;
    return `${url.pathname.replace(/\/+$/, "") || "/"}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------------------------
// Build the documents. Each is { id, type, set: fields from WordPress, ifMissing: fields an editor
// may have changed since, kept when they have a value }

/** The label of the phone in Settings, by language, for the phone numbers in the content */
const phoneLabels = Object.fromEntries(
  (await client.fetch(`*[_type == "settings" && !(_id in path("drafts.**"))]{ "lang": coalesce(language, "en"), "label": coalesce(phoneLabel, phone) }`)).map(({ lang, label }) => [lang, label]),
);
const officeZips = [...fullById.values()].filter((doc) => doc._type === "office" && doc.zip).map((doc) => doc.zip);
const phoneLabel = (lang) => phoneLabels[lang] ?? phoneLabels.en ?? "(833) SANDERS";
const linkPhones = (value, lang) => phonesToSettings(value, { label: phoneLabel(lang), zips: officeZips });

const writes = [];
const counts = {};
const count = (label, times = 1) => (counts[label] = (counts[label] ?? 0) + times);

/**
 * `guarded` are the fields an editor may have changed: { body: what an earlier run wrote }. They are
 * replaced only while they still are that, or the same as now
 */
function write(doc, set, ifMissing = {}, guarded = {}) {
  // The featured image is the image for sharing, unless an editor picked another
  const ogImage = set.seo ? images.image(featuredImageUrl(doc.post)) : undefined;
  if (ogImage) ifMissing = { ...ifMissing, "seo.ogImage": ogImage };
  const customSchema = schema.hasField("seo", "customSchema") ? structuredDataOf(doc.post) : undefined;
  if (customSchema) ifMissing = { ...ifMissing, "seo._type": "seo", "seo.customSchema": customSchema };
  writes.push({ id: doc.id, type: doc.type, set: linkPhones(compact(set), doc.lang), ifMissing: compact(ifMissing), guarded, doc });
  count(`${doc.type} ${doc.existing ? "updated" : "created"}`);
}

/** The JSON-LD of a post (Schema Pro), as the Custom schema of its SEO tab */
const schemaProblems = [];
function structuredDataOf(post) {
  const found = [];
  for (const [name, value] of Object.entries(post.meta)) {
    if (!/^custom-markup-\d+-custom-markup$/.test(name) || !value.trim()) continue;
    const scripts = [...value.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
    for (const script of scripts.length ? scripts : [value]) {
      try {
        const data = JSON.parse(script);
        const url = typeof data.url === "string" ? pathOf(data.url) : undefined;
        if (url && isOldSite(new URL(data.url, wp.siteUrl)) && url !== "/" && url !== post.path) {
          schemaProblems.push({ page: post.path, detail: `its "url" is another page: ${url}` });
        }
        found.push(data);
      } catch {
        schemaProblems.push({ page: post.path, detail: "not valid JSON on WordPress, so it was left out" });
      }
    }
  }
  if (!found.length) return undefined;
  return JSON.stringify(found.length === 1 ? found[0] : found, null, 2);
}


// Practice areas get their short title from the menu: "Car Accidents"
const menuTitles = new Map();
for (const item of published.filter((post) => post.type === "nav_menu_item")) {
  if (item.meta._menu_item_type === "post_type" && item.title) menuTitles.set(item.meta._menu_item_object_id, item.title);
}

// Lawyers and case results without an order of their own keep the order of the old site
const lawyerOrder = new Map(
  [...docs.values()]
    .filter((doc) => doc.type === "lawyer")
    .sort((a, b) => a.post.menuOrder - b.post.menuOrder || a.post.date.localeCompare(b.post.date))
    .map((doc, index) => [doc.id, index + 1]),
);
const resultOrder = new Map(
  [...docs.values()]
    .filter((doc) => doc.type === "caseResult")
    .sort((a, b) => (parseAmount(b.post.meta.case_result_amount) ?? 0) - (parseAmount(a.post.meta.case_result_amount) ?? 0))
    .map((doc, index) => [doc.id, index + 1]),
);

const offices = existingDocs.filter((doc) => doc._type === "office");
/** Changes to documents the migration doesn't write, like an office without a phone: { id, set } */
const additions = [];
const plain = (value) => lower(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** The office at an address: the same street number and a word of the street, in any order */
function officeOfAddress(address) {
  const words = new Set(plain(htmlToText(address)).split(/[^a-z0-9-]+/));
  return offices.find((office) => {
    const [number, ...rest] = plain(office.street).split(/[^a-z0-9-]+/);
    return number && words.has(number) && rest.some((word) => word.length > 3 && words.has(word));
  })?._id;
}

// Offices without a phone get the one next to their address on the old Locations page
{
  const locations = published.find((post) => post.type === "page" && post.path === "/locations");
  const phones = new Map();
  /** The phones in an element. The smallest one with a single address and a single phone is an office */
  const visit = (element) => {
    if ((element.elements ?? []).map(visit).some(Boolean)) return true;
    const { texts, links } = piecesOfElementor([element]);
    const ids = new Set(texts.map(officeOfAddress).filter(Boolean));
    const tels = new Set(links.filter((href) => /^tel:/i.test(href)).map((href) => digits(href).slice(-10)));
    if (ids.size !== 1 || tels.size !== 1) return false;
    phones.set([...ids][0], [...tels][0]);
    return true;
  };
  (locations ? (elementorData(locations) ?? []) : []).forEach(visit);
  for (const [officeId, phone] of phones) {
    for (const id of [officeId, `drafts.${officeId}`]) {
      const office = fullById.get(id);
      if (!office || office.phone) continue;
      office.phone = phone;
      additions.push({ id, set: { phone } });
      count("offices given their phone");
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The Elementor converter, and what it needs to know about the rest of the site

const words = (text) => new Set(plain(htmlToText(text)).split(/[^a-z0-9]+/).filter((word) => word.length > 3));
/** How much two texts have in common, 0 to 1 */
const likeness = (a, b) => {
  const [first, second] = [words(a), words(b)];
  if (!first.size || !second.size) return 0;
  return [...first].filter((word) => second.has(word)).length / Math.min(first.size, second.size);
};
/** The version of a document in a language: its translation, or itself when it has none */
const groupsOfPosts = new Map();
for (const doc of docs.values()) {
  if (doc.post.translationGroup) groupsOfPosts.set(doc.post.translationGroup, [...(groupsOfPosts.get(doc.post.translationGroup) ?? []), doc]);
}
const inLanguage = (doc, lang) =>
  doc && (!doc.lang || doc.lang === lang ? doc : (groupsOfPosts.get(doc.post.translationGroup)?.find((other) => other.lang === lang) ?? doc));
/** The case result with an amount. When several have it, the one with the most similar text */
function caseResultOf({ amount, text, lang }) {
  const value = parseAmount(amount);
  const candidates = [...docs.values()]
    .filter((doc) => doc.type === "caseResult" && doc.lang === lang && value && parseAmount(doc.post.meta.case_result_amount) === value)
    .map((doc) => ({ doc, score: likeness(text, `${doc.post.title} ${doc.post.meta.case_result_description}`) }))
    .sort((a, b) => b.score - a.score);
  return candidates[0]?.score >= 0.3 ? candidates[0].doc : undefined;
}
const altByUrl = new Map(
  wp.posts.filter((post) => post.type === "attachment").map((post) => [images.original(post.attachmentUrl), post.meta._wp_attachment_image_alt?.trim()]),
);
const conversion = createReport();
const converter = createConverter({
  schema,
  report: conversion,
  site: {
    html: blocks,
    image: images.image,
    altOf: (url) => altByUrl.get(images.original(url)) || undefined,
    link: siteLink,
    template(id) {
      const post = postById.get(String(id));
      return post && { title: post.title, elements: elementorData(post) ?? [] };
    },
    reference: (id, lang) => inLanguage(docOfPost(id), lang),
    practiceArea(href) {
      const doc = docOfLink(href);
      return doc?.type === "practiceArea" ? doc : undefined;
    },
    office(text) {
      const id = officeOfAddress(text);
      return id && { id, type: "office" };
    },
    caseResult: caseResultOf,
    /** The results a list leaves out: the ones hidden by hand, and the ones made in the Studio that repeat a WordPress one ("$2.10M") */
    hiddenResults(ids) {
      const byHand = ids.map((id) => inLanguage(docOfPost(id), "en")).filter((doc) => doc?.type === "caseResult");
      const migrated = new Set([...docs.values()].map((doc) => doc.id));
      const repeated = existingDocs.filter((doc) => doc._type === "caseResult" && !migrated.has(doc._id) && /^\$[\d.,]+[KM]?$/.test(doc.title ?? ""));
      return [...byHand, ...repeated.map((doc) => ({ id: doc._id, type: "caseResult" }))];
    },
  },
});
/** Texts that now come from a document or a setting, by post, for the check at the end */
const replacedTexts = new Map();
/** The body of a post: its Elementor widgets, or its HTML when it wasn't built with Elementor */
function bodyOf(post) {
  const elementor = elementorData(post);
  if (!elementor) return blocks(post.content);
  const page = converter.convertPost(post, elementor);
  replacedTexts.set(post.id, page.replaced);
  return page.body();
}

/** The lists, testimonials and bio of a lawyer page made with Elementor */
function lawyerPage(post, lang) {
  const elementor = elementorData(post);
  if (!elementor) return undefined;
  const page = converter.convertPost(post, elementor);
  replacedTexts.set(post.id, page.replaced);
  const lists = {};
  const testimonials = [];
  const text = (widget) => htmlToText(widget?.settings?.title ?? widget?.settings?.editor ?? "");
  // Everything that isn't a list or a testimonial is the bio
  const prune = (elements) =>
    elements.flatMap((element) => {
      if (/^loop-/.test(element.widgetType ?? "")) {
        testimonials.push(...[element.settings.post_query_posts_ids ?? []].flat().map((id) => inLanguage(docOfPost(id), lang)));
        conversion.used(`${element.widgetType} (testimonials)`, "Lawyer: Testimonials", post);
        return [];
      }
      if (element.widgetType === "nested-carousel") {
        for (const slide of element.elements) {
          const review = widgetsIn([slide]).find((widget) => widget.widgetType === "text-editor");
          const [best] = [...docs.values()]
            .filter((doc) => doc.type === "testimonial" && doc.lang === lang)
            .map((doc) => ({ doc, score: likeness(text(review), doc.post.meta.testimonial_text) }))
            .sort((a, b) => b.score - a.score);
          if (best?.score > 0.7) {
            testimonials.push(best.doc);
            page.replaces(slide);
          } else conversion.partial("Testimonial written on the page", `not in Testimonials: ${text(review).slice(0, 90)}…`, post);
        }
        conversion.used("nested-carousel (testimonials)", "Lawyer: Testimonials", post);
        return [];
      }
      if (element.widgetType) return element.widgetType === "heading" && isLabelLine(text(element)) ? [] : [element];
      const widgets = element.elements.filter((child) => child.widgetType);
      const field = widgets[0]?.widgetType === "heading" ? CREDENTIAL_LABELS[text(widgets[0]).replace(/[:\s]+$/g, "").toLowerCase()] : undefined;
      const values = widgets.filter((widget) => widget.widgetType === "text-editor");
      if (field && values.length) {
        lists[field] = [...(lists[field] ?? []), ...values.flatMap((widget) => text(widget).split("\n")).map((line) => line.trim()).filter(Boolean)];
        conversion.used("group: labeled list", `Lawyer: ${field}`, post);
        return [];
      }
      return [{ ...element, elements: prune(element.elements) }];
    });
  const bio = page.part(prune(elementor));
  return { lists, bio, testimonials: [...new Map(testimonials.filter((doc) => doc?.type === "testimonial").map((doc) => [doc.id, doc])).values()] };
}

for (const doc of docs.values()) {
  const { post, lang } = doc;
  const base = { language: lang };

  switch (doc.type) {
    case "practiceArea": {
      const parent = docOfPost(post.parent);
      const related = unserializeList(post.meta.acf_related_pages)
        .map(docOfPost)
        .filter((other) => other?.type === "practiceArea" && other.id !== doc.id);
      const office = post.terms("location").map((term) => OFFICE_BY_LOCATION[term.slug]).find((id) => publishedIds.has(id));
      const intro = blocks(post.meta.intro_text).filter((block) => block._type === "block").map((block) => ({
          ...block,
          style: "normal",
          listItem: undefined,
          level: undefined,
          children: block.children.map((child) => ({ ...child, marks: (child.marks ?? []).filter((mark) => mark !== "underline") })),
        }));
      write(
        doc,
        {
          ...base,
          title: post.title,
          slug: { _type: "slug", current: doc.slug },
          intro,
          body: bodyOf(post),
          parent: parent?.type === "practiceArea" ? ref(parent.id) : undefined,
          relatedPracticeAreas: [...new Set(related.map((other) => other.id))].map(refItem),
          office: ref(office),
          seo: seoOf(post),
        },
        { shortTitle: menuTitles.get(post.id), cardImage: images.image(featuredImageUrl(post)) },
        { body: flatBlocks(post.content) },
      );
      break;
    }

    case "page": {
      const elementor = elementorData(post);
      const column = (content, name) => ({ _type: "oneColumn", _key: key(), width: "box", variant: "standard", align: "left", ...(name ? { name } : {}), content });
      // What an earlier run wrote: the whole page in one column of text
      const flat = [column(flatBlocks(post.content))];
      if (/^(results|veredictos)$/.test(doc.slug)) flat[0].content.push({ _type: "caseResultsCarousel", _key: key(), variant: "standard" });

      let sections;
      if (elementor) {
        const page = converter.convertPost(post, elementor);
        sections = page.sections();
        replacedTexts.set(post.id, page.replaced);
      } else {
        const content = blocks(post.content);
        sections = content.length ? [column(content, post.title)] : [];
      }
      if (doc.existing) {
        // The title, slug and SEO of a page in the Studio stay
        write(doc, { sections }, {}, { sections: flat });
      } else {
        write(doc, { ...base, title: post.title, slug: { _type: "slug", current: doc.slug }, sections, seo: seoOf(post) });
      }
      break;
    }

    case "homePage":
      // The English home page is built in the Studio. The Spanish one is made below, from it
      break;

    case "lawyer": {
      const { lists: flatLists, html } = extractLabeledLists(post.content, CREDENTIAL_LABELS);
      const flatBio = flatBlocks(html).filter(
        (block) => block._type !== "imageWidget" && !(block._type === "block" && isLabelLine(block.children.map((child) => child.text).join(""))),
      );
      const page = lawyerPage(post, lang);
      const bio = page?.bio ?? flatBio;
      const lists = { ...flatLists, ...page?.lists };
      const phoneHtml = post.meta.phone_number ?? "";
      const extension = htmlToText(phoneHtml).match(/(?:ext\.?|extension|x)\s*(\d+)/i)?.[1];
      const practiceAreas = linksIn(post.meta.practice_areas)
        .map(docOfLink)
        .filter((other) => other?.type === "practiceArea");
      const email = (post.meta.email ?? "").match(/mailto:([^"?]+)/)?.[1] ?? htmlToText(post.meta.email);
      write(
        doc,
        {
          ...base,
          name: post.title,
          role: htmlToText(post.meta.position),
          slug: { _type: "slug", current: doc.slug },
          bio,
          ...lists,
          practiceAreas: [...new Set(practiceAreas.map((other) => other.id))].map(refItem),
          office: ref(officeOfAddress(post.meta.primary_office)),
          phone: (phoneHtml.match(/tel:([^"]+)/)?.[1] ?? digits(htmlToText(phoneHtml).replace(/(?:ext\.?|extension|x)\s*\d+/i, ""))).replace(/\D/g, "") || undefined,
          phoneExtension: extension,
          fax: digits(htmlToText(post.meta.fax)) || undefined,
          email: email?.trim() || undefined,
          seo: seoOf(post),
        },
        {
          photo: images.image(featuredImageUrl(post)),
          order: lawyerOrder.get(doc.id),
          testimonials: page?.testimonials.map((testimonial) => refItem(testimonial.id)),
        },
        { bio: flatBio },
      );
      break;
    }

    case "news": {
      const result = post.meta.amount ? caseResultOf({ amount: post.meta.amount, text: `${post.title} ${post.meta.description}`, lang }) : undefined;
      write(
        doc,
        {
          ...base,
          title: post.title,
          slug: { _type: "slug", current: doc.slug },
          publishedAt: post.date ? new Date(`${post.date.replace(" ", "T")}Z`).toISOString() : undefined,
          category: ref(categoryOf(post, "news-category")),
          body: bodyOf(post),
          seo: seoOf(post),
        },
        {
          mainImage: images.image(featuredImageUrl(post)),
          relatedCaseResult: ref(result?.id),
          resultAmount: post.meta.amount?.trim() || undefined,
          caseType: post.meta.amount ? htmlToText(post.meta.category).trim() || undefined : undefined,
          shortDescription: post.meta.amount ? htmlToText(post.meta.description).trim() || undefined : undefined,
        },
        { body: flatBlocks(post.content) },
      );
      break;
    }

    case "caseResult": {
      const description = htmlToText(post.meta.case_result_description);
      write(
        doc,
        {
          ...base,
          title: post.title,
          amount: parseAmount(post.meta.case_result_amount),
          resultType: resultType(`${post.title} ${description}`),
          description,
          caseCategory: ref(categoryOf(post, "case-category")),
        },
        { order: resultOrder.get(doc.id) },
      );
      break;
    }

    case "testimonial":
      write(doc, {
        ...base,
        name: post.title,
        title: htmlToText(post.meta.testimonial_title),
        reviewText: htmlToText(post.meta.testimonial_text),
        clientExperiences: categoriesOf(post, "client-experience").map(refItem),
      });
      break;

    case "video": {
      const related = linksIn(post.meta.related_links)
        .map(docOfLink)
        .filter((other) => other?.type === "video" && other.id !== doc.id);
      write(
        doc,
        {
          title: post.title,
          slug: { _type: "slug", current: doc.slug },
          source: "youtube",
          youtubeUrl: post.meta.video_url?.trim(),
          category: ref(categoryOf(post, "video-category")),
          publishedAt: post.date ? new Date(`${post.date.replace(" ", "T")}Z`).toISOString() : undefined,
          body: bodyOf(post),
          relatedVideos: [...new Set(related.map((other) => other.id))].map(refItem),
          seo: seoOf(post),
        },
        { order: 0 },
        { body: flatBlocks(post.content) },
      );
      break;
    }
  }
}

for (const category of categoryDocs.values()) {
  writes.push({
    id: category.id,
    type: category.type,
    set: compact({
      title: htmlToText(category.title),
      slug: { _type: "slug", current: category.slug },
      description: category.type === "videoCategory" ? htmlToText(category.description) || undefined : undefined,
    }),
    ifMissing: {},
    guarded: {},
  });
  count(`${category.type}`);
}

// ---------------------------------------------------------------------------------------------
// Spanish versions of the pages built in the Studio: the home page, and the lawyer and news
// listings (/es/abogados, /es/news) that were archives on WordPress. They start as a copy of the
// English page, to translate in the Studio

const copies = [];
async function copyOf(englishId, { id, slug, title }) {
  const english = await client.fetch(`*[_id == $id][0]`, { id: englishId });
  if (!english) return undefined;
  const { _id, _rev, _createdAt, _updatedAt, _type, language, ...fields } = english;
  return { id, type: _type, fields: { ...fields, language: "es", ...(slug ? { slug: { _type: "slug", current: slug } } : {}), ...(title ? { title } : {}) } };
}

if (!spanishHome && englishHome) {
  const copy = await copyOf("homePage", { id: "wp-homePage-es", title: "Inicio" });
  if (copy) copies.push({ ...copy, englishId: "homePage" });
}
for (const [englishSlug, spanishSlug, title] of [
  ["attorneys", "abogados", "Abogados"],
  ["news", "news", "Noticias"],
]) {
  const english = existingByKey.get(`page|en|${englishSlug}`);
  if (!english || existingByKey.get(`page|es|${spanishSlug}`) || docByPath.get(`/es/${spanishSlug}`)) continue;
  const copy = await copyOf(english._id, { id: `wp-page-es-${spanishSlug}`, slug: spanishSlug, title });
  if (copy) {
    copies.push({ ...copy, englishId: english._id });
    docByPath.set(`/es/${spanishSlug}`, { id: copy.id, type: "page", lang: "es", url: `/es/${spanishSlug}` });
  }
}
for (const copy of copies) count(`${copy.type} (es) copied from English`);

// ---------------------------------------------------------------------------------------------
// Spanish Settings: a copy of the English ones with the Spanish menus of the old site

/** The page at a path: from WordPress, or made in the Studio */
const pageAt = (path) => {
  const doc = docByPath.get(path) ?? existingDocs.find((other) => other.slug && urlOf(other._type, other.slug, other.language ?? "en") === path);
  return doc && { id: doc.id ?? doc._id, type: doc.type ?? doc._type, lang: doc.lang ?? doc.language ?? "en" };
};
/** Where a link opens: a page picked in the Studio when there is one in the same language, or a URL */
function menuLink(href, lang) {
  const url = siteLink(href);
  if (!url) return { linkType: "none" };
  const page = url.startsWith("/") ? pageAt(url) : undefined;
  const canPick = page && ["page", "practiceArea", "news", "video"].includes(page.type) && (page.type === "video" ? lang === "en" : page.lang === lang);
  return canPick ? { linkType: "page", page: ref(page.id) } : { linkType: "url", url };
}

const menuItems = (menuSlug) =>
  published
    .filter((post) => post.type === "nav_menu_item" && post.terms("nav_menu").some((term) => term.slug === menuSlug))
    .sort((a, b) => a.menuOrder - b.menuOrder);

/** A WordPress menu as Navigation Items for the Settings */
function menu(menuSlug) {
  const items = menuItems(menuSlug);
  const lang = menuSlug.endsWith("-es") ? "es" : "en";
  const childrenOf = (item) => items.filter((child) => child.meta._menu_item_menu_item_parent === item.id);

  const link = (item) => {
    const { _menu_item_type: kind, _menu_item_object: object, _menu_item_object_id: objectId, _menu_item_url: url } = item.meta;
    const target = kind === "post_type" ? docOfPost(objectId) : undefined;
    const archive = { attorneys: `${prefix(lang)}/${SEGMENTS.lawyer[lang]}`, news: `${prefix(lang)}/news`, videos: "/videos" }[object];
    const found = menuLink(target?.url ?? (kind === "post_type_archive" ? archive : url), lang);
    // A page that doesn't exist, like /blog/resources: the item only opens its dropdown
    const isBroken = kind === "custom" && found.url?.startsWith("/") && !pageAt(found.url) && childrenOf(item).length;
    return { title: item.title || target?.post.title || "", ...(isBroken ? { linkType: "none" } : found) };
  };

  return items
    .filter((item) => item.meta._menu_item_menu_item_parent === "0")
    .map((item) => {
      const children = childrenOf(item)
        .map((child) => compact({ _type: "navigationChild", _key: key(), ...link(child) }))
        .filter((child) => child.title);
      return compact({ _type: "navigationItem", _key: key(), ...link(item), children });
    });
}

let spanishSettings;
const hasSpanishSettings = existingDocs.some((doc) => doc._type === "settings" && doc.language === "es");
if (!hasSpanishSettings) {
  const copy = await copyOf("settings", { id: "wp-settings-es" });
  if (copy) {
    copy.fields.navigation = menu("main-navigation-es");
    copy.fields.footerNavigation = menu("footer-menu-es");
    spanishSettings = { ...copy, englishId: "settings" };
    count("settings (es) copied from English, with the Spanish menus");
  }
}

// ---------------------------------------------------------------------------------------------
// Translations: the Polylang groups of WordPress, as the Translations of the Studio

const translationDocs = [];
{
  const groups = new Map();
  for (const doc of docs.values()) {
    if (!doc.post.translationGroup || !doc.lang) continue;
    const group = groups.get(doc.post.translationGroup) ?? [];
    group.push(doc);
    groups.set(doc.post.translationGroup, group);
  }
  const linked = new Set();
  const link = (groupId, members) => {
    const byLang = new Map();
    for (const member of members) if (!byLang.has(member.lang)) byLang.set(member.lang, member);
    if (byLang.size < 2) return;
    const types = new Set([...byLang.values()].map((member) => member.type));
    if (types.size > 1) {
      log.warn(`Translations not linked, different types (${[...types].join(", ")}): ${[...byLang.values()].map((member) => member.url).join(" ↔ ")}`);
      return;
    }
    if ([...byLang.values()].some((member) => alreadyTranslated.has(member.id) || linked.has(member.id))) return;
    // A page kept from the Studio, whose Spanish page wasn't created, can't be linked
    const written = new Set([...writes.map((w) => w.id), ...copies.map((c) => c.id), ...publishedIds]);
    if (![...byLang.values()].every((member) => written.has(member.id))) return;
    for (const member of byLang.values()) linked.add(member.id);
    translationDocs.push({
      _id: `wp-translation-${groupId}`,
      _type: "translation.metadata",
      schemaTypes: [...types],
      translations: [...byLang.values()].map((member) => ({
        _key: key(),
        _type: "internationalizedArrayReferenceValue",
        language: member.lang,
        value: { _type: "reference", _ref: member.id },
      })),
    });
  };
  for (const [groupId, members] of groups) link(groupId.replace(/[^\w-]/g, ""), members);
  for (const copy of [...copies, ...(spanishSettings ? [spanishSettings] : [])]) {
    link(`copy-${copy.id}`, [
      { id: copy.englishId, lang: "en", type: copy.type, url: copy.englishId },
      { id: copy.id, lang: "es", type: copy.type, url: copy.id },
    ]);
  }
  counts["translations linked"] = translationDocs.length;
}

// ---------------------------------------------------------------------------------------------
// Redirects: old URLs that have no page of the same URL anymore

const redirects = new Map();
const newPaths = new Set([...docByPath.keys(), "/videos", "/results", "/es/veredictos", "/testimonials"]);
function redirect(source, destination) {
  const from = pathOf(source);
  if (!from || !destination || from === destination || newPaths.has(from)) return;
  redirects.set(from, destination);
}
for (const post of published) {
  const lang = post.language === "es" ? "es" : "en";
  if (post.type === "case-result") redirect(post.path, RESULTS_PATH[lang]);
  if (post.type === "testimonials") redirect(post.path, TESTIMONIALS_PATH[lang]);
  // Old slugs of the same post
  const doc = docOfPost(post.id);
  if (doc && post.meta._wp_old_slug) {
    const parent = post.path.replace(/\/[^/]*$/, "");
    redirect(`${parent}/${post.meta._wp_old_slug}`, doc.url);
  }
}
for (const term of wp.terms) {
  if (term.taxonomy === "news-category") redirect(`/news-category/${term.slug}`, `/news?category=${term.slug}`);
  // Video categories keep their URL, /video-category/<slug>/ (frontend/src/pages/video-category)
  if (term.taxonomy === "case-category") redirect(`/case-category/${term.slug}`, "/results");
}
redirect("/case-result", "/results");
redirect("/es/case-result", "/es/veredictos");
redirect("/es/testimonios", "/es");
counts.redirects = redirects.size;

// ---------------------------------------------------------------------------------------------
// Translate the Spanish copies (Home Page, /es/abogados, /es/news, Settings) with the Spanish
// pages of the old site. See lib/translate.mjs

/** English and Spanish WordPress posts of the same Polylang group, both built with Elementor */
const elementorPairs = new Map();
{
  const groups = new Map();
  for (const post of published) {
    if (!post.translationGroup || !elementorData(post)) continue;
    const group = groups.get(post.translationGroup) ?? {};
    group[post.language === "es" ? "es" : "en"] ??= post;
    groups.set(post.translationGroup, group);
  }
  for (const { en, es } of groups.values()) {
    if (!en || !es) continue;
    // The SEO title and description too
    const [enSeo, esSeo] = [seoOf(en), seoOf(es)];
    elementorPairs.set(en.id, {
      english: elementorData(en),
      spanish: elementorData(es),
      texts: [
        [enSeo.metaTitle, esSeo.metaTitle],
        [enSeo.metaDescription, esSeo.metaDescription],
      ],
    });
  }
}
const pairsOf = (posts) => posts.map((post) => post && elementorPairs.get(post.id)).filter(Boolean);
const templateByTitle = (title) => published.find((post) => post.type === "elementor_library" && post.language !== "es" && post.title === title);
// The whole site, for the texts the page's own WordPress pages don't have
const siteDictionary = await createDictionary([...elementorPairs.values()], { siteUrl: wp.siteUrl });

// The Spanish version of each document: the Polylang groups and the Translations of the Studio
const spanishIdOf = new Map();
{
  const studioTranslations = await client.fetch(
    `*[_type == "translation.metadata" && !(_id in path("drafts.**"))]{ "refs": translations[]{ language, "id": value._ref } }`,
  );
  for (const group of [...studioTranslations.map((doc) => doc.refs ?? []), ...translationDocs.map((doc) => doc.translations.map((t) => ({ language: t.language, id: t.value._ref })))]) {
    const en = group.find((t) => t.language === "en")?.id;
    const es = group.find((t) => t.language === "es")?.id;
    if (en && es && !spanishIdOf.has(en)) spanishIdOf.set(en, es);
  }
}
const urlOfId = new Map([...docByPath.values()].map((doc) => [doc.id, doc.url]));
const siteHost = new URL(wp.siteUrl).hostname.replace(/^www\./, "");

const englishHomePost = [...docs.values()].find((doc) => doc.type === "homePage" && doc.lang === "en")?.post;
// The templates the home page shows, like the case review form (Bottom CTA)
const homeTemplates = [...JSON.stringify(elementorData(englishHomePost) ?? []).matchAll(/"template_id":"?(\d+)/g)].map((match) =>
  postById.get(match[1]),
);
const copyTargets = [
  {
    id: spanishHome?._id ?? "wp-homePage-es",
    englishId: englishHome?._id,
    sources: [englishHomePost, ...homeTemplates],
  },
  {
    id: existingByKey.get("page|es|abogados")?._id ?? "wp-page-es-abogados",
    englishId: existingByKey.get("page|en|attorneys")?._id,
    sources: [templateByTitle("Attorneys Archive")],
  },
  {
    id: existingByKey.get("page|es|news")?._id ?? "wp-page-es-news",
    englishId: existingByKey.get("page|en|news")?._id,
    sources: [templateByTitle("News Archive")],
  },
  {
    id: existingDocs.find((doc) => doc._type === "settings" && doc.language === "es")?._id ?? "wp-settings-es",
    englishId: "settings",
    sources: ["Header", "Footer", "Search Popup", "Bottom CTA"].map(templateByTitle),
    // The Spanish menus come from WordPress, not from the English Settings
    keep: ["navigation", "footerNavigation", "footerLegalLinks"],
  },
];

/** The fields of a document that are translated: all but its ID, language, title and slug */
const OWN_FIELDS = new Set(["_id", "_rev", "_type", "_createdAt", "_updatedAt", "_system", "language", "title", "slug"]);
const translatable = (doc, keep = []) =>
  Object.fromEntries(Object.entries(doc ?? {}).filter(([field]) => !OWN_FIELDS.has(field) && !keep.includes(field)));
/** JSON with sorted keys, to compare documents */
const stable = (value) =>
  JSON.stringify(value, (_, item) =>
    item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item,
  );

const translationPatches = [];
const untranslated = {};
for (const target of copyTargets) {
  // A page written from WordPress above isn't a copy
  if (!target.englishId || writes.some((w) => w.id === target.id)) continue;
  const english = await client.fetch(`*[_id == $id][0]`, { id: target.englishId });
  if (!english) continue;
  const dictionary = layered(await createDictionary(pairsOf(target.sources), { siteUrl: wp.siteUrl }), siteDictionary);
  const spanishUrl = (value) => {
    if (/^(tel:|mailto:|#)/i.test(value.trim())) return undefined;
    let url;
    try {
      url = new URL(value, wp.siteUrl);
    } catch {
      return undefined;
    }
    if (!value.startsWith("/") && url.hostname.replace(/^www\./, "") !== siteHost) return undefined;
    const path = pathOf(value);
    if (!path || path === "/es" || path.startsWith("/es/")) return undefined;
    const spanish = dictionary.path(path) ?? urlOfId.get(spanishIdOf.get(docByPath.get(path)?.id)) ?? (path === "/" ? "/es" : undefined);
    return spanish ? (redirects.get(spanish) ?? spanish) : undefined;
  };
  const spanishRef = (id) => {
    const spanish = spanishIdOf.get(id);
    return spanish && (publishedIds.has(spanish) || writes.some((w) => w.id === spanish)) ? spanish : undefined;
  };
  const source = translatable(english, target.keep);
  const { value: translated, missing } = translateDocument(source, { dictionary, url: spanishUrl, ref: spanishRef });
  if (missing.length) untranslated[target.id] = missing;

  // A copy made in this run
  const copy = [...copies, ...(spanishSettings ? [spanishSettings] : [])].find((c) => c.id === target.id);
  if (copy) {
    Object.assign(copy.fields, translated);
    count(`${copy.type} (es) translated`);
    continue;
  }
  // A copy made before: replaced only while it's the English copy or the last translation
  const current = await client.fetch(`*[_id == $id][0]`, { id: target.id });
  if (!current) continue;
  const now = stable(translatable(current, target.keep));
  if (now === stable(translated)) {
    count(`${current._type} (es) ${stable(translated) === stable(source) ? "with nothing to translate" : "already translated"}`);
    continue;
  }
  if (draftIds.has(`drafts.${target.id}`) && !args.retranslate) {
    log.warn(`Not translated, it has a draft in the Studio: ${target.id} (use --retranslate to replace it)`);
    continue;
  }
  if (now !== stable(source) && !args.retranslate) {
    log.warn(`Not translated, it was edited in the Studio: ${target.id} (use --retranslate to replace it)`);
    continue;
  }
  translationPatches.push({ id: target.id, set: translated });
  if (draftIds.has(`drafts.${target.id}`)) translationPatches.push({ id: `drafts.${target.id}`, set: translated });
  count(`${current._type} (es) translated`);
}
const untranslatedCount = Object.values(untranslated).reduce((total, texts) => total + texts.length, 0);
if (untranslatedCount) counts["texts left in English in the Spanish copies"] = untranslatedCount;

// ---------------------------------------------------------------------------------------------
// Header and footer: every link of the old menus, added to the Settings where it's missing

/** What earlier runs wrote from this computer, as "id field": hash, to tell it from an editor's change */
const writtenFile = join(outputDir, `written-${dataset}.json`);
const written = existsSync(writtenFile) ? JSON.parse(readFileSync(writtenFile, "utf8")) : {};

/** Every widget of the header or footer of a language */
const templateWidgets = (name, lang) => {
  const template = published.find((post) => post.type === "elementor_library" && (post.language === "es" ? "es" : "en") === lang && post.title.replace(/\s*\(?ES\)?$/i, "") === name);
  const walk = (element) => [...(element.widgetType ? [element] : []), ...(element.elements ?? []).flatMap(walk)];
  return template ? (elementorData(template) ?? []).flatMap(walk) : [];
};
/** The links to pages in the footer that aren't in its menu: Privacy Policy, FAQ */
const legalLinks = (lang) =>
  templateWidgets("Footer", lang)
    .filter((widget) => widget.widgetType === "heading" && siteLink(widget.settings.link?.url)?.startsWith("/"))
    .map((widget) => compact({ _type: "navigationItem", _key: key(), title: htmlToText(widget.settings.title), ...menuLink(widget.settings.link.url, lang) }));

const menuReport = { added: [], missing: [] };
/** Links in the final header and footer, to check that they open something */
const menuPaths = new Map();
{
  const urlOfRef = new Map([...existingDocs.map((doc) => [doc._id, urlOf(doc._type, doc.slug, doc.language ?? "en")]), ...urlOfId]);
  const settingsDocs = await client.fetch(`*[_type == "settings" && !(_id in path("versions.**"))]`);
  const englishSettings = settingsDocs.find((doc) => doc._id === "settings");
  const targets = [...settingsDocs, ...(spanishSettings ? [{ _id: spanishSettings.id, ...spanishSettings.fields }] : [])];

  for (const doc of targets) {
    const lang = doc.language ?? "en";
    const pathOfItem = (item) => {
      const url = item.linkType === "none" ? undefined : item.linkType === "page" ? urlOfRef.get(item.page?._ref) : siteLink(item.url);
      return url && (redirects.get(url) ?? url);
    };
    const isCopy = doc._id === spanishSettings?.id;
    const where = `${lang === "es" ? "Spanish" : "English"} Settings${doc._id.startsWith("drafts.") ? " (draft)" : ""}`;
    const suffix = lang === "es" ? "-es" : "";
    const set = {};
    for (const [field, name, wanted] of [
      ["navigation", "Navigation", menu(`main-navigation${suffix}`)],
      ["footerNavigation", "Footer Navigation", menu(`footer-menu${suffix}`)],
      ["footerLegalLinks", "Footer Legal Links", legalLinks(lang)],
    ]) {
      let current = doc[field] ?? [];
      let translated = 0;
      if (lang === "es") {
        // Still the English link of the copy: it becomes the Spanish one
        const english = new Set(flatten(englishSettings?.[field]).map((item) => `${item.title} ${pathOfItem(item)}`));
        current = current.map((item) => {
          const path = pathOfItem(item);
          if (!path || !english.has(`${item.title} ${path}`)) return item;
          const spanishPath = urlOfId.get(spanishIdOf.get(pageAt(path)?.id));
          const spanish = wanted.find((other) => [path, spanishPath].includes(pathOfItem(other)));
          if (!spanish || spanish.title === item.title) return item;
          translated++;
          return compact({ ...spanish, _key: item._key, children: item.children });
        });
      }
      const memory = (path) => `${doc._id} ${field} ${path}`;
      const { items, added } = mergeMenu(current, wanted, { pathOf: pathOfItem, wasAdded: (path) => Boolean(written[memory(path)]) });
      for (const item of added) {
        const path = pathOfItem(item);
        if (path) written[memory(path)] = true;
        menuReport.added.push(`${where}, ${name}: ${item.title}${path ? ` (${path})` : ""}`);
      }
      if (added.length || translated) set[field] = items;
      if (added.length) count("links added to the header and footer", added.length);
      if (translated) count("footer links translated", translated);

      // The check: each link of the WordPress menu, at any depth, is somewhere in this one
      const paths = new Set(flatten(items).map(pathOfItem));
      const titles = new Set(flatten(items).map((item) => squash(item.title)));
      for (const item of flatten(wanted)) {
        const path = pathOfItem(item);
        if (path ? !paths.has(path) : !titles.has(squash(item.title))) menuReport.missing.push(`${where}, ${name}: ${item.title}${path ? ` (${path})` : ""}`);
      }
      const menuSlug = { navigation: "main-navigation", footerNavigation: "footer-menu" }[field];
      if (menuSlug && menuItems(menuSlug + suffix).length !== flatten(wanted).length) {
        menuReport.missing.push(`${where}, ${name}: the WordPress menu has ${menuItems(menuSlug + suffix).length} items, and ${flatten(wanted).length} were read`);
      }
      for (const path of paths) if (path?.startsWith("/")) menuPaths.set(path, `${where}, ${name}`);
    }
    // The other links of the old header and footer: phone, social networks and offices
    const widgets = ["Header", "Footer"].flatMap((name) => templateWidgets(name, lang));
    const { texts, links } = piecesOfElementor(widgets);
    const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").toLowerCase();
    const social = new Set((doc.socialLinks ?? []).map((item) => bare(item.url ?? "")));
    for (const { settings } of widgets.filter((widget) => widget.widgetType === "social-icons")) {
      for (const { link } of settings.social_icon_list ?? []) {
        if (link?.url && !social.has(bare(link.url))) menuReport.missing.push(`${where}, Social Links: ${link.url}`);
      }
    }
    for (const phone of new Set(links.filter((href) => /^tel:/i.test(href)).map((href) => digits(href).slice(-10)))) {
      if (digits(doc.phone).slice(-10) !== phone) menuReport.missing.push(`${where}, Phone: the old site dials ${phone}, the Settings ${doc.phone || "have none"}`);
    }
    const shown = new Set((doc.footerOffices ?? []).map((office) => office._ref));
    for (const id of new Set(texts.map(officeOfAddress).filter(Boolean))) {
      if (!shown.has(id)) menuReport.missing.push(`${where}, Footer Offices: ${offices.find((office) => office._id === id).title}`);
    }
    if (isCopy) Object.assign(spanishSettings.fields, set);
    else if (Object.keys(set).length) additions.push({ id: doc._id, set });
  }
  if (menuReport.missing.length) counts["header and footer links that differ"] = menuReport.missing.length;
}

// ---------------------------------------------------------------------------------------------
// Write

/** Content without its random keys, to compare it: marks point to their link by position. A phone number counts the same as a link to Settings */
const comparable = (value) =>
  stable(
    JSON.parse(JSON.stringify(linkPhones(value ?? null, "en")), (_, item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const { _key, ...rest } = item;
      if (rest._type !== "block") return rest._type === "link" ? { ...rest, key: _key } : rest;
      const position = new Map((rest.markDefs ?? []).map((def, index) => [def.key, `link-${index}`]));
      return {
        ...rest,
        markDefs: (rest.markDefs ?? []).map(({ key: _, ...def }) => def),
        children: (rest.children ?? []).map((child) => ({ ...child, marks: (child.marks ?? []).map((mark) => position.get(mark) ?? mark) })),
      };
    }),
  );
const rebuild = new Set(args.rebuild.map(pathOf));
/** Documents whose content an editor changed: it stays, and its WordPress version isn't written */
const keptByEditor = [];
/** The documents as they will be after this run, for the check */
const results = new Map();

/**
 * A page built in the Studio before every practice area existed: its cards get the areas the
 * WordPress page lists and it doesn't. Undefined when there is nothing to add
 */
function withAllCards(id, now, converted) {
  const cardsOf = (value) => {
    const found = [];
    JSON.stringify(value, (_, item) => (item?._type === "practiceAreaCards" && item.layout === "cards" && found.push(item), item));
    return found;
  };
  const sections = structuredClone(now);
  const [[mine, ...others], [theirs, ...rest]] = [cardsOf(sections), cardsOf(converted)];
  if (!mine?.practiceAreas?.length || !theirs || others.length || rest.length) return undefined;
  const has = new Set(mine.practiceAreas.map((area) => area._ref));
  const news = (theirs.practiceAreas ?? []).filter((area) => !has.has(area._ref) && !written[`${id} card ${area._ref}`]);
  if (!news.length) return undefined;
  for (const area of news) written[`${id} card ${area._ref}`] = true;
  mine.practiceAreas.push(...news);
  count("practice areas added to a page built in the Studio", news.length);
  return sections;
}

const mutations = [];
// 1. Every new document first, empty, so references between them work in any order
for (const w of writes) if (!publishedIds.has(w.id)) mutations.push({ createIfNotExists: { _id: w.id, _type: w.type } });
// 2. The fields from WordPress, on the published document and on its draft if an editor has one
for (const w of writes) {
  // What the last run wrote to the page. A draft nobody changed is a copy of it
  const lastRun = Object.fromEntries(Object.keys(w.guarded).map((field) => [field, written[`${w.id} ${field}`]]));
  for (const id of [w.id, `drafts.${w.id}`]) {
    if (id.startsWith("drafts.") && !draftIds.has(id)) continue;
    const current = fullById.get(id) ?? {};
    const set = { ...w.set };
    for (const [field, earlier] of Object.entries(w.guarded)) {
      const now = current[field];
      if (!set[field]) continue;
      const before = written[`${id} ${field}`];
      const isOurs = [before, lastRun[field]].filter(Boolean).includes(shortHash(comparable(now)));
      written[`${id} ${field}`] = shortHash(comparable(set[field]));
      if (!now?.length) continue;
      const isNew = comparable(now) === comparable(set[field]);
      if (!isNew && !isOurs && comparable(now) !== comparable(earlier) && !rebuild.has(w.doc.url)) {
        keptByEditor.push({ id, page: w.doc.url, field });
        const complete = withAllCards(id, now, set[field]);
        delete set[field];
        if (complete) {
          set[field] = complete;
          current[field] = complete;
        }
        if (before) written[`${id} ${field}`] = before;
        else delete written[`${id} ${field}`];
      } else if (isNew) {
        delete set[field];
      } else count(`${w.type} content converted to widgets${id.startsWith("drafts.") ? " (draft)" : ""}`);
    }
    // What a visitor sees after the run: the draft too when there is one, since it's published next
    results.set(w.id, { ...w.ifMissing, ...current, ...w.set, ...Object.fromEntries(Object.keys(w.guarded).map((field) => [field, set[field] ?? current[field] ?? w.set[field]])) });

    const patch = { id };
    if (Object.keys(w.ifMissing).length) patch.setIfMissing = w.ifMissing;
    if (set.seo) {
      // Only the SEO fields from WordPress, so the others an editor filled in stay
      const { seo, ...rest } = set;
      patch.set = { ...rest, "seo._type": "seo", ...Object.fromEntries(Object.entries(seo).map(([field, value]) => [`seo.${field}`, value])) };
    } else if (Object.keys(set).length) {
      patch.set = set;
    }
    if (patch.set || patch.setIfMissing) mutations.push({ patch });
  }
}
// 3. The Spanish copies and Settings, only when they don't exist yet
for (const copy of [...copies, ...(spanishSettings ? [spanishSettings] : [])]) {
  mutations.push({ createIfNotExists: { _id: copy.id, _type: copy.type, ...copy.fields } });
}
// 4. The Spanish copies made before, translated
for (const { id, set } of translationPatches) mutations.push({ patch: { id, set } });
// 5. Links, phones and other additions to documents made in the Studio
for (const { id, set } of additions) mutations.push({ patch: { id, set } });
// 6. Translations and redirects
for (const doc of translationDocs) mutations.push({ createOrReplace: doc });
for (const [source, destination] of redirects) {
  mutations.push({
    createOrReplace: { _id: `wp-redirect-${shortHash(source)}`, _type: "redirect", source, destination, permanent: true },
  });
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "mutations.ndjson"), mutations.map((mutation) => JSON.stringify(mutation)).join("\n"));

if (dryRun) {
  log.info(`\nDry run: nothing written. ${mutations.length} changes saved to ${resolve(outputDir, "mutations.ndjson")}`);
} else {
  log.info(`\nWriting ${mutations.length} changes to "${dataset}"`);
  // Small transactions, so one big page doesn't go over the size limit
  let batch = [];
  let size = 0;
  let done = 0;
  const flush = async () => {
    if (!batch.length) return;
    await client.mutate(batch, { visibility: "async", autoGenerateArrayKeys: true });
    done += batch.length;
    log.info(`  ${done} / ${mutations.length}`);
    batch = [];
    size = 0;
  };
  for (const mutation of mutations) {
    const bytes = JSON.stringify(mutation).length;
    if (batch.length >= 100 || size + bytes > 2_000_000) await flush();
    batch.push(mutation);
    size += bytes;
  }
  await flush();
  writeFileSync(writtenFile, JSON.stringify(written));
}

// ---------------------------------------------------------------------------------------------
// Report

// The check: everything of each WordPress post against its document
// An editor can have uploaded the same image again: it counts by its file name too
const fileNames = new Map(
  (await client.fetch(`*[_type == "sanity.imageAsset"]{ _id, originalFilename }`)).map((asset) => [asset._id, asset.originalFilename?.toLowerCase()]),
);
const fileNameOf = (url) => decodeURIComponent(images.original(url).split("/").pop()).toLowerCase();
const idToUrl = new Map([...existingDocs.map((doc) => [doc._id, urlOf(doc._type, doc.slug, doc.language ?? "en")]), ...[...docs.values()].map((doc) => [doc.id, doc.url])]);
const textOfId = new Map([...fullById].map(([id, doc]) => [id, piecesOfDocument(doc).texts]));
for (const w of writes) textOfId.set(w.id, [...(textOfId.get(w.id) ?? []), ...piecesOfDocument(results.get(w.id)).texts]);
const missing = [];
const brokenLinks = new Map();
const checked = { posts: 0, texts: 0, images: 0, videos: 0, links: 0 };
const knownPaths = new Set([...newPaths, ...redirects.keys(), ...existingDocs.map((doc) => doc.slug && urlOf(doc._type, doc.slug, doc.language ?? "en")), "/attorneys", "/news", "/es/abogados", "/es/news", "/es"].filter(Boolean));
for (const w of writes) {
  if (!w.doc) continue;
  const { post } = w.doc;
  const elementor = elementorData(post);
  const source = elementor ? piecesOfElementor(elementor) : piecesOfHtml(post.content);
  if (w.type === "practiceArea") piecesOfHtml(post.meta.intro_text, source);
  if (w.type === "lawyer") for (const field of ["position", "email"]) piecesOfHtml(post.meta[field], source);
  if (w.type === "testimonial") for (const field of ["testimonial_title", "testimonial_text"]) piecesOfHtml(post.meta[field], source);
  if (w.type === "caseResult") piecesOfHtml(post.meta.case_result_description, source);
  if (w.type === "news" && post.meta.amount) for (const field of ["amount", "category", "description"]) piecesOfHtml(htmlToText(post.meta[field]), source);
  if (w.type === "video" && post.meta.video_url) source.videos.push(post.meta.video_url);
  if (featuredImageUrl(post)) source.images.push(featuredImageUrl(post));
  for (const kind of ["texts", "images", "videos", "links"]) checked[kind] += new Set(source[kind]).size;
  checked.posts++;

  const pieces = piecesOfDocument(results.get(w.id));
  // A widget that shows other documents has their texts and links
  const ownLinks = [...pieces.links];
  for (const id of pieces.refs) {
    pieces.texts.push(...(textOfId.get(id) ?? []));
    if (idToUrl.get(id)) pieces.links.add(idToUrl.get(id));
  }
  const showsOffices = [...pieces.refs].some((id) => offices.some((office) => office._id === id));
  const names = new Set([...pieces.assets].map((id) => fileNames.get(id)));
  const replaced = new Set([...(replacedTexts.get(post.id) ?? [])].flatMap((value) => [value, ...piecesOfHtml(value).texts]).map(squash));
  const lost = missingFrom(source, pieces, {
    hasImage: (url) => pieces.assets.has(images.assetId(url)) || names.has(fileNameOf(url)),
    link: siteLink,
    isReplaced: (value) =>
      replaced.has(squash(value)) ||
      // The map and directions of an office come from its address
      (showsOffices && /^https:\/\/(maps\.app\.goo\.gl|www\.google\.com\/maps)/.test(value)) || (w.type === "lawyer" && isLabelLine(value)),
  });
  // Phone numbers now come from Settings, with its label
  const samePhone = (text) => squash(text.replace(PHONE, phoneLabel(w.doc.lang)));
  const textsNow = pieces.texts.map(samePhone).join("\u0000");
  lost.texts = lost.texts.filter((text) => text.search(PHONE) < 0 || !textsNow.includes(samePhone(text)));
  if (pieces.texts.includes("phone")) lost.links = lost.links.filter((href) => !/^tel:/i.test(href));
  if (Object.values(lost).some((list) => list.length)) {
    missing.push({ page: post.path, title: post.title, type: w.type, kept: keptByEditor.some((kept) => kept.id.replace("drafts.", "") === w.id), ...lost });
  }
  for (const href of ownLinks) {
    if (!href.startsWith("/")) continue;
    const path = pathOf(href);
    if (path && !knownPaths.has(path) && !path.startsWith("/video-category/")) brokenLinks.set(path, [...new Set([...(brokenLinks.get(path) ?? []), post.path])]);
  }
}
for (const [path, where] of menuPaths) {
  if (!pageAt(path) && !redirects.has(path) && path !== "/" && path !== "/es") brokenLinks.set(path, [...(brokenLinks.get(path) ?? []), where]);
}
// Everything written fits the Studio: no unknown widget, field or option
const invalid = writes.flatMap((w) => schema.validate(w.type, w.set).map((problem) => `${w.doc?.url ?? w.doc?.post.title ?? w.id}: ${problem}`));

const usedImages = images.used();
const notMigrated = {
  drafts: wp.posts
    .filter((post) => ["draft", "private", "trash", "pending", "future"].includes(post.status) && (TYPES[post.type] || post.type === "page"))
    .map((post) => ({ type: post.type, status: post.status, language: post.language ?? "", title: post.title, characters: htmlToText(post.content).length })),
  snippets: published.filter((post) => post.type === "elementor_snippet").map((post) => post.title),
  media: wp.posts.filter((post) => post.type === "attachment" && !/\.woff2?$/.test(post.attachmentUrl) && !usedImages.has(images.original(post.attachmentUrl))).map((post) => post.attachmentUrl),
  otherTypes: Object.entries(Object.groupBy(published.filter((post) => !TYPES[post.type] && !["page", "nav_menu_item", "elementor_snippet"].includes(post.type)), (post) => post.type)).map(
    ([type, posts]) => ({ type, count: posts.length, titles: posts.map((post) => post.title).slice(0, 50) }),
  ),
};
counts["texts, images, videos and links checked"] = checked.texts + checked.images + checked.videos + checked.links;
counts["  of them missing"] = missing.reduce((total, page) => total + page.texts.length + page.images.length + page.videos.length + page.links.length, 0);
if (keptByEditor.length) counts["kept, edited in the Studio"] = keptByEditor.length;
if (invalid.length) counts["values the Studio doesn't accept"] = invalid.length;

const report = {
  dataset,
  dryRun,
  date: new Date().toISOString(),
  counts,
  imagesNotUploaded: Object.fromEntries(images.failed),
  // Texts of the Spanish copies no Spanish page of the old site had: to translate in the Studio
  untranslated,
  widgets: conversion.result(),
  menus: menuReport,
  missing,
  keptByEditor,
  brokenLinks: Object.fromEntries(brokenLinks),
  schemaProblems,
  invalid,
  notMigrated,
  checked,
  warnings: log.warnings,
};
writeFileSync(join(outputDir, "MISSING.md"), writeMissing(report));
writeFileSync(join(outputDir, "report.json"), JSON.stringify(report, null, 2));
log.info("\nSummary");
for (const [label, value] of Object.entries(counts).sort()) log.info(`  ${label}: ${value}`);
if (images.failed.size) log.info(`  images not uploaded: ${images.failed.size}`);
if (log.warnings.length) log.info(`  warnings: ${log.warnings.length} (see migration/output/report.json)`);
log.info(`What is missing: ${resolve(outputDir, "MISSING.md")}`);
log.info(`Full report: ${resolve(outputDir, "report.json")}`);

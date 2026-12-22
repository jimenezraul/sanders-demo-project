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
// Their Spanish copies are translated with the Spanish pages of the old site, as long as nobody
// has edited them in the Studio (--retranslate replaces them anyway).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createClient } from "@sanity/client";
import { createImageStore } from "./lib/assets.mjs";
import { extractLabeledLists, htmlToBlocks, htmlToText, imageUrls, key } from "./lib/html.mjs";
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

log.info(`Reading the "${dataset}" dataset of project ${projectId}`);
const existing = await client.fetch(
  `*[_type in ["homePage", "page", "practiceArea", "lawyer", "news", "caseResult", "testimonial", "video",
    "caseCategory", "newsCategory", "videoCategory", "clientExperience", "office", "settings", "redirect", "translation.metadata"]]{
    _id, _type, "slug": slug.current, name, title, language, street, "refs": translations[].value._ref
  }`,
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
    if (doc.type !== "lawyer") urls.push(...imageUrls(doc.post.content));
  }
  // With --skip-images, only the images uploaded by an earlier run are used
  await images.uploadAll(args["skip-images"] ? [] : urls);
}
const blocks = (html) => htmlToBlocks(html, { siteUrl: wp.siteUrl, image: images.assetId });

// ---------------------------------------------------------------------------------------------
// Build the documents. Each is { id, type, set: fields from WordPress, ifMissing: fields an editor
// may have changed since, kept when they have a value }

const writes = [];
const counts = {};
const count = (label) => (counts[label] = (counts[label] ?? 0) + 1);

function write(doc, set, ifMissing = {}) {
  // The featured image is the image for sharing, unless an editor picked another
  const ogImage = set.seo ? images.image(featuredImageUrl(doc.post)) : undefined;
  if (ogImage) ifMissing = { ...ifMissing, "seo.ogImage": ogImage };
  writes.push({ id: doc.id, type: doc.type, set: compact(set), ifMissing: compact(ifMissing) });
  count(`${doc.type} ${doc.existing ? "updated" : "created"}`);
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
const plain = (value) => lower(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** The office at an address: the same street number and a word of the street, in any order */
function officeOfAddress(address) {
  const words = new Set(plain(htmlToText(address)).split(/[^a-z0-9-]+/));
  return offices.find((office) => {
    const [number, ...rest] = plain(office.street).split(/[^a-z0-9-]+/);
    return number && words.has(number) && rest.some((word) => word.length > 3 && words.has(word));
  })?._id;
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
          body: blocks(post.content),
          parent: parent?.type === "practiceArea" ? ref(parent.id) : undefined,
          relatedPracticeAreas: [...new Set(related.map((other) => other.id))].map(refItem),
          office: ref(office),
          seo: seoOf(post),
        },
        { shortTitle: menuTitles.get(post.id), cardImage: images.image(featuredImageUrl(post)) },
      );
      break;
    }

    case "page": {
      // Pages built in the Studio keep their sections
      if (doc.existing) {
        count("page kept (already in the dataset)");
        break;
      }
      const sections = [
        { _type: "oneColumn", _key: key(), width: "box", variant: "standard", align: "left", content: blocks(post.content) },
      ];
      if (/^(results|veredictos)$/.test(doc.slug)) {
        sections[0].content.push({ _type: "caseResultsCarousel", _key: key(), variant: "standard" });
      }
      write(doc, { ...base, title: post.title, slug: { _type: "slug", current: doc.slug }, sections, seo: seoOf(post) });
      break;
    }

    case "homePage":
      // The English home page is built in the Studio. The Spanish one is made below, from it
      break;

    case "lawyer": {
      const { lists, html } = extractLabeledLists(post.content, CREDENTIAL_LABELS);
      const bio = blocks(html).filter(
        (block) => block._type !== "imageWidget" && !(block._type === "block" && isLabelLine(block.children.map((child) => child.text).join(""))),
      );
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
        { photo: images.image(featuredImageUrl(post)), order: lawyerOrder.get(doc.id) },
      );
      break;
    }

    case "news":
      write(
        doc,
        {
          ...base,
          title: post.title,
          slug: { _type: "slug", current: doc.slug },
          publishedAt: post.date ? new Date(`${post.date.replace(" ", "T")}Z`).toISOString() : undefined,
          category: ref(categoryOf(post, "news-category")),
          body: blocks(post.content),
          seo: seoOf(post),
        },
        { mainImage: images.image(featuredImageUrl(post)) },
      );
      break;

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
          body: blocks(post.content),
          relatedVideos: [...new Set(related.map((other) => other.id))].map(refItem),
          seo: seoOf(post),
        },
        { order: 0 },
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

/** A WordPress menu as Navigation Items for the Settings */
function menu(menuSlug) {
  const items = published
    .filter((post) => post.type === "nav_menu_item" && post.terms("nav_menu").some((term) => term.slug === menuSlug))
    .sort((a, b) => a.menuOrder - b.menuOrder);
  const lang = menuSlug.endsWith("-es") ? "es" : "en";

  const link = (item) => {
    const { _menu_item_type: kind, _menu_item_object: object, _menu_item_object_id: objectId, _menu_item_url: url } = item.meta;
    const target = kind === "post_type" ? docOfPost(objectId) : undefined;
    const title = item.title || target?.post.title || "";
    if (target && (target.type === "page" || target.type === "practiceArea")) {
      return { title, linkType: "page", page: ref(target.id) };
    }
    if (target) return { title, linkType: "url", url: target.url };
    if (kind === "post_type_archive") {
      const archive = { attorneys: `${prefix(lang)}/${SEGMENTS.lawyer[lang]}`, news: `${prefix(lang)}/news`, videos: "/videos" }[object];
      return { title, linkType: "url", url: archive };
    }
    if (url && url !== "#") {
      const path = pathOf(url);
      const local = path && (url.startsWith("/") || url.includes(new URL(wp.siteUrl).hostname));
      const page = local ? docByPath.get(path) : undefined;
      if (page && (page.type === "page" || page.type === "practiceArea")) return { title, linkType: "page", page: ref(page.id) };
      return { title, linkType: "url", url: local ? path : url };
    }
    // Like "#": an item that only opens its dropdown
    return { title, linkType: "none" };
  };

  const top = items.filter((item) => item.meta._menu_item_menu_item_parent === "0");
  return top.map((item) => {
    const children = items
      .filter((child) => child.meta._menu_item_menu_item_parent === item.id)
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

const elementorData = (post) => {
  try {
    const data = post?.meta._elementor_data ? JSON.parse(post.meta._elementor_data) : undefined;
    return Array.isArray(data) && data.length ? data : undefined;
  } catch {
    return undefined;
  }
};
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
    keep: ["navigation", "footerNavigation"],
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
// Write

const mutations = [];
// 1. Every new document first, empty, so references between them work in any order
for (const w of writes) mutations.push({ createIfNotExists: { _id: w.id, _type: w.type } });
// 2. The fields from WordPress, on the published document and on its draft if an editor has one
for (const w of writes) {
  for (const id of [w.id, `drafts.${w.id}`]) {
    if (id.startsWith("drafts.") && !draftIds.has(id)) continue;
    const patch = { id };
    if (Object.keys(w.ifMissing).length) patch.setIfMissing = w.ifMissing;
    if (w.set.seo) {
      // Only the SEO fields from WordPress, so the others an editor filled in stay
      const { seo, ...rest } = w.set;
      patch.set = { ...rest, "seo._type": "seo", ...Object.fromEntries(Object.entries(seo).map(([field, value]) => [`seo.${field}`, value])) };
    } else {
      patch.set = w.set;
    }
    mutations.push({ patch });
  }
}
// 3. The Spanish copies and Settings, only when they don't exist yet
for (const copy of [...copies, ...(spanishSettings ? [spanishSettings] : [])]) {
  mutations.push({ createIfNotExists: { _id: copy.id, _type: copy.type, ...copy.fields } });
}
// 4. The Spanish copies made before, translated
for (const { id, set } of translationPatches) mutations.push({ patch: { id, set } });
// 5. Translations and redirects
for (const doc of translationDocs) mutations.push({ createOrReplace: doc });
for (const [source, destination] of redirects) {
  mutations.push({
    createOrReplace: { _id: `wp-redirect-${shortHash(source)}`, _type: "redirect", source, destination, permanent: true },
  });
}

const outputDir = join(here, "output");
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
}

// ---------------------------------------------------------------------------------------------
// Report

const report = {
  dataset,
  dryRun,
  date: new Date().toISOString(),
  counts,
  imagesNotUploaded: Object.fromEntries(images.failed),
  // Texts of the Spanish copies no Spanish page of the old site had: to translate in the Studio
  untranslated,
  warnings: log.warnings,
};
writeFileSync(join(outputDir, "report.json"), JSON.stringify(report, null, 2));
log.info("\nSummary");
for (const [label, value] of Object.entries(counts).sort()) log.info(`  ${label}: ${value}`);
if (images.failed.size) log.info(`  images not uploaded: ${images.failed.size}`);
if (log.warnings.length) log.info(`  warnings: ${log.warnings.length} (see migration/output/report.json)`);
log.info(`Report: ${resolve(outputDir, "report.json")}`);

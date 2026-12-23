import { stegaClean } from "@sanity/client/stega";
import { ui, type Lang, type UiText } from "./ui";

export type { Lang };

// The site's languages. English is the default and has no prefix in the URL; the others are
// served under /<lang>, like /es/about. Keep in step with studio/src/i18n.ts
export const languages: Record<Lang, { name: string; locale: string }> = {
  en: { name: "English", locale: "en-US" },
  es: { name: "Español", locale: "es-US" },
};

export const defaultLang: Lang = "en";

export const langs = Object.keys(languages) as Lang[];

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && value in languages;
}

/** A language from Sanity, which can be empty for documents saved before translations */
export function toLang(value: unknown): Lang {
  const lang = stegaClean(value);
  return isLang(lang) ? lang : defaultLang;
}

/** The language of a URL: /es/about is Spanish, everything else English */
export function langFromPath(pathname: string): Lang {
  const first = pathname.split("/")[1];
  return isLang(first) && first !== defaultLang ? first : defaultLang;
}

/** The fixed text of the site in a language */
export function t(lang: Lang): UiText {
  return ui[lang];
}

/** "/es" for Spanish, "" for English */
export function langPrefix(lang: Lang): string {
  return lang === defaultLang ? "" : `/${lang}`;
}

/** The home page of a language: "/" or "/es" */
export function homePath(lang: Lang): string {
  return langPrefix(lang) || "/";
}

// The URL segment of each document type with one, per language:
// /attorneys/jane-doe in English is /es/abogados/jane-doe in Spanish.
// The same URLs as the old WordPress site
const routeSegments = {
  lawyer: { en: "attorneys", es: "abogados" },
  news: { en: "news", es: "news" },
} satisfies Record<string, Record<Lang, string>>;

export type ListingType = keyof typeof routeSegments;

/**
 * GROQ for the URL of a referenced document, the same as docPath: "/videos/x", "/es/news/x", "/about".
 * `ref` is the reference, like "page". Null when the document isn't published or has no slug
 */
export function docPathGroq(ref: string): string {
  const lang = `coalesce(${ref}->language, "${defaultLang}")`;
  const prefix = `select(${lang} == "${defaultLang}" => "", "/" + ${lang})`;
  const slug = `${ref}->slug.current`;
  const segment = (type: ListingType) =>
    `select(${langs.map((code) => `${lang} == ${JSON.stringify(code)} => ${JSON.stringify(routeSegments[type][code])}`).join(", ")})`;
  const listings = (Object.keys(routeSegments) as ListingType[]).map(
    (type) => `${ref}->_type == ${JSON.stringify(type)} => ${prefix} + "/" + ${segment(type)} + "/" + ${slug}`,
  );
  return `select(
    ${ref}->_type == "video" => "/videos/" + ${slug},
    ${ref}->_type == "homePage" => select(${lang} == "${defaultLang}" => "/", "/" + ${lang}),
    ${listings.join(", ")},
    ${prefix} + "/" + ${slug}
  )`;
}

/** The listing page of a type: /attorneys, /es/abogados */
export function listingPath(type: ListingType, lang: Lang): string {
  return `${langPrefix(lang)}/${routeSegments[type][lang]}`;
}

/** The search of a language, on its home page as on the old site: /?s=truck or /es?s=camion. `page` starts at 1 */
export function searchPath(lang: Lang, query = "", page = 1): string {
  const params = new URLSearchParams({ s: query });
  if (page > 1) params.set("page", String(page));
  return `${homePath(lang)}?${params}`;
}

/** The page with every case result. A case result has no page of its own */
export const RESULTS_PATHS: Record<Lang, string> = { en: "/results", es: "/es/veredictos" };

/** The Videos page, a page made in the Studio with the slug "videos". Videos are in English only */
export const VIDEOS_PATH = "/videos";

/**
 * The page of a video category, as on the old site: /video-category/birth-injury-faq-videos/.
 * It is the Videos page with its Video Library showing only that category
 * (src/pages/video-category/[slug].astro)
 */
export function videoCategoryPath(slug: string): string {
  return `/video-category/${slug}/`;
}

/**
 * The URL of a document on the site, in its own language:
 * docPath("lawyer", "jane-doe", "es") is /es/abogados/jane-doe
 */
export function docPath(type: string, slug: string | null | undefined, language?: unknown): string {
  const lang = toLang(language);
  const cleanSlug = stegaClean(slug);
  // Videos are in English only
  if (type === "video" && cleanSlug) return `/videos/${cleanSlug}`;
  if (type === "homePage" || !cleanSlug || cleanSlug === "/") return homePath(lang);
  if (type in routeSegments) return `${listingPath(type as ListingType, lang)}/${cleanSlug}`;
  return `${langPrefix(lang)}/${cleanSlug}`;
}

/** A version of the current page in another language, for the language switcher and hreflang */
export interface Translation {
  lang: Lang;
  href: string;
}

/**
 * The translations of a document, from its `_translations` (see translationsProjection).
 * Leaves out the ones without a URL yet, like a draft without a slug
 */
export function toTranslations(
  docs: ({ _type?: string; language?: string | null; slug?: string | null } | null)[] | null | undefined,
): Translation[] {
  return (docs ?? []).flatMap((doc) => {
    if (!doc?._type) return [];
    const type = stegaClean(doc._type);
    if (type !== "homePage" && !doc.slug) return [];
    return [{ lang: toLang(doc.language), href: docPath(type, doc.slug, doc.language) }];
  });
}

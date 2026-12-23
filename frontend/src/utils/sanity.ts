import { sanityClient } from "sanity:client";
import type { PortableTextBlock } from "@portabletext/types";
import type { Slug } from "@sanity/types";
import groq from "groq";
import { docPathGroq, type Lang } from "./i18n";
import { searchPatterns, searchWords } from "./search";
import type { SampleIds } from "./ui-kit";

const token = import.meta.env.SANITY_API_READ_TOKEN;

// preview=true: drafts, with the hidden data that makes text clickable in Presentation
// preview=false: published content from the CDN (what visitors see)
// Pages pass Astro.locals.preview, set in src/middleware.ts
async function loadQuery<T>(preview: boolean, query: string, params: Record<string, any> = {}): Promise<T> {
  return sanityClient.fetch<T>(query, params, {
    perspective: preview ? "drafts" : "published",
    useCdn: !preview,
    ...(preview ? { token, stega: true } : { stega: false }),
  });
}

// Translated documents (pages, practice areas, news, lawyers, settings) have one document per
// language, linked by the Translations button in the Studio. Queries get the language of the page
// as $lang. Documents saved before translations have no language, and count as English
const inLang = `coalesce(language, "en") == $lang`;

// The Settings in the page's language, or the English ones while they aren't translated
const settingsDoc = `coalesce(
  *[_type == "settings" && language == $lang][0],
  *[_type == "settings" && coalesce(language, "en") == "en"][0]
)`;

// The same document in the other languages, for the language switcher. Includes the document itself
const translationsProjection = `"_translations": *[_type == "translation.metadata" && references(^._id)][0]
  .translations[].value->{ _type, language, "slug": slug.current }`;

// Shared image projection — dereferences asset to include dimensions and LQIP
const imageProjection = `{
  ...,
  "width": asset->metadata.dimensions.width,
  "height": asset->metadata.dimensions.height,
  "lqip": asset->metadata.lqip,
}`;

export async function getPosts(preview: boolean): Promise<Post[]> {
  return loadQuery<Post[]>(
    preview,
    groq`*[_type == "post" && defined(slug.current)] | order(_createdAt desc) {
      ...,
      mainImage ${imageProjection}
    }`,
  );
}

export async function getPost(slug: string, preview: boolean): Promise<Post> {
  return loadQuery<Post>(
    preview,
    groq`*[_type == "post" && slug.current == $slug][0] {
      ...,
      mainImage ${imageProjection},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug },
  );
}

const lawyerCardProjection = `{
  _id,
  language,
  name,
  role,
  "slug": slug.current,
  photo ${imageProjection}
}`;

const practiceAreaCardProjection = `{
  _id,
  language,
  "title": coalesce(shortTitle, title),
  "slug": slug.current,
  "image": select(
    defined(cardImage.asset) => cardImage ${imageProjection},
    mainImage ${imageProjection}
  )
}`;

// Testimonials and case results are listed from the English ones, and each shows its
// translation in the page's language when there is one, or the English one until then.
// So a Spanish page with picked English testimonials shows their Spanish versions
const inPageLanguage = `coalesce(
  *[_type == "translation.metadata" && references(^._id)][0].translations[language == $lang][0].value->,
  @
)`;
const isEnglish = `coalesce(language, "en") == "en"`;

const videoCardProjection = `{ _id, title, "slug": slug.current, youtubeUrl }`;
const videoOrder = `order(order asc, coalesce(publishedAt, _createdAt) desc)`;

/**
 * Video cards by id, in the order of `ids`. For the Load More button of the Video Library widget
 * (src/pages/api/videos.astro). Videos are in English only
 */
export async function getVideoCards(preview: boolean, ids: string[]): Promise<VideoCard[]> {
  const cards = await loadQuery<VideoCard[]>(
    preview,
    groq`*[_type == "video" && _id in $ids && defined(slug.current)] ${videoCardProjection}`,
    { ids },
  );
  const byId = new Map(cards.map((card) => [card._id, card]));
  return ids.map((id) => byId.get(id)).filter((card): card is VideoCard => Boolean(card));
}

/** A video category's page, /video-category/<slug>/ (src/pages/video-category/[slug].astro) */
export interface VideoCategoryPage {
  _id: string;
  title: string;
  slug: string;
  description?: string | null;
  videos: VideoCard[];
  /** The categories with videos, for the Filter Dropdown in the hero */
  categories: { _id: string; title: string; slug: string }[];
  /** From the Videos page: its title and the background and label of its hero, so the Studio sets them */
  videosPage?: {
    title?: string;
    background?: SanityImage | null;
    filterLabel?: string | null;
  } | null;
}

/** A video category with videos, and what its page needs. Null when it has no videos */
export async function getVideoCategoryPage(slug: string, preview: boolean): Promise<VideoCategoryPage | null> {
  return loadQuery<VideoCategoryPage | null>(
    preview,
    groq`*[_type == "videoCategory" && slug.current == $slug]{
      _id,
      title,
      "slug": slug.current,
      description,
      "videos": *[_type == "video" && category._ref == ^._id && defined(slug.current)] | ${videoOrder} ${videoCardProjection},
      "categories": *[_type == "videoCategory" && defined(slug.current) && _id in *[_type == "video" && defined(slug.current)].category._ref]
        | order(title asc) { _id, title, "slug": slug.current },
      "videosPage": *[_type == "page" && slug.current == "videos" && ${isEnglish}][0]{
        title,
        "background": sections[_type == "hero"][0].background ${imageProjection},
        "filterLabel": sections[_type == "hero"][0].intro[_type == "newsFilter"][0].label
      }
    }[count(videos) > 0][0]`,
    { slug },
  );
}

// sourceId is the English testimonial, which Load More asks for to get the next cards
const testimonialCardProjection = `{ "sourceId": _id, ...${inPageLanguage}{ _id, name, title, reviewText } }`;

/**
 * Testimonial cards by the id of their English testimonial, in the page's language and in the
 * order of `ids`. For the Load More button of testimonial grids (src/pages/api/testimonials.astro)
 */
export async function getTestimonialCards(preview: boolean, ids: string[], lang: Lang): Promise<TestimonialCard[]> {
  const cards = await loadQuery<TestimonialCard[]>(
    preview,
    groq`*[_type == "testimonial" && _id in $ids && ${isEnglish}] ${testimonialCardProjection}`,
    { ids, lang },
  );
  const byId = new Map(cards.map((card) => [card.sourceId, card]));
  return ids.map((id) => byId.get(id)).filter((card): card is TestimonialCard => Boolean(card));
}

// sourceId is the case result found by the query, which Load More asks for to get the next cards
const caseResultCardProjection = `{
  "sourceId": _id,
  ...${inPageLanguage}{
    _id,
    title,
    amount,
    resultType,
    shortDescription,
    description,
    "category": caseCategory->title
  }
}`;

/** Case result cards by id, in the page's language and the order of `ids`. For Load More (src/pages/api/case-results.astro) */
export async function getCaseResultCards(preview: boolean, ids: string[], lang: Lang): Promise<CaseResultCard[]> {
  const cards = await loadQuery<CaseResultCard[]>(preview, groq`*[_type == "caseResult" && _id in $ids] ${caseResultCardProjection}`, { ids, lang });
  const byId = new Map(cards.map((card) => [card.sourceId, card]));
  return ids.map((id) => byId.get(id)).filter((card): card is CaseResultCard => Boolean(card));
}

const featuredResultCardProjection = `{
  "sourceId": _id,
  ...${inPageLanguage}{
    _id,
    language,
    title,
    "slug": slug.current,
    "amount": resultAmount,
    caseType,
    shortDescription
  }
}`;

/** Featured Result cards by the id of their news, like getCaseResultCards */
export async function getFeaturedResultCards(preview: boolean, ids: string[], lang: Lang): Promise<FeaturedResultCard[]> {
  const cards = await loadQuery<FeaturedResultCard[]>(preview, groq`*[_type == "news" && _id in $ids] ${featuredResultCardProjection}`, { ids, lang });
  const byId = new Map(cards.map((card) => [card.sourceId, card]));
  return ids.map((id) => byId.get(id)).filter((card): card is FeaturedResultCard => Boolean(card));
}

// The date is the one Sanity saves when the article is created. Older articles keep the
// publish date they were imported with
const newsCardProjection = `{
  _id,
  language,
  title,
  "slug": slug.current,
  "publishedAt": coalesce(publishedAt, _createdAt),
  "category": category->title,
  "categorySlug": category->slug.current,
  "image": mainImage ${imageProjection}
}`;

// Rich text items, resolved for the frontend:
// - a link set to "Phone number from Settings" gets its href and label from the Settings phone,
//   so changing it there updates every link and the number it shows
// - an uploaded video gets its file URL and poster dimensions
// - a Button set to "Phone number from Settings" gets a tel: URL the same way
// - a Case Results Carousel gets its results: the picked ones, or all of them by Order
// - News Cards get the 100 newest, and a News Filter gets the categories that have news
const richTextItemProjection = `
  ...,
  markDefs[] {
    ...,
    _type == "link" && linkType == "phone" => {
      "href": "tel:" + ${settingsDoc}.phone,
      "phone": ${settingsDoc}.phone,
      "phoneLabel": ${settingsDoc}.phoneLabel
    }
  },
  _type == "imageWidget" => {
    image ${imageProjection}
  },
  _type == "badgesWidget" => {
    badges[] ${imageProjection}
  },
  _type == "photoBanner" => {
    photo ${imageProjection}
  },
  _type == "personBanner" => {
    photo ${imageProjection}
  },
  _type == "videoEmbed" => {
    "fileUrl": file.asset->url,
    poster ${imageProjection}
  },
  _type == "buttonWidget" && linkType == "phone" => {
    "url": "tel:" + ${settingsDoc}.phone
  },
  _type == "caseResultsCarousel" => {
    "items": select(
      count(results) > 0 => results[]->${caseResultCardProjection},
      *[_type == "caseResult" && ${isEnglish} && (!defined(^.category) || caseCategory._ref == ^.category._ref)
        && !(_id in coalesce(^.hiddenResults[]._ref, []))]
        | order(order asc) ${caseResultCardProjection}
    )
  },
  _type == "featuredResults" => {
    "items": select(
      count(news) > 0 => news[]->${featuredResultCardProjection},
      *[_type == "news" && ${inLang} && defined(resultAmount) && defined(slug.current)] ${featuredResultCardProjection}
    )
  },
  _type == "newsCards" => {
    "items": *[_type == "news" && ${inLang} && defined(slug.current) && (!defined(^.category) || category._ref == ^.category._ref)]
      | order(coalesce(publishedAt, _createdAt) desc)[0...100] ${newsCardProjection}
  },
  // The Filter Dropdown widget. Filters saved before it could filter videos have no target, and filter news
  _type == "contactForm" => {
    buttonLabel,
    // Shown when the form can't be sent
    "phone": ${settingsDoc}.phone,
    "phoneLabel": ${settingsDoc}.phoneLabel
  },
  _type == "newsFilter" => {
    "target": coalesce(target, "news"),
    "categories": select(
      target == "videos" => *[_type == "videoCategory" && defined(slug.current) && _id in *[_type == "video" && defined(slug.current)].category._ref]
        | order(title asc) { _id, title, "slug": slug.current },
      *[_type == "newsCategory" && defined(slug.current) && _id in *[_type == "news" && ${inLang} && defined(slug.current)].category._ref]
        | order(title asc) { _id, title, "slug": slug.current }
    )
  },
  _type == "lawyerCards" => {
    "items": select(
      count(lawyers) > 0 => lawyers[]->${lawyerCardProjection},
      *[_type == "lawyer" && ${inLang}] | order(order asc) ${lawyerCardProjection}
    )
  },
  _type == "locationCards" => {
    icon ${imageProjection},
    "items": select(
      count(offices) > 0 => offices[]->{ _id, title, phone, street, city, state, zip, mapUrl },
      *[_type == "office"] | order(title asc) { _id, title, phone, street, city, state, zip, mapUrl }
    )
  },
  _type == "practiceAreaCards" => {
    "items": practiceAreas[]->${practiceAreaCardProjection}
  },
  _type == "videoLibrary" => {
    pageSize,
    // The videos of the picked category, or every video
    "videos": select(
      defined(category) => *[_type == "video" && category._ref == ^.category._ref && defined(slug.current)]
        | ${videoOrder} ${videoCardProjection},
      *[_type == "video" && defined(slug.current)] | ${videoOrder} ${videoCardProjection}
    )
  },
  _type == "testimonialCarousel" => {
    layout,
    pageSize,
    "items": select(
      count(testimonials) > 0 => testimonials[]->${testimonialCardProjection},
      // Those of the Client Experience, then (when asked) those with none
      defined(clientExperience) => [
        ...*[_type == "testimonial" && ${isEnglish} && ^.clientExperience._ref in clientExperiences[]._ref]
          | order(_createdAt desc)[0...100] ${testimonialCardProjection},
        ...select(
          includeUntagged == true => *[_type == "testimonial" && ${isEnglish} && !(count(clientExperiences) > 0)]
            | order(_createdAt desc)[0...100] ${testimonialCardProjection},
          []
        )
      ],
      *[_type == "testimonial" && ${isEnglish}] | order(_createdAt desc)[0...100] ${testimonialCardProjection}
    )
  }
`;

// Use as `field[] ${richTextProjection}`. Also resolves the content of Contact Card widgets
const richTextProjection = `{
  ${richTextItemProjection},
  _type == "contactCard" => {
    content[] { ${richTextItemProjection} }
  }
}`;

// Page builder sections. Use as `field[] ${sectionsProjection}`
const sectionsProjection = `{
  ...,
  _type == "caseReview" => {
    "phone": ${settingsDoc}.phone,
    "phoneLabel": ${settingsDoc}.phoneLabel
  },
  _type == "caseResults" => {
    "items": select(
      count(results) > 0 => results[]->${caseResultCardProjection},
      *[_type == "caseResult" && ${isEnglish} && defined(amount)] | order(order asc)[0...3] ${caseResultCardProjection}
    )
  },
  _type == "recentNews" => {
    "items": select(
      count(news) > 0 => news[]->${newsCardProjection},
      *[_type == "news" && ${inLang} && defined(slug.current)] | order(coalesce(publishedAt, _createdAt) desc)[0...3] ${newsCardProjection}
    )
  },
  _type == "hero" => {
    intro[] ${richTextProjection},
    background ${imageProjection},
    media {
      ...,
      photo ${imageProjection}
    },
    "badges": select(badges == true => ${settingsDoc}.badges[] ${imageProjection}),
    "videoCategories": select(extra == "videoCategories" => *[_type == "videoCategory"] | order(title asc) { _id, title }),
    // The Form variant: the phone from Settings, shown when the form can't be sent
    "formPhone": select(variant == "form" => ${settingsDoc}{ phone, phoneLabel })
  },
  _type == "twoColumn" => {
    leftcolumn[] ${richTextProjection},
    rightColumn[] ${richTextProjection}
  },
  _type == "oneColumn" => {
    content[] ${richTextProjection}
  },
  _type == "banner" => {
    icon ${imageProjection},
    image ${imageProjection},
    mobileImage ${imageProjection},
    "phone": select(showPhone == true => ${settingsDoc}.phone),
    "phoneLabel": select(showPhone == true => ${settingsDoc}.phoneLabel)
  }
}`;

// Shared projection for page-builder documents (page and homePage)
const pageProjection = `{
  ...,
  ${translationsProjection},
  sections[] ${sectionsProjection},
  seo {
    ...,
    ogImage ${imageProjection}
  }
}`;

export async function getPage(slug: string, lang: Lang, preview: boolean): Promise<Page | null> {
  return loadQuery<Page | null>(
    preview,
    groq`*[_type == "page" && slug.current == $slug && ${inLang}][0] ${pageProjection}`,
    { slug, lang },
  );
}

// The form of the home page in the page's language, or of the English one
const homeCaseReview = `coalesce(
  *[_type == "homePage" && language == $lang][0].sections[_type == "caseReview"][0],
  *[_type == "homePage" && coalesce(language, "en") == "en"][0].sections[_type == "caseReview"][0]
) {
  ...,
  "phone": ${settingsDoc}.phone,
  "phoneLabel": ${settingsDoc}.phoneLabel
}`;

// A lawyer's page. Testimonials are the picked ones, or the newest when none are picked, and
// the case review form is the one from the home page, so it's only edited in one place
export async function getLawyer(slug: string, lang: Lang, preview: boolean): Promise<Lawyer | null> {
  return loadQuery<Lawyer | null>(
    preview,
    groq`*[_type == "lawyer" && slug.current == $slug && ${inLang}][0] {
      ...,
      ${translationsProjection},
      "slug": slug.current,
      photo ${imageProjection},
      bio[] ${richTextProjection},
      office->{ _id, title, street, city, state, zip },
      "practiceAreas": practiceAreas[]->{ _id, language, "title": coalesce(shortTitle, title), "slug": slug.current },
      "testimonials": select(
        count(testimonials) > 0 => testimonials[]->${testimonialCardProjection},
        *[_type == "testimonial" && ${isEnglish}] | order(_createdAt desc)[0...6] ${testimonialCardProjection}
      ),
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug, lang },
  );
}

// A practice area's page. The case review form is the one from the home page
export async function getPracticeArea(slug: string, lang: Lang, preview: boolean): Promise<PracticeArea | null> {
  return loadQuery<PracticeArea | null>(
    preview,
    groq`*[_type == "practiceArea" && slug.current == $slug && ${inLang}][0] {
      _id,
      _type,
      ${translationsProjection},
      title,
      intro[] ${richTextProjection},
      mainImage ${imageProjection},
      parent->{ language, "title": coalesce(shortTitle, title), "slug": slug.current },
      "reviewedBy": coalesce(
        reviewedBy->{ language, name, "slug": slug.current },
        ${settingsDoc}.defaultReviewer->{ language, name, "slug": slug.current }
      ),
      _updatedAt,
      body[] ${richTextProjection},
      extraSections[] ${sectionsProjection},
      office->{ _id, title, street, city, state, zip, mapUrl },
      "relatedPracticeAreas": relatedPracticeAreas[]->{ _id, language, title, "slug": slug.current },
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug, lang },
  );
}

// A news article's page, with the 3 newest other articles. The case review form is the one from
// the home page
export async function getNews(slug: string, lang: Lang, preview: boolean): Promise<News | null> {
  return loadQuery<News | null>(
    preview,
    groq`*[_type == "news" && slug.current == $slug && ${inLang}][0] {
      _id,
      _type,
      ${translationsProjection},
      _updatedAt,
      title,
      "publishedAt": coalesce(publishedAt, _createdAt),
      category->{ title, "slug": slug.current },
      mainImage ${imageProjection},
      body[] ${richTextProjection},
      "socialLinks": ${settingsDoc}.socialLinks,
      "recentPosts": *[_type == "news" && ${inLang} && defined(slug.current) && slug.current != $slug]
        | order(coalesce(publishedAt, _createdAt) desc)[0...3] ${newsCardProjection},
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug, lang },
  );
}

// The home page of a language. The English one has the fixed ID "homePage", the others are
// its translations
export async function getHomePage(lang: Lang, preview: boolean): Promise<HomePage | null> {
  return loadQuery<HomePage | null>(
    preview,
    groq`coalesce(
      *[_id == "homePage" && ${inLang}][0],
      *[_type == "homePage" && ${inLang}][0]
    ) ${pageProjection}`,
    { lang },
  );
}

// Video cards: the title and the link, the cover comes from YouTube
// A video's page at /videos/<slug>. Videos are in English only. The case review form is the one
// from the home page
export async function getVideo(slug: string, lang: Lang, preview: boolean): Promise<Video | null> {
  return loadQuery<Video | null>(
    preview,
    groq`*[_type == "video" && slug.current == $slug][0] {
      _id,
      _type,
      _updatedAt,
      title,
      "slug": slug.current,
      source,
      youtubeUrl,
      "fileUrl": file.asset->url,
      poster ${imageProjection},
      "publishedAt": coalesce(publishedAt, _createdAt),
      category->{ title, "slug": slug.current },
      body[] ${richTextProjection},
      "relatedVideos": relatedVideos[]->${videoCardProjection},
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug, lang },
  );
}

// For /ui-kit: a few real documents for the widgets that show picked ones
// The UI kit is in English
export async function getSampleIds(preview: boolean): Promise<SampleIds> {
  return loadQuery<SampleIds>(
    preview,
    groq`{
      "practiceAreas": *[_type == "practiceArea" && ${inLang}] | order(title asc)[0...4]._id,
      "lawyers": *[_type == "lawyer" && ${inLang}] | order(order asc)[0...8]._id,
      "testimonials": *[_type == "testimonial" && ${isEnglish}] | order(_createdAt desc)[0...6]._id
    }`,
    { lang: "en" },
  );
}

// For /ui-kit: runs sample sections through the same query as a page
export async function getSampleSections(sections: object[], preview: boolean): Promise<Section[]> {
  return loadQuery<Section[]>(preview, groq`$sections[] ${sectionsProjection}`, { sections, lang: "en" });
}

// Menu links. A picked document becomes its current URL, the same as docPath (/about, /es/about,
// /news/x, /videos/x),
// and is empty when the page isn't published or the item has no link (only a dropdown)
const navigationLinkFields = `
  _key,
  title,
  "url": select(
    linkType == "none" => null,
    linkType == "page" => ${docPathGroq("page")},
    url
  )
`;

// Site-wide header and footer data from the Settings of the page's language
export async function getSettings(lang: Lang, preview: boolean): Promise<Settings | null> {
  return loadQuery<Settings | null>(
    preview,
    groq`${settingsDoc} {
      siteTitle,
      logo ${imageProjection},
      phone,
      phoneLabel,
      headerTagline,
      headerSearch,
      searchHeading,
      searchPlaceholder,
      searchLinksHeading,
      searchLinks[] { ${navigationLinkFields} },
      navigation[] { ${navigationLinkFields}, children[] { ${navigationLinkFields} } },
      headerExtraLink { ${navigationLinkFields} },
      footerLogo ${imageProjection},
      footerPhoneLabel,
      socialLinks,
      footerNavigation[] { ${navigationLinkFields} },
      "footerOffices": footerOffices[]->{ _id, title, street, city, state, zip, mapUrl },
      footerDisclaimerTitle,
      footerDisclaimer,
      footerCopyright,
      footerLegalLinks[] { ${navigationLinkFields} }
    }`,
    { lang },
  );
}

export interface NavigationLink {
  _key?: string;
  title?: string;
  url?: string;
}

export interface NavigationItem extends NavigationLink {
  /** Links shown in a dropdown under this item */
  children?: NavigationLink[] | null;
}

/** A document in one language, from `_translations`. See toTranslations in i18n.ts */
export interface TranslationRef {
  _type?: string;
  language?: string | null;
  slug?: string | null;
}

/** A linked document in its own language. Empty for documents saved before translations */
interface InLanguage {
  language?: string | null;
}

export interface Settings {
  siteTitle?: string;
  logo?: SanityImage;
  phone?: string;
  phoneLabel?: string;
  headerTagline?: string;
  headerSearch?: boolean;
  searchHeading?: string;
  searchPlaceholder?: string;
  searchLinksHeading?: string;
  /** Boxes under the search results */
  searchLinks?: NavigationLink[] | null;
  navigation?: NavigationItem[] | null;
  headerExtraLink?: NavigationItem | null;
  footerLogo?: SanityImage | null;
  footerPhoneLabel?: string;
  socialLinks?: SocialLink[] | null;
  footerNavigation?: NavigationLink[] | null;
  /** Deleted offices come back as null */
  footerOffices?: (Office | null)[] | null;
  footerDisclaimerTitle?: string;
  footerDisclaimer?: string;
  footerCopyright?: string;
  footerLegalLinks?: NavigationLink[] | null;
}

export interface SocialLink {
  _key: string;
  platform?: "facebook" | "instagram" | "linkedin" | "youtube";
  url?: string;
}

export interface Office {
  _id: string;
  title?: string;
  /** Digits only */
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  mapUrl?: string;
}

/** "No Win No Fee" call-to-action widget from rich text */
export interface NoWinNoFeeWidget {
  _type: "noWinNoFee";
  _key: string;
  heading?: string;
  text?: string;
  buttonLabel?: string;
  buttonUrl?: string;
}

export interface SanityImage {
  _type: "image";
  asset?: { _ref: string; _type: "reference" };
  hotspot?: { x: number; y: number; height: number; width: number };
  crop?: { top: number; bottom: number; left: number; right: number };
  alt?: string;
  /** Original image width in pixels, from asset metadata */
  width: number;
  /** Original image height in pixels, from asset metadata */
  height: number;
  /** Low-quality image placeholder (base64 data URL) */
  lqip?: string;
}

export interface Seo {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: SanityImage;
}

export interface Post {
  _id: string;
  _type: "post";
  _createdAt: string;
  title?: string;
  slug: Slug;
  excerpt?: string;
  mainImage?: SanityImage;
  body: PortableTextBlock[];
  seo?: Seo;
}

export interface HeroSection {
  _type: "hero";
  _key: string;
  variant?: "feature" | "standard" | "centered" | "fade" | "form";
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  intro?: RichTextValue | null;
  background?: SanityImage;
  media?: {
    type?: "none" | "photo" | "video";
    photo?: SanityImage;
    videoUrl?: string;
  };
  extra?: "none" | "button" | "rating" | "form" | "videoCategories";
  /** An on/off switch in the schema. The query replaces it with the badges
   * from Site Settings when on, and null when off */
  badges?: (SanityImage & { _key: string; url?: string })[] | null;
  /** Only fetched when `extra` is "videoCategories" */
  videoCategories?: { _id: string; title?: string }[] | null;
  /** Only fetched for the Form variant: the phone from Settings, shown when the form can't be sent */
  formPhone?: { phone?: string | null; phoneLabel?: string | null } | null;
}

/** Section types that don't have a frontend component yet */
export interface BannerSection {
  _type: "banner";
  _key: string;
  variant?: "light" | "dark" | "promo" | "royal";
  heading?: string;
  text?: string;
  icon?: SanityImage;
  showPhone?: boolean;
  /** The phone number from Site Settings when "Show Phone" is on, otherwise null */
  phone?: string | null;
  phoneLabel?: string | null;
  /** Promo only, like the button */
  image?: SanityImage;
  /** Used on phones instead of image */
  mobileImage?: SanityImage;
  buttonLabel?: string;
  buttonUrl?: string;
}

export interface VideoEmbedWidget {
  _type: "videoEmbed";
  _key: string;
  source?: "youtube" | "vimeo" | "hosted";
  url?: string;
  /** URL of the uploaded file, when source is "hosted" */
  fileUrl?: string | null;
  poster?: SanityImage | null;
}

export interface ContactCardWidget {
  _type: "contactCard";
  _key: string;
  heading?: string;
  content?: RichTextValue | null;
}

export interface PhotoBannerWidget {
  _type: "photoBanner";
  _key: string;
  heading?: string;
  text?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  photo?: SanityImage | null;
}

export interface ImageWidget {
  _type: "imageWidget";
  _key: string;
  image?: SanityImage | null;
  alt?: string;
  size?: "small" | "medium" | "full";
  url?: string;
}

export interface BadgesWidget {
  _type: "badgesWidget";
  _key: string;
  badges?: (SanityImage & { _key: string; url?: string })[] | null;
}

export interface BreadcrumbsWidget {
  _type: "breadcrumbsWidget";
  _key: string;
  /** Pages between Home and the current page */
  links?: (NavigationLink & { _key: string })[] | null;
  /** Replaces the page title */
  currentTitle?: string;
}

export interface PersonBannerWidget {
  _type: "personBanner";
  _key: string;
  photo?: SanityImage | null;
  label?: string;
  name?: string;
  buttonLabel?: string;
  buttonUrl?: string;
}

export interface ButtonWidget {
  _type: "buttonWidget";
  _key: string;
  label?: string;
  linkType?: "url" | "phone";
  /** For "Phone number from Settings", the query fills in a tel: URL */
  url?: string;
  variant?: "light" | "dark";
  /** "auto" follows the alignment of the section around it, "full" stretches the button */
  align?: "auto" | "left" | "center" | "right" | "full";
}

export interface DividerWidget {
  _type: "dividerWidget";
  _key: string;
  /** 1 to 3 lines */
  lines?: number;
}

export interface CaseResultCard {
  _id: string;
  /** The case result the query found; the same as _id unless this is its translation */
  sourceId?: string;
  title?: string;
  /** Full dollar amount, like 2250000 */
  amount?: number;
  resultType?: "settlement" | "verdict" | "award";
  shortDescription?: string;
  description?: string;
  /** The title of its category, like "Slip and Fall" */
  category?: string | null;
}

/** A news article about a case, for the Featured Results widget */
export interface FeaturedResultCard extends InLanguage {
  _id: string;
  sourceId?: string;
  title?: string;
  slug?: string;
  /** As written in the Studio: "$20M" or "Full Policy" */
  amount?: string | null;
  caseType?: string | null;
  shortDescription?: string | null;
}

export interface FeaturedResultsWidget {
  _type: "featuredResults";
  _key: string;
  /** The cards shown before Load More. 3 when not set */
  pageSize?: number | null;
  /** The picked news, in their order. When none are picked (no `news`): all news with an amount, in no order */
  news?: unknown[] | null;
  items?: (FeaturedResultCard | null)[] | null;
}

export interface CaseResultsCarouselWidget {
  _type: "caseResultsCarousel";
  _key: string;
  /** Carousel when not set */
  layout?: "carousel" | "grid" | null;
  /** Grid only: the cards shown before Load More. 9 when not set */
  pageSize?: number | null;
  variant?: "feature" | "standard";
  /** The picked results, or all results by Order when none are picked */
  items?: (CaseResultCard | null)[] | null;
}

export interface LawyerCard extends InLanguage {
  _id: string;
  name?: string;
  role?: string;
  slug?: string;
  photo?: SanityImage | null;
}

/** A lawyer's own page */
export interface Lawyer extends LawyerCard {
  _type: "lawyer";
  bio?: RichTextValue | null;
  education?: string[];
  barAdmissions?: string[];
  languages?: string[];
  speakingEvents?: string[];
  publications?: string[];
  office?: Office | null;
  phone?: string;
  phoneExtension?: string;
  fax?: string;
  email?: string;
  practiceAreas?: ({ _id: string; title?: string; slug?: string } & InLanguage | null)[] | null;
  testimonials?: (TestimonialCard | null)[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
  _translations?: (TranslationRef | null)[] | null;
}

/** A practice area's own page */
export interface PracticeArea {
  _id: string;
  _type: "practiceArea";
  title?: string;
  intro?: RichTextValue | null;
  mainImage?: SanityImage | null;
  parent?: ({ title?: string; slug?: string } & InLanguage) | null;
  /** The picked lawyer, or the Default Reviewer from Settings */
  reviewedBy?: ({ name?: string; slug?: string } & InLanguage) | null;
  _updatedAt: string;
  body?: RichTextValue | null;
  /** Limited in the Studio to One Column, Two Column, Case Results and Recent News */
  extraSections?: Section[] | null;
  office?: Office | null;
  /** Deleted practice areas come back as null */
  relatedPracticeAreas?: ({ _id: string; title?: string; slug?: string } & InLanguage | null)[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
  _translations?: (TranslationRef | null)[] | null;
}

/** A news article's own page */
export interface News {
  _id: string;
  _type: "news";
  _updatedAt: string;
  title?: string;
  publishedAt?: string;
  category?: { title?: string; slug?: string } | null;
  mainImage?: SanityImage | null;
  body?: RichTextValue | null;
  /** From Settings */
  socialLinks?: SocialLink[] | null;
  /** The 3 newest other articles */
  recentPosts?: NewsCard[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
  _translations?: (TranslationRef | null)[] | null;
}

export interface LawyerCardsWidget {
  _type: "lawyerCards";
  _key: string;
  /** Widgets saved before this option existed have none, and show the carousel */
  layout?: "carousel" | "grid";
  /** The picked lawyers, or all lawyers by Order when none are picked */
  items?: (LawyerCard | null)[] | null;
}

export interface LocationCardsWidget {
  _type: "locationCards";
  _key: string;
  /** The picked offices, or all offices by name when none are picked */
  items?: (Office | null)[] | null;
  /** The navy card after the offices, hidden without text */
  icon?: SanityImage | null;
  text?: string;
  buttonLabel?: string;
  buttonUrl?: string;
}

export interface PracticeAreaCard extends InLanguage {
  _id: string;
  /** The Short Title, or the Title when there is none */
  title: string;
  slug: string;
  /** The Card Image, or the Main image when there is none */
  image?: SanityImage | null;
}

export interface PracticeAreaCardsWidget {
  _type: "practiceAreaCards";
  _key: string;
  /** Widgets saved before this option existed have none, and show cards */
  layout?: "cards" | "list";
  /** Cards per row on desktop, 3 when empty */
  columns?: 2 | 3 | 4;
  items?: (PracticeAreaCard | null)[] | null;
}

export interface GoogleReviewsWidget {
  _type: "googleReviews";
  _key: string;
  textBefore?: string;
  textAfter?: string;
}

export interface TestimonialCard {
  _id: string;
  /** The English testimonial; the same as _id unless this is its translation */
  sourceId?: string;
  name?: string;
  /** A short headline above the review */
  title?: string;
  reviewText?: string;
}

export interface TestimonialCarouselWidget {
  _type: "testimonialCarousel";
  _key: string;
  /** Carousel when not set */
  layout?: "carousel" | "grid" | null;
  /** Grid only: the cards shown before Load More. 9 when not set */
  pageSize?: number | null;
  /**
   * The picked testimonials. When none are picked: those of the Client Experience (then the
   * untagged ones when the widget asks for them), or all of them, newest first
   */
  items?: (TestimonialCard | null)[] | null;
}

export interface NewsCardsWidget {
  _type: "newsCards";
  _key: string;
  /** All news, or the news of the picked category, newest first */
  items?: NewsCard[] | null;
}

/** The Filter Dropdown widget (still "newsFilter" in the schema, from when it only filtered news) */
export interface NewsFilterWidget {
  _type: "newsFilter";
  _key: string;
  /** The list it filters on the page: News Cards or the Video Library */
  target: "news" | "videos";
  label?: string;
  /** The categories that have news, or videos */
  categories?: { _id: string; title?: string; slug: string }[] | null;
}

export interface VideoCard {
  _id: string;
  title?: string;
  slug?: string;
  youtubeUrl?: string;
}

/** A video's own page */
export interface Video {
  _id: string;
  _type: "video";
  _updatedAt: string;
  title?: string;
  slug: string;
  source?: "youtube" | "upload";
  youtubeUrl?: string;
  /** URL of the uploaded file, when source is "upload" */
  fileUrl?: string | null;
  poster?: SanityImage | null;
  publishedAt?: string;
  category?: { title?: string; slug?: string } | null;
  body?: RichTextValue | null;
  /** Deleted videos come back as null */
  relatedVideos?: (VideoCard | null)[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
}

export interface VideoLibraryWidget {
  _type: "videoLibrary";
  _key: string;
  /** The videos shown before Load More. 9 when not set */
  pageSize?: number | null;
  /** The videos of the picked category, or every video */
  videos?: VideoCard[] | null;
  /** Not in the schema: the heading level of the cards, set by templates. h3 when not set,
   * below the heading an editor puts above the widget */
  cardHeading?: "h2" | "h3";
}

/** The Contact Form widget: the Case Review form, to put in any text */
export interface ContactFormWidget {
  _type: "contactForm";
  _key: string;
  buttonLabel?: string | null;
  /** From Settings, shown when the form can't be sent */
  phone?: string | null;
  phoneLabel?: string | null;
}

/** Rich text from blockContent or columnContent: text blocks and widgets */
export type RichTextValue = (
  | PortableTextBlock
  | ImageWidget
  | BadgesWidget
  | BreadcrumbsWidget
  | PersonBannerWidget
  | VideoEmbedWidget
  | NoWinNoFeeWidget
  | ButtonWidget
  | DividerWidget
  | CaseResultsCarouselWidget
  | FeaturedResultsWidget
  | LawyerCardsWidget
  | NewsCardsWidget
  | NewsFilterWidget
  | ContactFormWidget
  | LocationCardsWidget
  | ContactCardWidget
  | PhotoBannerWidget
  | PracticeAreaCardsWidget
  | GoogleReviewsWidget
  | TestimonialCarouselWidget
  | VideoLibraryWidget
)[];

export interface TwoColumnSection {
  _type: "twoColumn";
  _key: string;
  width?: "full" | "box";
  variant?: "feature" | "standard" | "dark";
  /** Section name, used as its accessible label */
  name?: string;
  leftcolumn?: RichTextValue | null;
  rightColumn?: RichTextValue | null;
}

export interface NewsCard extends InLanguage {
  _id: string;
  title: string;
  slug: string;
  publishedAt?: string;
  category?: string;
  categorySlug?: string;
  image?: SanityImage | null;
}

export interface CaseResultsSection {
  _type: "caseResults";
  _key: string;
  buttonLabel?: string;
  buttonUrl?: string;
  /** The picked results, or the first 3 by Order when none are picked */
  items?: (CaseResultCard | null)[] | null;
}

export interface RecentNewsSection {
  _type: "recentNews";
  _key: string;
  variant?: "feature" | "standard" | "dark";
  eyebrow?: string;
  heading?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  /** The picked news, or the 3 newest when none are picked */
  items?: (NewsCard | null)[] | null;
}

export interface CaseReviewSection {
  _type: "caseReview";
  _key: string;
  /** Only for the Studio. The text of the form is in the code */
  name?: string;
  /** From Settings, shown when the form can't be sent */
  phone?: string | null;
  phoneLabel?: string | null;
}

export interface DividerSection {
  _type: "dividerSection";
  _key: string;
  /** 1 to 3 lines */
  lines?: number;
  variant?: "feature" | "standard";
  width?: "full" | "box";
}

export interface BreadcrumbsSection extends Omit<BreadcrumbsWidget, "_type"> {
  _type: "breadcrumbsSection";
  variant?: "feature" | "standard" | "dark";
}

export interface OneColumnSection {
  _type: "oneColumn";
  _key: string;
  width?: "full" | "box";
  align?: "left" | "center" | "right";
  variant?: "feature" | "standard" | "dark" | "darkFramed";
  /** Section name, used as its accessible label */
  name?: string;
  content?: RichTextValue | null;
}

/** The sections of the page builder */
export type Section =
  | HeroSection
  | BannerSection
  | BreadcrumbsSection
  | OneColumnSection
  | TwoColumnSection
  | DividerSection
  | RecentNewsSection
  | CaseResultsSection
  | CaseReviewSection;

export interface Page {
  _id: string;
  _type: "page";
  title?: string;
  slug: Slug;
  sections?: Section[];
  seo?: Seo;
  _translations?: (TranslationRef | null)[] | null;
}

export interface HomePage {
  _id: string;
  _type: "homePage";
  title?: string;
  sections?: Section[];
  seo?: Seo;
  _translations?: (TranslationRef | null)[] | null;
}

export type SearchType = "practiceArea" | "page" | "lawyer" | "news" | "caseResult" | "video";

export interface SearchResult extends InLanguage {
  _id: string;
  _type: SearchType;
  title: string;
  slug?: string | null;
  publishedAt?: string | null;
  /** Texts for the summary, the best one first. Some can be empty */
  texts: (string | null)[];
}

export interface SearchResults {
  total: number;
  /** The page of results shown: the last one when a later one was asked for */
  page: number;
  items: SearchResult[];
}

// Every text of a document a visitor can read, and its titles alone
const searchTitles = `[title, shortTitle, name, resultAmount]`;
const searchTexts = `[
  title, shortTitle, name, role, resultAmount, caseType, shortDescription, description, caseCategory->title, category->title,
  pt::text(intro), pt::text(body), pt::text(body[].content[]), pt::text(bio),
  pt::text(sections[].intro[]), pt::text(sections[].content[]), pt::text(sections[].content[].content[]),
  pt::text(sections[].leftcolumn[]), pt::text(sections[].rightColumn[]), pt::text(sections[].rightColumn[].content[])
]`;

/**
 * The pages, practice areas, attorneys, news, case results and videos with every word of a search, or
 * with any of them when none has them all. Those with the words in their title come first.
 * Videos are in English only
 */
export async function searchSite(preview: boolean, query: string, lang: Lang, page: number, pageSize: number): Promise<SearchResults> {
  const words = searchWords(query);
  const params: Record<string, unknown> = { lang };
  const matches = (field: string) =>
    words.map((word, index) => {
      const conditions = searchPatterns(word, lang).map((pattern, spelling) => {
        params[`w${index}_${spelling}`] = pattern;
        return `${field} match $w${index}_${spelling}`;
      });
      return `(${conditions.join(" || ")})`;
    });
  const inTexts = matches(searchTexts);
  const points = (conditions: string[], value: number) => conditions.map((condition) => `select(${condition} => ${value}, 0)`);
  // Case results made only of an amount, for the Home Page, repeat another one
  const searchable = `(
    (_type in ["page", "practiceArea", "lawyer", "news", "video"] && defined(slug.current) && coalesce(seo.noIndex, false) != true)
    || (_type == "caseResult" && !(title match "$*" && length(title) < 8))
  ) && ${inLang}`;

  // With every word in all the results, only the titles make a difference in the order
  const run = async (every: boolean, shown = page): Promise<SearchResults> => {
    const joined = inTexts.join(every ? " && " : " || ");
    const score = [...points(matches(searchTitles), 10), ...(every ? [] : points(inTexts, 1))].join(" + ");
    const results = await loadQuery<Omit<SearchResults, "page">>(
      preview,
      groq`{
        "total": count(*[${searchable} && (${joined})]),
        "items": *[${searchable} && (${joined})] {
          _id,
          _type,
          language,
          "title": coalesce(name, title),
          "slug": slug.current,
          "publishedAt": select(_type == "news" => coalesce(publishedAt, _createdAt)),
          "texts": [
            shortDescription,
            description,
            pt::text(intro),
            seo.metaDescription,
            pt::text(bio),
            pt::text(body),
            pt::text(sections[].intro[]),
            pt::text(sections[].content[])
          ],
          "score": ${score},
          "place": select(_type == "practiceArea" => 0, _type == "page" => 1, _type == "lawyer" => 2, _type == "news" => 3, _type == "caseResult" => 4, 5)
        } | order(score desc, place asc, length(slug) asc, title asc) [$from...$to]
      }`,
      { ...params, from: (shown - 1) * pageSize, to: shown * pageSize },
    );
    const last = Math.max(1, Math.ceil(results.total / pageSize));
    return shown > last ? run(every, last) : { ...results, page: shown };
  };

  if (!words.length) return { total: 0, page: 1, items: [] };
  const results = await run(true);
  return results.total || words.length === 1 ? results : run(false);
}

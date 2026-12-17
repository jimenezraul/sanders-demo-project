import { sanityClient } from "sanity:client";
import type { PortableTextBlock } from "@portabletext/types";
import type { Slug } from "@sanity/types";
import groq from "groq";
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
  name,
  role,
  "slug": slug.current,
  photo ${imageProjection}
}`;

const practiceAreaCardProjection = `{
  _id,
  "title": coalesce(shortTitle, title),
  "slug": slug.current,
  "image": select(
    defined(cardImage.asset) => cardImage ${imageProjection},
    mainImage ${imageProjection}
  )
}`;

const testimonialCardProjection = `{ _id, name, title, reviewText }`;

const caseResultCardProjection = `{
  _id,
  title,
  amount,
  resultType,
  shortDescription,
  description
}`;

// The date is the one Sanity saves when the article is created. Older articles keep the
// publish date they were imported with
const newsCardProjection = `{
  _id,
  title,
  "slug": slug.current,
  "publishedAt": coalesce(publishedAt, _createdAt),
  "category": category->title,
  "categorySlug": category->slug.current,
  "image": mainImage ${imageProjection}
}`;

// Rich text items, resolved for the frontend:
// - a link set to "Phone number from Settings" gets its href from the Settings phone,
//   so changing it there updates every link
// - an uploaded video gets its file URL and poster dimensions
// - a Button set to "Phone number from Settings" gets a tel: URL the same way
// - a Case Results Carousel gets its results: the picked ones, or all of them by Order
// - News Cards get the 100 newest, and a News Filter gets the categories that have news
const richTextItemProjection = `
  ...,
  markDefs[] {
    ...,
    _type == "link" && linkType == "phone" => {
      "href": "tel:" + *[_type == "settings"][0].phone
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
    "url": "tel:" + *[_type == "settings"][0].phone
  },
  _type == "caseResultsCarousel" => {
    "items": select(
      count(results) > 0 => results[]->${caseResultCardProjection},
      *[_type == "caseResult" && (!defined(^.category) || caseCategory._ref == ^.category._ref)]
        | order(order asc)[0...24] ${caseResultCardProjection}
    )
  },
  _type == "newsCards" => {
    "items": *[_type == "news" && defined(slug.current) && (!defined(^.category) || category._ref == ^.category._ref)]
      | order(coalesce(publishedAt, _createdAt) desc)[0...100] ${newsCardProjection}
  },
  _type == "newsFilter" => {
    "categories": *[_type == "newsCategory" && defined(slug.current) && _id in *[_type == "news" && defined(slug.current)].category._ref]
      | order(title asc) { _id, title, "slug": slug.current }
  },
  _type == "lawyerCards" => {
    "items": select(
      count(lawyers) > 0 => lawyers[]->${lawyerCardProjection},
      *[_type == "lawyer"] | order(order asc) ${lawyerCardProjection}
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
  _type == "testimonialCarousel" => {
    "items": select(
      count(testimonials) > 0 => testimonials[]->${testimonialCardProjection},
      *[_type == "testimonial"] | order(_createdAt desc)[0...100] ${testimonialCardProjection}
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
    "phone": *[_type == "settings"][0].phone,
    "phoneLabel": *[_type == "settings"][0].phoneLabel
  },
  _type == "caseResults" => {
    "items": select(
      count(results) > 0 => results[]->${caseResultCardProjection},
      *[_type == "caseResult" && defined(amount)] | order(order asc)[0...3] ${caseResultCardProjection}
    )
  },
  _type == "recentNews" => {
    "items": select(
      count(news) > 0 => news[]->${newsCardProjection},
      *[_type == "news"] | order(coalesce(publishedAt, _createdAt) desc)[0...3] ${newsCardProjection}
    )
  },
  _type == "hero" => {
    intro[] ${richTextProjection},
    background ${imageProjection},
    media {
      ...,
      photo ${imageProjection}
    },
    "badges": select(badges == true => *[_type == "settings"][0].badges[] ${imageProjection}),
    "videoCategories": select(extra == "videoCategories" => *[_type == "videoCategory"] | order(title asc) { _id, title })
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
    "phone": select(showPhone == true => *[_type == "settings"][0].phone)
  }
}`;

// Shared projection for page-builder documents (page and homePage)
const pageProjection = `{
  ...,
  sections[] ${sectionsProjection},
  seo {
    ...,
    ogImage ${imageProjection}
  }
}`;

export async function getPage(slug: string, preview: boolean): Promise<Page | null> {
  return loadQuery<Page | null>(
    preview,
    groq`*[_type == "page" && slug.current == $slug][0] ${pageProjection}`,
    { slug },
  );
}

const homeCaseReview = `*[_id == "homePage"][0].sections[_type == "caseReview"][0] {
  ...,
  "phone": *[_type == "settings"][0].phone,
  "phoneLabel": *[_type == "settings"][0].phoneLabel
}`;

// A lawyer's page. Testimonials are the picked ones, or the newest when none are picked, and
// the case review form is the one from the home page, so it's only edited in one place
export async function getLawyer(slug: string, preview: boolean): Promise<Lawyer | null> {
  return loadQuery<Lawyer | null>(
    preview,
    groq`*[_type == "lawyer" && slug.current == $slug][0] {
      ...,
      "slug": slug.current,
      photo ${imageProjection},
      bio[] ${richTextProjection},
      office->{ _id, title, street, city, state, zip },
      "practiceAreas": practiceAreas[]->{ _id, "title": coalesce(shortTitle, title), "slug": slug.current },
      "testimonials": select(
        count(testimonials) > 0 => testimonials[]->${testimonialCardProjection},
        *[_type == "testimonial"] | order(_createdAt desc)[0...6] ${testimonialCardProjection}
      ),
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug },
  );
}

// A practice area's page. The case review form is the one from the home page
export async function getPracticeArea(slug: string, preview: boolean): Promise<PracticeArea | null> {
  return loadQuery<PracticeArea | null>(
    preview,
    groq`*[_type == "practiceArea" && slug.current == $slug][0] {
      _id,
      _type,
      title,
      intro[] ${richTextProjection},
      mainImage ${imageProjection},
      parent->{ "title": coalesce(shortTitle, title), "slug": slug.current },
      "reviewedBy": coalesce(
        reviewedBy->{ name, "slug": slug.current },
        *[_type == "settings"][0].defaultReviewer->{ name, "slug": slug.current }
      ),
      _updatedAt,
      body[] ${richTextProjection},
      extraSections[] ${sectionsProjection},
      office->{ _id, title, street, city, state, zip, mapUrl },
      "relatedPracticeAreas": relatedPracticeAreas[]->{ _id, title, "slug": slug.current },
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug },
  );
}

// A news article's page, with the 3 newest other articles. The case review form is the one from
// the home page
export async function getNews(slug: string, preview: boolean): Promise<News | null> {
  return loadQuery<News | null>(
    preview,
    groq`*[_type == "news" && slug.current == $slug][0] {
      _id,
      _type,
      _updatedAt,
      title,
      "publishedAt": coalesce(publishedAt, _createdAt),
      category->{ title, "slug": slug.current },
      mainImage ${imageProjection},
      body[] ${richTextProjection},
      "socialLinks": *[_type == "settings"][0].socialLinks,
      "recentPosts": *[_type == "news" && defined(slug.current) && slug.current != $slug]
        | order(coalesce(publishedAt, _createdAt) desc)[0...3] ${newsCardProjection},
      "caseReview": ${homeCaseReview},
      seo {
        ...,
        ogImage ${imageProjection}
      }
    }`,
    { slug },
  );
}

// The home page is a singleton document with the fixed ID "homePage"
export async function getHomePage(preview: boolean): Promise<HomePage | null> {
  return loadQuery<HomePage | null>(
    preview,
    groq`*[_type == "homePage" && _id == "homePage"][0] ${pageProjection}`,
  );
}

// For /ui-kit: a few real documents for the widgets that show picked ones
export async function getSampleIds(preview: boolean): Promise<SampleIds> {
  return loadQuery<SampleIds>(
    preview,
    groq`{
      "practiceAreas": *[_type == "practiceArea"] | order(title asc)[0...4]._id,
      "lawyers": *[_type == "lawyer"] | order(order asc)[0...8]._id,
      "testimonials": *[_type == "testimonial"] | order(_createdAt desc)[0...6]._id
    }`,
  );
}

// For /ui-kit: runs sample sections through the same query as a page
export async function getSampleSections(sections: object[], preview: boolean): Promise<Section[]> {
  return loadQuery<Section[]>(preview, groq`$sections[] ${sectionsProjection}`, { sections });
}

// Menu links. A picked page becomes its current URL, and is empty when the page isn't published
const navigationLinkFields = `
  _key,
  title,
  "url": select(linkType == "page" => "/" + page->slug.current, url)
`;

// Site-wide header and footer data from the Settings singleton
export async function getSettings(preview: boolean): Promise<Settings | null> {
  return loadQuery<Settings | null>(
    preview,
    groq`*[_type == "settings"][0] {
      siteTitle,
      logo ${imageProjection},
      phone,
      phoneLabel,
      headerTagline,
      headerSearch,
      searchHeading,
      searchPlaceholder,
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

export interface Settings {
  siteTitle?: string;
  logo?: SanityImage;
  phone?: string;
  phoneLabel?: string;
  headerTagline?: string;
  headerSearch?: boolean;
  searchHeading?: string;
  searchPlaceholder?: string;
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
  variant?: "feature" | "standard" | "centered" | "fade";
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
}

/** Section types that don't have a frontend component yet */
export interface BannerSection {
  _type: "banner";
  _key: string;
  variant?: "light" | "dark" | "promo";
  heading?: string;
  text?: string;
  icon?: SanityImage;
  showPhone?: boolean;
  /** The phone number from Site Settings when "Show Phone" is on, otherwise null */
  phone?: string | null;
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
  title?: string;
  /** Full dollar amount, like 2250000 */
  amount?: number;
  resultType?: "settlement" | "verdict" | "award";
  shortDescription?: string;
  description?: string;
}

export interface CaseResultsCarouselWidget {
  _type: "caseResultsCarousel";
  _key: string;
  variant?: "feature" | "standard";
  /** The picked results, or all results by Order when none are picked */
  items?: (CaseResultCard | null)[] | null;
}

export interface LawyerCard {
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
  practiceAreas?: ({ _id: string; title?: string; slug?: string } | null)[] | null;
  testimonials?: (TestimonialCard | null)[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
}

/** A practice area's own page */
export interface PracticeArea {
  _id: string;
  _type: "practiceArea";
  title?: string;
  intro?: RichTextValue | null;
  mainImage?: SanityImage | null;
  parent?: { title?: string; slug?: string } | null;
  /** The picked lawyer, or the Default Reviewer from Settings */
  reviewedBy?: { name?: string; slug?: string } | null;
  _updatedAt: string;
  body?: RichTextValue | null;
  /** Limited in the Studio to One Column, Two Column, Case Results and Recent News */
  extraSections?: Section[] | null;
  office?: Office | null;
  /** Deleted practice areas come back as null */
  relatedPracticeAreas?: ({ _id: string; title?: string; slug?: string } | null)[] | null;
  caseReview?: CaseReviewSection | null;
  seo?: Seo;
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

export interface PracticeAreaCard {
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
  name?: string;
  /** A short headline above the review */
  title?: string;
  reviewText?: string;
}

export interface TestimonialCarouselWidget {
  _type: "testimonialCarousel";
  _key: string;
  /** The picked testimonials, or all of them (newest first) when none are picked */
  items?: (TestimonialCard | null)[] | null;
}

export interface NewsCardsWidget {
  _type: "newsCards";
  _key: string;
  /** All news, or the news of the picked category, newest first */
  items?: NewsCard[] | null;
}

export interface NewsFilterWidget {
  _type: "newsFilter";
  _key: string;
  label?: string;
  /** The categories that have news */
  categories?: { _id: string; title?: string; slug: string }[] | null;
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
  | LawyerCardsWidget
  | NewsCardsWidget
  | NewsFilterWidget
  | LocationCardsWidget
  | ContactCardWidget
  | PhotoBannerWidget
  | PracticeAreaCardsWidget
  | GoogleReviewsWidget
  | TestimonialCarouselWidget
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

export interface NewsCard {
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
  eyebrow?: string;
  heading?: string;
  text?: string;
  consentText?: string;
  buttonLabel?: string;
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
}

export interface HomePage {
  _id: string;
  _type: "homePage";
  title?: string;
  sections?: Section[];
  seo?: Seo;
}

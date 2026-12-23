import { slugify } from "./index";

// The examples on /ui-kit, written the same way the Studio saves them.
// getSampleSections in sanity.ts then runs them through the real page queries.
//
// When you add a section, widget or variant, add an example here.

type Item = Record<string, unknown> & { _type: string };

export interface Example {
  title: string;
  /** What to pick in the Studio to get this look */
  settings?: string[];
  sections: Item[];
}

export interface Group {
  id: string;
  title: string;
  kind: "Sections" | "Text" | "Widgets";
  description: string;
  examples: Example[];
}

/** IDs of real documents, for the widgets that show picked ones */
export interface SampleIds {
  practiceAreas: string[];
  lawyers: string[];
  testimonials: string[];
}

// Images already used on the site
const image = (id: string, extra = {}) => ({ _type: "image", asset: { _type: "reference", _ref: `image-${id}` }, ...extra });
const skyline = image("aaaaaaf5545b9c22ce291de1b22d2c22a15d126b-1400x887-webp");
const office = image("5bb3b8ea7646dfe5a6b28bedd2060dd38b45d7ae-1600x1067-webp");
const portrait = image("90a9700771c6a451fec17f15d3a8b5914a567c67-1000x1125-webp", { alt: "Marc Grossman" });
const founder = image("67e8051a73e34030e414deeba9ec76c44b9e23ec-600x600-webp");
const logo = image("0faa16e823ff8bac349181601edd192f6c4b6b16-344x122-webp");
const scales = image("18e8a646957c97c7f3190034cdc5c47ac7485e6e-100x102-webp");
const ticket = image("e91333db14cfb7ef6176deafb061b7b38307d990-700x226-webp", { alt: "Sanders Grossman Law Puerto Rico Bowl" });
const ticketMobile = image("b4391821f7a14aa7b564fb0ef802388e2a50077f-250x188-webp");
const football = image("85958e3a62db5b3e5e4de5f33eb8649431713ab1-160x160-webp");
const locationsIcon = image("e45de7c707da6ba96c6339da190dc2a50f4e480a-244x248-webp");
const awards = [
  image("33742afad80c52064ad1278dfb3f0ca31bb338dd-200x200-webp", { alt: "Multi-Million Dollar Advocates Forum" }),
  image("105b5d7f7c96b2b9410572e0e4969707ad9fa695-400x134-webp", { alt: "American Association for Justice" }),
  image("a3699afca00a7512299f614050fa61eb5ce137c2-200x158-webp", { alt: "Super Lawyers" }),
  image("bb24346db0e0a4c688ae4b192225af569109f14d-300x162-webp", { alt: "The National Trial Lawyers Top 100" }),
];
const video = "https://www.youtube.com/watch?v=0ANB2W0JS2M";

// Rich text. A span is plain text, or [text, ...marks]. The mark "link" is a link
type Span = string | [text: string, ...marks: string[]];
const text = (style: string, ...spans: Span[]): Item => ({
  _type: "block",
  style,
  markDefs: [{ _key: "link", _type: "link", linkType: "url", href: "/about" }],
  children: spans.map((span) => {
    const [value, ...marks] = typeof span === "string" ? [span] : span;
    return { _type: "span", text: value, marks };
  }),
});
const bullet = (value: string): Item => ({ ...text("normal", value), listItem: "bullet", level: 1 });

const eyebrow = text("eyebrow", "Why choose us");
const heading = text("h2", "Dedicated to injured New Yorkers");
const paragraph = text(
  "normal",
  "With over 50 years of experience, The Sanders Law Firm is a trusted legal advocate, ready to stand up for your rights and fight for the compensation you deserve after an accident.",
);

const button = (label: string, options = {}): Item => ({
  _type: "buttonWidget", label, linkType: "url", url: "/about", variant: "dark", align: "auto", ...options,
});
const oneColumn = (content: Item[], options = {}): Item => ({
  _type: "oneColumn", name: "Example", width: "box", variant: "feature", align: "left", content, ...options,
});
const twoColumn = (leftcolumn: Item[], rightColumn: Item[], options = {}): Item => ({
  _type: "twoColumn", name: "Example", width: "box", variant: "feature", leftcolumn, rightColumn, ...options,
});
const hero = (variant: string, options = {}): Item => ({
  _type: "hero", variant, heading: "New York’s trusted injury law firm", background: skyline, media: { type: "none" }, ...options,
});
const breadcrumbs = { links: [{ title: "Attorneys", url: "/attorneys" }], currentTitle: "Current Page" };
const videoEmbed: Item = { _type: "videoEmbed", source: "youtube", url: video };
const noWinNoFee: Item = {
  _type: "noWinNoFee",
  heading: "No win no fee",
  text: "We work on a contingency-fee basis: pay no fees unless you receive a settlement or verdict.",
  buttonLabel: "Contact us",
  buttonUrl: "/contact-us",
};
const references = (ids: string[]) => ids.map((_ref) => ({ _type: "reference", _ref }));

export function getGroups(ids: SampleIds): Group[] {
  const practiceAreas = (options = {}): Item => ({
    _type: "practiceAreaCards", layout: "cards", columns: 3, practiceAreas: references(ids.practiceAreas), ...options,
  });
  const lawyers = (layout: string, count: number): Item => ({
    _type: "lawyerCards", layout, lawyers: references(ids.lawyers.slice(0, count)),
  });

  const textSample = [
    text("eyebrow", "Eyebrow"),
    text("h1", "Heading 1"),
    text("h2", "Heading 2"),
    text("h3", "Heading 3"),
    text("h4", "Heading 4"),
    text("normal", "Normal text with ", ["strong", "strong"], ", ", ["emphasis", "em"], ", ", ["highlight", "highlight"], " and a ", ["link", "link"], "."),
    bullet("First bullet"),
    bullet("Second bullet"),
    text("blockquote", "A quote stands out from the rest of the text."),
  ];

  return [
    {
      id: "hero",
      title: "Hero",
      kind: "Sections",
      description: "The first thing on a page. Use one per page, because its heading is the main title.",
      examples: [
        {
          title: "Feature with a photo and award badges",
          settings: ["Variant: Feature", "Media: Photo", "Show Award Badges: on"],
          sections: [hero("feature", { subheading: "Unleashing Justice Since 1967", badges: true, media: { type: "photo", photo: portrait } })],
        },
        {
          title: "Feature with a video",
          settings: ["Variant: Feature", "Media: Video"],
          sections: [hero("feature", { subheading: "Unleashing Justice Since 1967", media: { type: "video", videoUrl: video } })],
        },
        {
          title: "Standard with a video and intro",
          settings: ["Variant: Standard", "Media: Video"],
          sections: [hero("standard", { eyebrow: "About Us", heading: "Who We Are", background: office, intro: [paragraph], media: { type: "video", videoUrl: video } })],
        },
        {
          title: "Standard with a photo",
          settings: ["Variant: Standard", "Media: Photo"],
          sections: [hero("standard", { eyebrow: "About Us", heading: "Who We Are", background: office, intro: [paragraph], media: { type: "photo", photo: portrait } })],
        },
        {
          title: "Standard, text only",
          settings: ["Variant: Standard", "Media: None"],
          sections: [hero("standard", { eyebrow: "About Us", heading: "Who We Are", background: office, intro: [paragraph] })],
        },
        {
          title: "Centered",
          settings: ["Variant: Centered"],
          sections: [hero("centered", { heading: "Our Practice Areas", background: office, intro: [paragraph] })],
        },
        {
          title: "Centered with a button in the intro",
          settings: ["Variant: Centered", "Intro: text and a Button"],
          sections: [hero("centered", { heading: "Our Practice Areas", background: office, intro: [paragraph, button("Get Help Now", { variant: "light" })] })],
        },
      ],
    },
    {
      id: "banner",
      title: "Banner",
      kind: "Sections",
      description: "A short message across the page.",
      examples: [
        {
          title: "Light with an icon and phone",
          settings: ["Variant: Light", "Show Phone: on"],
          sections: [{ _type: "banner", variant: "light", heading: "Unleash Justice", icon: scales, showPhone: true }],
        },
        {
          title: "Dark with text",
          settings: ["Variant: Dark"],
          sections: [{ _type: "banner", variant: "dark", heading: "Unleash Justice", text: "Free consultation 24/7" }],
        },
        {
          title: "Royal, like Legal Help in Your Language",
          settings: ["Variant: Royal", "Heading, Icon and Text"],
          sections: [
            {
              _type: "banner", variant: "royal", heading: "Legal Help in Your Language", icon: scales,
              text: "We have staff who can speak Spanish, French, Russian, Korean, and other languages, with offices in Long Island, Manhattan, Queens, and Brooklyn.",
            },
          ],
        },
        {
          title: "Promo",
          settings: ["Variant: Promo", "Image, Mobile Image, Icon, Button"],
          sections: [{
            _type: "banner", variant: "promo", heading: "Win Tickets",
            text: "to the inaugural Sanders Grossman Law Puerto Rico Bowl this December",
            image: ticket, mobileImage: ticketMobile, icon: football, buttonLabel: "Enter to Win", buttonUrl: "/about",
          }],
        },
        {
          title: "Promo without images",
          settings: ["Variant: Promo", "Image: empty"],
          sections: [{
            _type: "banner", variant: "promo", heading: "New office", text: "Visit us in Manhattan",
            buttonLabel: "See Our Locations", buttonUrl: "/locations",
          }],
        },
      ],
    },
    {
      id: "breadcrumbs",
      title: "Breadcrumbs",
      kind: "Sections",
      description: "Shows where the page is on the site. Pick the variant that matches the section below it. There is also a widget for rich text.",
      examples: ["feature", "standard", "dark"].map((variant) => ({
        title: variant[0].toUpperCase() + variant.slice(1),
        settings: [`Variant: ${variant[0].toUpperCase()}${variant.slice(1)}`],
        sections: [{ _type: "breadcrumbsSection", variant, ...breadcrumbs }],
      })),
    },
    {
      id: "one-column",
      title: "One Column",
      kind: "Sections",
      description: "Text and any widget in one centered column. Variant, width and alignment are in its Settings tab.",
      examples: [
        { title: "Feature", settings: ["Variant: Feature", "Alignment: Left"], sections: [oneColumn([eyebrow, heading, paragraph, button("Learn More")])] },
        { title: "Standard, centered", settings: ["Variant: Standard", "Alignment: Center"], sections: [oneColumn([eyebrow, heading, paragraph, button("Learn More")], { variant: "standard", align: "center" })] },
        { title: "Dark, right aligned", settings: ["Variant: Dark", "Alignment: Right"], sections: [oneColumn([eyebrow, heading, paragraph, button("Learn More", { variant: "light" })], { variant: "dark", align: "right" })] },
        { title: "Dark Framed", settings: ["Variant: Dark Framed", "Alignment: Center"], sections: [oneColumn([eyebrow, heading, paragraph, button("Learn More", { variant: "light" })], { variant: "darkFramed", align: "center" })] },
        {
          title: "Full width, with cards and a full button",
          settings: ["Variant: Dark", "Width: Full", "Alignment: Center", "Button alignment: Full, last in the section"],
          sections: [oneColumn([heading, practiceAreas({ columns: 4 }), button("All Practice Areas", { align: "full" })], { variant: "dark", width: "full", align: "center" })],
        },
      ],
    },
    {
      id: "two-column",
      title: "Two Column",
      kind: "Sections",
      description: "Text and widgets side by side. On phones and tablets, the left column goes on top.",
      examples: [
        { title: "Text and video", settings: ["Variant: Feature"], sections: [twoColumn([eyebrow, heading, paragraph, button("Learn More")], [videoEmbed, noWinNoFee])] },
        { title: "Text and a practice area list", settings: ["Variant: Standard", "Practice Areas layout: List"], sections: [twoColumn([heading, paragraph, button("All Practice Areas")], [practiceAreas({ layout: "list" })], { variant: "standard" })] },
        { title: "Dark", settings: ["Variant: Dark"], sections: [twoColumn([eyebrow, heading, paragraph], [text("h3", "What to expect"), bullet("A free consultation"), bullet("No fee unless we win"), bullet("A team on your side")], { variant: "dark" })] },
        { title: "Full width", settings: ["Width: Full"], sections: [twoColumn([heading, paragraph], [videoEmbed], { width: "full" })] },
      ],
    },
    {
      id: "divider",
      title: "Divider",
      kind: "Sections",
      description: "Lines between two sections. Pick the variant that matches the sections around it. There is also a widget for rich text.",
      examples: [
        { title: "1 line", settings: ["Lines: 1", "Variant: Feature", "Width: Box"], sections: [{ _type: "dividerSection", lines: 1, variant: "feature", width: "box" }] },
        { title: "2 lines", settings: ["Lines: 2", "Variant: Standard", "Width: Box"], sections: [{ _type: "dividerSection", lines: 2, variant: "standard", width: "box" }] },
        { title: "3 lines, full width", settings: ["Lines: 3", "Variant: Feature", "Width: Full"], sections: [{ _type: "dividerSection", lines: 3, variant: "feature", width: "full" }] },
      ],
    },
    {
      id: "case-results",
      title: "Case Results",
      kind: "Sections",
      description: "Up to 3 results. Leave the list empty to show the first 3 by their Order.",
      examples: [
        { title: "With a button", settings: ["Button Label: filled in"], sections: [{ _type: "caseResults", buttonLabel: "View All Results", buttonUrl: "/results" }] },
        { title: "Without a button", settings: ["Button Label: empty"], sections: [{ _type: "caseResults" }] },
      ],
    },
    {
      id: "recent-news",
      title: "Recent News",
      kind: "Sections",
      description: "Leave the list empty to always show the 3 newest.",
      examples: ["feature", "standard", "dark"].map((variant) => ({
        title: variant[0].toUpperCase() + variant.slice(1),
        settings: [`Variant: ${variant[0].toUpperCase()}${variant.slice(1)}`],
        sections: [{
          _type: "recentNews", variant, eyebrow: "Stay informed with news and updates about the firm",
          heading: "Recent News", buttonLabel: "Read More News", buttonUrl: "/news",
        }],
      })),
    },
    {
      id: "case-review-form",
      title: "Case Review Form",
      kind: "Sections",
      description: "The contact form. Use one per page. A button with the URL #case-review scrolls to it.",
      examples: [{
        title: "Default",
        sections: [{
          _type: "caseReview",
        }],
      }],
    },
    {
      id: "text-styles",
      title: "Text Styles",
      kind: "Text",
      description: "Every style in the rich text editor. The colors and fonts change with the section around them.",
      examples: [
        { title: "On a light section", settings: ["Section variant: Feature or Standard"], sections: [oneColumn(textSample)] },
        { title: "On a dark section", settings: ["Section variant: Dark"], sections: [oneColumn(textSample, { variant: "dark" })] },
        { title: "On a framed section", settings: ["Section variant: Dark Framed"], sections: [oneColumn(textSample, { variant: "darkFramed" })] },
      ],
    },
    {
      id: "button",
      title: "Button",
      kind: "Widgets",
      description: "Links to a page, a full URL, or the phone number from Settings. Auto follows the alignment of the section.",
      examples: [
        {
          title: "Dark: left, center, right and full",
          settings: ["Variant: Dark", "Alignment: Left, Center, Right, Full"],
          sections: [oneColumn(["left", "center", "right", "full"].map((align) => button(`Align ${align}`, { align })))],
        },
        {
          title: "Light and dark on a dark section",
          settings: ["Variant: Light stands out most here"],
          sections: [oneColumn([button("Light", { variant: "light" }), button("Dark")], { variant: "dark", align: "center" })],
        },
        {
          title: "Phone number from Settings",
          settings: ["Link To: Phone number from Settings"],
          sections: [oneColumn([button("Call us", { linkType: "phone", url: undefined })], { variant: "standard", align: "center" })],
        },
      ],
    },
    {
      id: "image",
      title: "Image",
      kind: "Widgets",
      description: "Small fits logos, Medium fits most photos, Full is as wide as the text. The link is optional.",
      examples: [
        { title: "Small", settings: ["Size: Small"], sections: [oneColumn([{ _type: "imageWidget", image: logo, alt: "Sanders Grossman logo", size: "small" }], { variant: "dark", align: "center" })] },
        { title: "Medium", settings: ["Size: Medium"], sections: [oneColumn([{ _type: "imageWidget", image: office, alt: "Office", size: "medium" }], { align: "center" })] },
        { title: "Full", settings: ["Size: Full"], sections: [oneColumn([{ _type: "imageWidget", image: office, alt: "Office", size: "full" }])] },
      ],
    },
    {
      id: "video",
      title: "Video",
      kind: "Widgets",
      description: "A YouTube link, a Vimeo link, or your own uploaded file with a poster image.",
      examples: [{ title: "YouTube", settings: ["Source: YouTube"], sections: [oneColumn([videoEmbed])] }],
    },
    {
      id: "practice-areas",
      title: "Practice Areas",
      kind: "Widgets",
      description: "Pick which ones to show. Tablets show 2 cards per row and phones show 1.",
      examples: [
        ...[2, 3, 4].map((columns) => ({
          title: `Cards, ${columns} per row`,
          settings: ["Layout: Cards", `Columns: ${columns}`],
          sections: [oneColumn([practiceAreas({ columns })])],
        })),
        { title: "List", settings: ["Layout: List"], sections: [oneColumn([practiceAreas({ layout: "list" })])] },
      ],
    },
    {
      id: "lawyers",
      title: "Lawyers",
      kind: "Widgets",
      description: "Leave the list empty to show all lawyers by their Order.",
      examples: [
        { title: "Carousel", settings: ["Layout: Carousel"], sections: [oneColumn([lawyers("carousel", 8)], { align: "center" })] },
        { title: "Grid", settings: ["Layout: Grid"], sections: [oneColumn([lawyers("grid", 4)])] },
      ],
    },
    {
      id: "case-results-carousel",
      title: "Case Results Carousel",
      kind: "Widgets",
      description: "Pick results, show one category, or leave both empty to show them all.",
      examples: [
        ...["feature", "standard"].map((variant) => ({
          title: variant === "feature" ? "Feature: amount and short description" : "Standard: amount, title and full description",
          settings: ["Layout: Carousel", `Variant: ${variant === "feature" ? "Feature" : "Standard"}`],
          sections: [oneColumn([{ _type: "caseResultsCarousel", variant }], { align: "center" })],
        })),
        {
          title: "Grid with Load More: amount, category and description",
          settings: ["Layout: Grid", "Cards per page: 6"],
          sections: [oneColumn([{ _type: "caseResultsCarousel", layout: "grid", pageSize: 6 }], { align: "center" })],
        },
      ],
    },
    {
      id: "featured-results",
      title: "Featured Results",
      kind: "Widgets",
      description: "News about a case, with a link to the article. Shows every news with an Amount (Case Result tab), highest first, or the ones you pick.",
      examples: [
        { title: "Blue cards with Load More", settings: ["Cards per page: 3"], sections: [oneColumn([{ _type: "featuredResults", pageSize: 3 }], { align: "center" })] },
      ],
    },
    {
      id: "news",
      title: "News",
      kind: "Widgets",
      description: "News Cards show all news, newest first. Add a Filter Dropdown set to News to the same page to let visitors pick a category.",
      examples: [
        {
          title: "Filter in a dark section, cards below",
          settings: ["Widgets: Filter Dropdown (Filters: News) and News Cards", "Section variants: Dark, then Feature"],
          sections: [
            oneColumn([text("h2", "Firm News & Updates"), { _type: "newsFilter", target: "news", label: "View By Category" }], { variant: "dark", align: "center" }),
            oneColumn([{ _type: "newsCards" }]),
          ],
        },
      ],
    },
    {
      id: "contact-form",
      title: "Contact Form",
      kind: "Widgets",
      description:
        "The free consultation form, sent like the Case Review Form section. Its labels are in the code, in English and Spanish. Write the heading and text above it as text, and center the section to center them.",
      examples: [
        {
          title: "Hero with the form, like Contact Us",
          settings: ["Hero: Form, Background", "Intro: a paragraph"],
          sections: [
            hero("form", {
              heading: "Contact Us For a Free Consultation",
              background: skyline,
              intro: [
                text("normal", "You can call us 24 hours a day at (833) SANDERS, or submit your information by completing the form below. Our staff will respond as soon as possible."),
              ],
            }),
          ],
        },
        {
          title: "Dark section, centered",
          settings: ["Text: Heading 2 and a paragraph, then Widget: Contact Form", "Section: Dark, Align center"],
          sections: [
            oneColumn(
              [
                text("h2", "Contact Us For a Free Consultation"),
                text("normal", "You can call us 24 hours a day, or submit your information by completing the form below."),
                { _type: "contactForm" },
              ],
              { variant: "dark", align: "center" },
            ),
          ],
        },
        {
          title: "Light section, own button label",
          settings: ["Widget: Contact Form, Button Label: Request a Free Review", "Section: Standard, Align center"],
          sections: [oneColumn([text("h2", "Tell Us What Happened"), { _type: "contactForm", buttonLabel: "Request a Free Review" }], { variant: "standard", align: "center" })],
        },
      ],
    },
    {
      id: "videos",
      title: "Video Library",
      kind: "Widgets",
      description:
        "Video cards in a grid, 3 per row: the videos of one category, or every video. Only the cards and a Load More button for the next ones: add a heading above it as text. Add a Filter Dropdown set to Videos to let visitors open a category's page (/video-category/...).",
      examples: [
        {
          title: "Heading above, 6 per page",
          settings: ["Text: Heading 2, then Widget: Video Library", "Cards per page: 6", "Section variant: Feature"],
          sections: [oneColumn([text("h2", "General Legal FAQs"), { _type: "videoLibrary", pageSize: 6 }])],
        },
        {
          title: "Filter in a dark section, videos below",
          settings: [
            "Widgets: Filter Dropdown (Filters: Videos) and Video Library",
            "Video Library: Cards per page: 6",
            "Section variants: Dark, then Feature",
          ],
          sections: [
            oneColumn([text("h2", "Videos"), { _type: "newsFilter", target: "videos", label: "View By Category" }], { variant: "dark", align: "center" }),
            oneColumn([{ _type: "videoLibrary", pageSize: 6 }]),
          ],
        },
      ],
    },
    {
      id: "testimonials",
      title: "Testimonials",
      kind: "Widgets",
      description: "A carousel of client reviews. Leave the list empty to show them all, newest first.",
      examples: [
        {
          title: "On a light section",
          settings: ["Widget: Testimonial Carousel", "Section variant: Feature"],
          sections: [oneColumn([{ _type: "testimonialCarousel", testimonials: references(ids.testimonials) }], { align: "center" })],
        },
        {
          title: "On a dark section",
          settings: ["Widget: Testimonial Carousel", "Section variant: Dark"],
          sections: [oneColumn([{ _type: "testimonialCarousel", testimonials: references(ids.testimonials) }], { variant: "dark", align: "center" })],
        },
      ],
    },
    {
      id: "google-reviews",
      title: "Google Reviews",
      kind: "Widgets",
      description: "One line with five stars and the Google logo. It follows the alignment of the section, and works well above a Testimonial Carousel.",
      examples: [
        {
          title: "On a light section",
          settings: ["Widget: Google Reviews", "Section variant: Feature"],
          sections: [oneColumn([{ _type: "googleReviews", textBefore: "5-Star", textAfter: "Reviews" }], { align: "center" })],
        },
        {
          title: "On a dark section",
          settings: ["Widget: Google Reviews", "Section variant: Dark"],
          sections: [oneColumn([{ _type: "googleReviews", textBefore: "5-Star", textAfter: "Reviews" }], { variant: "dark", align: "center" })],
        },
      ],
    },
    {
      id: "locations",
      title: "Locations",
      kind: "Widgets",
      description: "Leave the list empty to show all offices. The address, phone and map come from each Office. The last card is optional.",
      examples: [{
        title: "All offices with the last card",
        settings: ["Offices: empty", "Last Card: filled in"],
        sections: [oneColumn([{ _type: "locationCards", icon: locationsIcon, text: "Your initial consultation is free, and we handle every case on a contingency-fee basis.", buttonLabel: "Contact us", buttonUrl: "/contact-us" }])],
      }],
    },
    {
      id: "badges",
      title: "Badges",
      kind: "Widgets",
      description: "Award logos in one row. Dark logos turn white on dark sections.",
      examples: [
        { title: "On a light section", sections: [oneColumn([{ _type: "badgesWidget", badges: awards }], { variant: "standard" })] },
        { title: "On a dark section", sections: [oneColumn([{ _type: "badgesWidget", badges: awards }], { variant: "dark" })] },
      ],
    },
    {
      id: "call-to-action",
      title: "Call to Action",
      kind: "Widgets",
      description: "Four widgets that ask the visitor to do something.",
      examples: [
        { title: "No Win No Fee", settings: ["Widget: No Win No Fee"], sections: [oneColumn([noWinNoFee])] },
        {
          title: "Photo Banner",
          settings: ["Widget: Photo Banner", "Photo: empty uses Lady Justice"],
          sections: [oneColumn([{ _type: "photoBanner", heading: "We Have Your Back", text: "Founded in 1967, The Sanders Law Firm is committed to the highest level of legal representation for injured New Yorkers.", buttonLabel: "Get Help Now", buttonUrl: "#case-review" }])],
        },
        {
          title: "Contact Card",
          settings: ["Widget: Contact Card"],
          sections: [oneColumn([{ _type: "contactCard", heading: "Reach Out Today", content: [text("normal", "There is no upfront cost to hire our team, and no fees unless we win your case. ", ["Contact us", "link"], " to schedule your free case review."), videoEmbed] }])],
        },
        {
          title: "Person Banner at the end of a section",
          settings: ["Widget: Person Banner, last in the section", "Section variant: Dark Framed"],
          sections: [oneColumn([heading, paragraph, { _type: "personBanner", photo: founder, label: "In Memoriam", name: "Stanley J. Sanders", buttonLabel: "Learn About Our Founder", buttonUrl: "/about" }], { variant: "darkFramed", align: "center" })],
        },
      ],
    },
    {
      id: "small-widgets",
      title: "Breadcrumbs and Divider",
      kind: "Widgets",
      description: "The same as the sections, for use inside rich text.",
      examples: [
        { title: "Breadcrumbs first in a section", settings: ["Widget: Breadcrumbs"], sections: [oneColumn([{ _type: "breadcrumbsWidget", ...breadcrumbs }, heading, paragraph])] },
        { title: "Divider between text", settings: ["Widget: Divider", "Lines: 2"], sections: [oneColumn([paragraph, { _type: "dividerWidget", lines: 2 }, paragraph], { variant: "standard" })] },
      ],
    },
  ];
}

/** The address of an example, like "hero/centered" */
export const examplePath = (group: Group, example: Example) => `${group.id}/${slugify(example.title)}`;

/** Adds the _key that the Studio gives every item in a list */
export function withKeys<T>(value: T, key = "kit"): T {
  if (Array.isArray(value)) {
    return value.map((item, i) =>
      item && typeof item === "object" ? { _key: `${key}-${i}`, ...withKeys(item, `${key}-${i}`) } : item,
    ) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, withKeys(child, `${key}-${name}`)])) as T;
  }
  return value;
}

// Turns the Elementor pages of the old site into the widgets and sections of the Studio.
//
// WordPress keeps an Elementor page as a tree of containers and widgets (_elementor_data). Each
// widget, or group of widgets that was one thing on the page (a white box with a heading, a row of
// badges, four practice area buttons), becomes the Studio widget made for it. What the Studio has no
// widget for keeps its text, images and links as rich text, and is written down in the report.
//
// Nothing is dropped in silence: every widget ends in used(), partial() or skipped().
import { key } from "./html.mjs";
import { unserializeList } from "./wxr.mjs";

const COLORS = { "9d71305": "white", "5eb9b66": "soft", primary: "navy", secondary: "royal", accent: "accent", text: "ink", f6c789d: "none" };
const DARK = new Set(["navy", "royal", "ink"]);
/** The templates of the old site that are a section or widget in the Studio */
const TEMPLATE_ROLES = [
  [/have your back/i, "photoBanner"],
  [/bottom cta/i, "caseReview"],
];

const plain = (html) =>
  String(html ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;|&#8217;/g, "’")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
const settingsOf = (element) => (Array.isArray(element?.settings) ? {} : (element?.settings ?? {}));
const childrenOf = (element) => element?.elements ?? [];
const isWidget = (element, type) => (type ? element?.widgetType === type : Boolean(element?.widgetType));

export function widgetsIn(elements, out = []) {
  for (const element of elements ?? []) {
    if (isWidget(element)) out.push(element);
    widgetsIn(childrenOf(element), out);
  }
  return out;
}

function backgroundOf(element) {
  const settings = settingsOf(element);
  const name = (settings.__globals__?.background_color ?? "").match(/id=(\w+)/)?.[1];
  return { color: COLORS[name] ?? (settings.background_color ? "custom" : undefined), image: settings.background_image?.url || undefined };
}
const tagOf = (heading) => settingsOf(heading).header_size || "h2";
const isTitle = (element) => isWidget(element, "heading") && /^h[1-6]$/.test(tagOf(element));
const isLabel = (element) => isWidget(element, "heading") && !isTitle(element);
const isHidden = (element) => {
  const settings = settingsOf(element);
  return Boolean(settings.hide_desktop && settings.hide_tablet && settings.hide_mobile);
};
/** An image that only phones or tablets showed: a second version of the one next to it */
const isPhoneCopy = (element) => {
  const settings = settingsOf(element);
  const devices = [settings.dce_visibility_responsive].flat().filter(Boolean);
  if (!settings.enabled_visibility || !devices.length) return Boolean(settings.hide_desktop);
  return settings.dce_visibility_selected === "hide" ? devices.includes("desktop") : !devices.includes("desktop");
};
const isDynamic = (element, setting, name) => String(settingsOf(element).__dynamic__?.[setting] ?? "").includes(name);
const isTableOfContents = (element) => JSON.stringify(settingsOf(element).__dynamic__ ?? "").includes("table_of_contents");

/**
 * `site` answers questions about the rest of the migration:
 *   html(html) rich text, image(url) an image field, altOf(url), link(href) a link on the new site,
 *   template(id) { title, elements }, reference(postId, lang) the document of a WordPress post,
 *   practiceArea(href), office(text), caseResult({ amount, text, lang }), featuredResults(settings, lang)
 */
export function createConverter({ schema, site, report }) {
  const inBody = schema.members("blockContent");
  const inCard = schema.members("columnContent");
  const inPage = schema.members("pageBuilder");

  function convertPost(post, elements) {
    const lang = post.language === "es" ? "es" : "en";
    const replaced = new Set();
    const used = (from, to) => report.used(from, to, post);
    const partial = (what, how) => report.partial(what, how, post);
    const skipped = (what, why) => report.skipped(what, why, post);
    /** Text that the site now takes from a document or a setting, for the check of missing text */
    const replaces = (source) => {
      for (const widget of widgetsIn([source].flat())) {
        const settings = settingsOf(widget);
        for (const value of [settings.title, settings.editor, settings.text, settings.address]) if (value) replaced.add(value);
      }
    };
    const item = (type, fields = {}) =>
      Object.fromEntries(Object.entries({ _type: type, _key: key(), ...fields }).filter(([, value]) => value !== undefined && value !== "" && value !== null));
    const refs = (documents) =>
      [...new Set(documents.filter(Boolean).map((document) => document.id))].map((id) => ({ _type: "reference", _ref: id, _key: key() }));
    const textBlock = (style, text, { href, strong } = {}) => {
      const mark = href ? key() : undefined;
      return {
        _type: "block",
        _key: key(),
        style,
        markDefs: mark ? [{ _key: mark, _type: "link", linkType: "url", href }] : [],
        children: [{ _type: "span", _key: key(), text, marks: [...(strong ? ["strong"] : []), ...(mark ? [mark] : [])] }],
      };
    };
    const linkOf = (element, setting = "link") => {
      const url = settingsOf(element)[setting]?.url;
      return url ? site.link(url) : undefined;
    };

    // -----------------------------------------------------------------------------------------
    // One widget

    function button(element, context) {
      const settings = settingsOf(element);
      const label = plain(settings.text);
      const url = linkOf(element);
      if (!label) return [];
      if (!url) {
        partial("Button without a link", `"${label}" had no link on WordPress. It stays as text`);
        return [textBlock("normal", label)];
      }
      used("button", "buttonWidget");
      return [item("buttonWidget", { label, linkType: "url", url, variant: context.dark ? "light" : "dark", align: "auto" })];
    }

    function imageItem(url, { alt, href, size = "full" } = {}) {
      const image = site.image(url);
      if (!image) {
        partial("Image not available", `${url} could not be uploaded`);
        return [];
      }
      if (!alt && !site.altOf(url)) partial("Image without alt text", `${url.split("/").pop()} had none on WordPress, so it gets the title of the page: write a real one`);
      return [item("imageWidget", { image, alt: alt || site.altOf(url) || plain(post.title), size, url: href })];
    }

    function loop(element, context) {
      const settings = settingsOf(element);
      const type = settings.post_query_post_type;
      const ids = [settings.post_query_posts_ids ?? []].flat();
      const template = site.template(settings.template_id)?.title ?? "";
      if (settings.post_query_query_id === "related_pages_query") {
        const areas = unserializeList(post.meta.acf_related_pages)
          .map((id) => site.reference(id, lang))
          .filter((document) => document?.type === "practiceArea");
        if (!areas.length) {
          skipped("Related pages list", "it was empty, and hidden on the old site");
          return [];
        }
        used("loop-grid (related pages)", "practiceAreaCards");
        return [item("practiceAreaCards", { layout: "list", practiceAreas: refs(areas) })];
      }
      if (type === "by_id") {
        const documents = ids.map((id) => site.reference(id, lang)).filter(Boolean);
        if (documents.length < ids.length) partial("Items not migrated", `${ids.length - documents.length} of ${ids.length} items of a carousel are not published on WordPress`);
        const testimonials = documents.filter((document) => document.type === "testimonial");
        const results = documents.filter((document) => document.type === "caseResult");
        const out = [];
        if (testimonials.length) {
          used(`${element.widgetType} (testimonials)`, "testimonialCarousel");
          out.push(item("testimonialCarousel", { layout: "carousel", testimonials: refs(testimonials) }));
        }
        if (results.length) {
          used(`${element.widgetType} (case results)`, "caseResultsCarousel");
          out.push(item("caseResultsCarousel", { variant: "standard", results: refs(results) }));
        }
        if (out.length || !ids.length) return out;
      }
      if (type === "case-result") {
        used(`${element.widgetType} (case results)`, "caseResultsCarousel");
        if (settings.post_query_exclude_ids?.length) partial("Case results list", `${settings.post_query_exclude_ids.length} results were left out by hand on WordPress. The widget shows all of them`);
        return [item("caseResultsCarousel", { variant: "standard" })];
      }
      if (type === "news" && /case result/i.test(template)) {
        const { results, missing } = site.featuredResults(settings, lang);
        if (missing.length) partial("Featured verdict without a Case Result", missing.join(", "));
        if (!results.length) return [];
        used(`${element.widgetType} (featured verdicts from News)`, "caseResultsCarousel");
        return [item("caseResultsCarousel", { variant: "standard", results: refs(results) })];
      }
      if (type === "news") {
        used(`${element.widgetType} (news)`, "newsCards");
        return [item("newsCards")];
      }
      partial(`Unknown list (${element.widgetType})`, `template "${template}", ${type}`);
      return [];
    }

    function widget(element, context, siblings = [], index = 0) {
      const settings = settingsOf(element);
      if (isHidden(element)) {
        skipped(`${element.widgetType} hidden on every device`, plain(settings.title ?? settings.editor));
        return [];
      }
      switch (element.widgetType) {
        case "heading": {
          const text = isDynamic(element, "title", "post-title") ? post.title : plain(settings.title);
          if (!text) return [];
          used("heading", "text");
          const inline = settings.title.match(/<a\b[^>]*\bhref="([^"]+)"/i)?.[1];
          const href = linkOf(element) ?? (inline && site.link(inline));
          if (isTitle(element)) return [textBlock(/^h[56]$/.test(tagOf(element)) ? "h4" : tagOf(element), text, { href })];
          // A line styled as a title, without a heading tag. Right above a heading it is an eyebrow
          const next = siblings[index + 1];
          const previous = siblings[index - 1];
          if (isTitle(next) || (isLabel(next) && !href && !isLabel(previous))) return [textBlock("eyebrow", text)];
          if (isLabel(previous) && isWidget(next, "text-editor")) return [textBlock("h2", text)];
          return [textBlock("normal", text, { href, strong: true })];
        }
        case "text-editor": {
          if (isTableOfContents(element)) return [];
          const blocks = site.html(settings.editor);
          if (/<table/i.test(settings.editor ?? "")) partial("Table", "the Studio has no table widget: one line per row, with the cells separated by |");
          if (/<ol/i.test(settings.editor ?? "") && !schema.blockOptions("blockContent", "listItem").has("number")) partial("Numbered list", "the Studio only has bullet lists: it becomes a bullet list");
          used("text-editor", "text");
          return blocks;
        }
        case "button":
          return button(element, context);
        case "image": {
          const url = settings.image?.url;
          if (!url) return [];
          if (isPhoneCopy(element)) {
            skipped("Phone version of an image", url);
            replaced.add(url);
            return [];
          }
          used("image", "imageWidget");
          const caption = plain(settings.caption);
          return [...imageItem(url, { alt: settings.image.alt, href: linkOf(element) }), ...(caption ? [textBlock("normal", caption)] : [])];
        }
        case "video": {
          const url = settings.video_type === "vimeo" ? settings.vimeo_url : settings.youtube_url;
          if (!url || !["youtube", "vimeo", undefined, ""].includes(settings.video_type)) {
            partial("Video of another kind", JSON.stringify(settings.hosted_url ?? settings.video_type));
            return [];
          }
          used("video", "videoEmbed");
          return [item("videoEmbed", { source: settings.video_type === "vimeo" ? "vimeo" : "youtube", url: url.trim() })];
        }
        case "divider":
          used("divider", "dividerWidget");
          return [item("dividerWidget", { lines: 1 })];
        case "icon":
          skipped("Icon", "decoration");
          return [];
        case "breadcrumbs":
          used("breadcrumbs", "breadcrumbsWidget");
          return [item("breadcrumbsWidget")];
        case "uael-gf-styler":
          used("uael-gf-styler (Gravity Forms)", "contactForm");
          return [item("contactForm")];
        case "nested-accordion": {
          if (isTableOfContents(element)) {
            skipped("Table of contents", "the site makes it from the headings on practice areas. The other pages have none");
            return [];
          }
          partial("FAQ accordion", "the Studio has no accordion widget: each question is a Heading 3 with its answer below");
          return childrenOf(element).flatMap((answer, position) => {
            const question = plain(settings.items?.[position]?.item_title);
            return [...(question ? [textBlock("h3", question)] : []), ...rich(childrenOf(answer), context)];
          });
        }
        case "loop-carousel":
        case "loop-grid":
          return loop(element, context);
        case "template": {
          const template = site.template(settings.template_id);
          const role = TEMPLATE_ROLES.find(([title]) => title.test(template?.title ?? ""))?.[1];
          if (role === "photoBanner") {
            const widgets = widgetsIn(template.elements);
            const action = widgets.find((child) => isWidget(child, "button"));
            used('template "We Have Your Back"', "photoBanner");
            return [
              item("photoBanner", {
                heading: plain(settingsOf(widgets.find((child) => isWidget(child, "heading"))).title),
                text: plain(settingsOf(widgets.find((child) => isWidget(child, "text-editor"))).editor),
                buttonLabel: action && linkOf(action) ? plain(settingsOf(action).text) : undefined,
                buttonUrl: action ? linkOf(action) : undefined,
              }),
            ];
          }
          if (role === "caseReview") {
            if (context.formBelow) {
              skipped("Case review form", "every practice area already ends with it");
              return [];
            }
            used('template "Bottom CTA"', "contactForm");
            return [item("contactForm")];
          }
          if (template?.elements?.length) {
            partial(`Template "${template.title}"`, "its content is copied into the page");
            return rich(template.elements, context);
          }
          partial(`Template ${settings.template_id}`, "it is not in the export");
          return [];
        }
        case "html":
        case "shortcode": {
          const code = settings.html ?? settings.shortcode ?? "";
          if (/border-top[^"]*border-bottom/i.test(code) && !plain(code)) {
            used("html (two lines)", "dividerWidget");
            return [item("dividerWidget", { lines: 2 })];
          }
          if (/<table/i.test(code)) partial("Table", "the Studio has no table widget: one line per row, with the cells separated by |");
          else if (/google\.com\/maps/.test(code)) partial("Map", "the Studio has no map widget outside the Locations widget");
          else partial(`${element.widgetType} widget`, code.replace(/\s+/g, " ").slice(0, 120));
          return site.html(code);
        }
        case "google_maps":
          partial("Map", `the Studio has no map widget outside the Locations widget. The address stays as text`);
          return settings.address ? [textBlock("normal", settings.address)] : [];
        default: {
          // A widget this script has never seen: keep all its text
          partial(`Unknown widget "${element.widgetType}"`, "only its text is kept");
          const text = [settings.title_text, settings.title, settings.description_text, settings.editor, settings.text].filter((value) => typeof value === "string");
          return [...text.flatMap((value) => site.html(value)), ...rich(childrenOf(element), context)];
        }
      }
    }

    // -----------------------------------------------------------------------------------------
    // Groups of widgets that were one thing on the page

    function group(element, context) {
      const { color, image } = backgroundOf(element);
      const children = childrenOf(element);
      const widgets = widgetsIn(children);
      const count = (type) => widgets.filter((child) => isWidget(child, type)).length;
      const only = (...types) => widgets.length > 0 && widgets.every((child) => types.includes(child.widgetType));

      if (!widgets.length) {
        if (!image) return [];
        used("container with a photo", "imageWidget");
        return imageItem(image);
      }

      // "5-Star ★★★★★ Google Reviews"
      if (widgets.some((child) => /google-logo/.test(settingsOf(child).image?.url ?? "")) && only("heading", "icon", "image")) {
        const texts = widgets.filter((child) => isWidget(child, "heading")).map((child) => plain(settingsOf(child).title));
        used("group: Google reviews line", "googleReviews");
        replaces(element);
        return [item("googleReviews", { textBefore: texts[0], textAfter: texts[1] })];
      }

      // Offices with their address, phone and map
      const offices = children.map((child) => site.office(widgetsIn([child]).map((w) => `${plain(settingsOf(w).title)} ${plain(settingsOf(w).editor)}`).join(" ")));
      if (offices.filter(Boolean).length >= 2) {
        const last = children[children.length - 1];
        const extra = offices.at(-1) ? [] : widgetsIn([last]);
        const find = (type) => extra.find((child) => isWidget(child, type));
        const action = find("button");
        children.forEach((child, position) => {
          if (offices[position]) replaces(child);
          else if (child !== last) partial("Box among the offices", widgetsIn([child]).map((w) => plain(settingsOf(w).title)).join(" "));
        });
        used("group: offices with maps", "locationCards");
        return [
          item("locationCards", {
            offices: refs(offices),
            icon: find("image") ? site.image(settingsOf(find("image")).image?.url) : undefined,
            text: find("text-editor") ? plain(settingsOf(find("text-editor")).editor) : undefined,
            buttonLabel: action && linkOf(action) ? plain(settingsOf(action).text) : undefined,
            buttonUrl: action ? linkOf(action) : undefined,
          }),
        ];
      }

      // Photos that link to a practice area
      const cards = children.filter((child) => !isWidget(child) && settingsOf(child).html_tag === "a" && widgetsIn([child]).length === 1);
      if (cards.length >= 3 && cards.length === children.length) {
        const areas = cards.map((card) => site.practiceArea(settingsOf(card).link?.url));
        const lost = cards.filter((_, position) => !areas[position]);
        if (areas.some(Boolean)) {
          if (lost.length) partial("Practice area card", `no practice area page for: ${lost.map((card) => plain(settingsOf(widgetsIn([card])[0]).title)).join(", ")}`);
          replaces(cards.filter((_, position) => areas[position]));
          for (const card of cards) for (const child of childrenOf(card)) if (backgroundOf(child).image) replaced.add(backgroundOf(child).image);
          used("group: practice area cards", "practiceAreaCards");
          return [item("practiceAreaCards", { layout: "cards", columns: 3, practiceAreas: refs(areas) })];
        }
      }

      // A list of buttons to practice areas
      if (only("button") && widgets.length >= 2) {
        const areas = widgets.map((child) => site.practiceArea(settingsOf(child).link?.url));
        if (areas.every(Boolean)) {
          replaces(widgets);
          used("group: list of practice areas", "practiceAreaCards");
          return [item("practiceAreaCards", { layout: "list", practiceAreas: refs(areas) })];
        }
      }

      // A row of logos
      if (only("image") && widgets.length >= 3) {
        used("group: row of badges", "badgesWidget");
        const badges = widgets
          .map((child) => {
            const url = settingsOf(child).image?.url;
            const badge = site.image(url);
            return badge && item("image", { asset: badge.asset, alt: settingsOf(child).image?.alt || site.altOf(url) || plain(post.title), url: linkOf(child) });
          })
          .filter(Boolean);
        return badges.length ? [item("badgesWidget", { badges })] : [];
      }

      // The band with a round photo, "In Memoriam", a name and a button
      if (color === "royal" && count("image") === 1 && count("heading") === 2 && count("button") === 1 && widgets.length === 4) {
        const [label, name] = widgets.filter((child) => isWidget(child, "heading")).map((child) => plain(settingsOf(child).title));
        const action = widgets.find((child) => isWidget(child, "button"));
        if (!linkOf(action)) partial("Button without a link", `"${plain(settingsOf(action).text)}" (${name}) had no link on WordPress, so it is left out`);
        used("group: person band", "personBanner");
        return [
          item("personBanner", {
            photo: site.image(settingsOf(widgets.find((child) => isWidget(child, "image"))).image?.url),
            label,
            name,
            buttonLabel: linkOf(action) ? plain(settingsOf(action).text) : undefined,
            buttonUrl: linkOf(action),
          }),
        ];
      }

      // A quote with the photo, name and role of a lawyer
      if (color === "white" && count("icon") === 1 && count("text-editor") === 1 && count("image") === 1) {
        partial("Quote box with a photo", "the Studio has no quote widget: the quote, the photo and the name follow each other");
        const quote = widgets.find((child) => isWidget(child, "text-editor"));
        const photo = widgets.find((child) => isWidget(child, "image"));
        const lines = widgets.filter((child) => isWidget(child, "heading"));
        return [
          ...site.html(settingsOf(quote).editor).map((block) => (block._type === "block" ? { ...block, style: "blockquote" } : block)),
          ...imageItem(settingsOf(photo).image?.url, { alt: settingsOf(photo).image?.alt, size: "small" }),
          ...lines.map((line, position) => textBlock("normal", plain(settingsOf(line).title), { href: linkOf(line), strong: position === 0 })),
        ];
      }

      // A white box: heading, line, text and sometimes a video
      const title = widgets.find(isTitle);
      if (color === "white" && title && context.allowed.has("contactCard")) {
        const rest = children.filter((child) => child !== title);
        if (tagOf(title) === "h2" && children.includes(title)) {
          used("group: white box with a heading", "contactCard");
          const line = rest.findIndex((child) => isWidget(child, "divider"));
          if (line >= 0) rest.splice(line, 1);
          return [item("contactCard", { heading: plain(settingsOf(title).title), content: rich(rest, { ...context, allowed: inCard }) })];
        }
        partial("FAQ box", "the Studio has no FAQ widget: the question is a heading with the answer, without the white box");
      } else if (color === "royal" || color === "navy") {
        if (context.inRichText) partial("Blue box", `the Studio has no blue box for text: "${plain(settingsOf(title ?? widgets[0]).title).slice(0, 80)}" keeps its text and button without the background`);
      }
      return undefined;
    }

    /** Elements as rich text, for the body of a page or a column of a section */
    function rich(elements, context) {
      const out = [];
      elements.forEach((element, index) => {
        if (isWidget(element)) {
          out.push(...widget(element, context, elements, index));
          return;
        }
        if (isHidden(element)) {
          skipped("Box hidden on every device", widgetsIn([element]).map((child) => plain(settingsOf(child).title)).filter(Boolean).join(", ").slice(0, 100));
          replaces(element);
          return;
        }
        out.push(...(group(element, context) ?? rich(childrenOf(element), context)));
      });
      return out.flatMap((entry) => {
        if (context.allowed.has(entry._type)) return [entry];
        partial(`${entry._type} not allowed here`, "the Studio doesn't accept this widget in this place");
        return [];
      });
    }

    const body = { allowed: inBody, dark: false };

    // -----------------------------------------------------------------------------------------
    // Sections of the page builder

    const VARIANTS = { white: "standard", soft: "feature", navy: "dark", royal: "dark", ink: "dark" };
    const nameOf = (elements) => {
      const heading = widgetsIn(elements).find((child) => isTitle(child)) ?? widgetsIn(elements).find((child) => isWidget(child, "heading"));
      return (heading && plain(settingsOf(heading).title)) || plain(post.title);
    };
    const alignOf = (elements) => {
      const texts = widgetsIn(elements).filter((child) => ["heading", "text-editor"].includes(child.widgetType));
      const centered = texts.filter((child) => settingsOf(child).align === "center" || settingsOf(child).align_mobile === "center" && settingsOf(child).align === undefined);
      return texts.length && centered.length * 2 > texts.length ? "center" : "left";
    };

    /** The top of a page: an H1 over a photo or a dark color, or next to a photo or video */
    function hero(elements, background, columns) {
      const widgets = widgetsIn(elements);
      const title = widgets.find((child) => tagOf(child) === "h1" && isWidget(child, "heading"));
      const position = widgets.indexOf(title);
      const eyebrow = isLabel(widgets[position - 1]) ? widgets[position - 1] : undefined;
      const form = widgets.find((child) => isWidget(child, "uael-gf-styler"));
      const subheading = isLabel(widgets[position + 1]) ? widgets[position + 1] : undefined;
      const variant = form ? "form" : columns ? "standard" : "centered";
      if (!background.image && !background.dark) partial("Light hero", "the heroes of the Studio are navy: this one was light gray on the old site");
      const dark = true;
      let media;
      if (columns) {
        const video = isWidget(columns.media, "video") ? columns.media : widgetsIn([columns.media])[0];
        const photo = settingsOf(video).image?.url ?? backgroundOf(columns.media).image;
        if (isWidget(video, "video")) media = { type: "video", videoUrl: settingsOf(video).youtube_url };
        else if (photo) media = { type: "photo", photo: { ...site.image(photo), alt: settingsOf(video).image?.alt || site.altOf(photo) || plain(post.title) } };
      }
      const rest = widgets.filter((child) => ![title, eyebrow, form, subheading].includes(child) && !(columns && widgetsIn([columns.media]).includes(child)) && child !== columns?.media);
      used(`section: hero${media ? ` with a ${media.type}` : ""}`, `hero (${variant})`);
      return item("hero", {
        variant,
        eyebrow: eyebrow && plain(settingsOf(eyebrow).title),
        heading: isDynamic(title, "title", "post-title") ? plain(post.title) : plain(settingsOf(title).title),
        subheading: subheading && plain(settingsOf(subheading).title),
        intro: rich(rest, { ...body, dark }),
        background: background.image ? site.image(background.image) : undefined,
        media: media ?? { type: "none" },
        extra: "none",
        badges: false,
      });
    }

    /** A strip with one line of text, or a heading, an icon and a text */
    function banner(element) {
      const { color } = backgroundOf(element);
      const widgets = widgetsIn([element]);
      const headings = widgets.filter((child) => isWidget(child, "heading"));
      if (!["accent", "royal"].includes(color) || !headings.length || headings.length > 2) return undefined;
      if (widgets.some((child) => !["heading", "image", "icon"].includes(child.widgetType))) return undefined;
      const icon = widgets.find((child) => isWidget(child, "image"));
      const variant = headings.length === 2 && icon ? "royal" : "light";
      used("section: strip", `banner (${variant})`);
      return item("banner", {
        variant,
        heading: plain(settingsOf(headings[0]).title),
        text: headings[1] && plain(settingsOf(headings[1]).title),
        icon: icon && site.image(settingsOf(icon).image?.url),
      });
    }

    /** Three amounts and a link to the results */
    function amounts(element) {
      const boxes = childrenOf(element).filter((child) => !isWidget(child));
      const withAmount = boxes.filter((box) => /^\$[\d,.]+/.test(plain(settingsOf(widgetsIn([box])[0]).title)));
      if (withAmount.length < 2) return undefined;
      const results = withAmount.map((box) => {
        const [amount, text] = widgetsIn([box]).map((child) => plain(settingsOf(child).title));
        const found = site.caseResult({ amount, text, lang });
        if (found) replaces(box);
        else partial("Amount without a Case Result", `${amount} ${text}`);
        return found;
      });
      const more = boxes.find((box) => !withAmount.includes(box));
      const url = more && (site.link(settingsOf(more).link?.url ?? "") ?? linkOf(widgetsIn([more])[0]));
      used("section: three amounts", "caseResults");
      return item("caseResults", {
        results: results.some(Boolean) ? refs(results) : undefined,
        buttonLabel: url ? plain(settingsOf(widgetsIn([more])[0]).title) : undefined,
        buttonUrl: url,
      });
    }

    /** The columns of a row: two boxes side by side, with text in at least one */
    function columnsOf(element) {
      if (isWidget(element) || settingsOf(element).flex_direction !== "row") return undefined;
      const columns = childrenOf(element).filter((child) => isWidget(child) || widgetsIn([child]).length || backgroundOf(child).image);
      return columns.length >= 2 && columns.length <= 3 ? columns : undefined;
    }
    const isForm = (element) =>
      isWidget(element, "template") && TEMPLATE_ROLES.find(([title]) => title.test(site.template(settingsOf(element).template_id)?.title ?? ""))?.[1] === "caseReview";

    function sectionsOf(container) {
      const out = [];
      const { color, image } = backgroundOf(container);
      if (/pattern/.test(image ?? "")) {
        skipped("Striped background", image);
        replaced.add(image);
      }
      const variant = VARIANTS[color] ?? (image ? "feature" : "standard");
      const dark = DARK.has(color);
      const context = { ...body, dark };
      let children = childrenOf(container);
      if (isHidden(container) || !widgetsIn([container]).length) return out;

      if (children[0] && isWidget(children[0], "breadcrumbs")) {
        used("breadcrumbs", "breadcrumbsSection");
        out.push(item("breadcrumbsSection", { variant: variant === "dark" ? "dark" : variant }));
        children = children.slice(1);
        if (!children.length) return out;
      }
      const strip = banner(container);
      if (strip) return [...out, strip];

      const isH1 = (child) => isWidget(child, "heading") && tagOf(child) === "h1";
      const mediaColumn = (columns) =>
        columns?.length === 2 && columns.find((column) => {
          const widgets = widgetsIn([column]);
          return (widgets.length === 1 && ["video", "image"].includes(widgets[0].widgetType)) || (!widgets.length && backgroundOf(column).image);
        });
      const ownColumns = columnsOf({ ...container, elements: children });
      if (widgetsIn(children).some(isH1)) {
        const photo = !/pattern/.test(image ?? "") ? image : undefined;
        if (ownColumns && mediaColumn(ownColumns)) return [...out, hero(children, { image: photo, dark }, { media: mediaColumn(ownColumns) })];
        if ((photo || dark) && !ownColumns) return [...out, hero(children, { image: photo })];
        const row = children.find((child) => widgetsIn([child]).some(isH1));
        const media = mediaColumn(columnsOf(row));
        if (media) {
          out.push(hero([row], { image: backgroundOf(row).image, dark }, { media }));
          children = children.filter((child) => child !== row);
        }
      } else if (image && !/pattern/.test(image)) {
        partial("Background photo", `sections have no background photo in the Studio: ${image}`);
      }

      let pending = [];
      const flush = () => {
        const content = rich(pending, context);
        if (content.length) {
          used("section: one column", "oneColumn");
          out.push(item("oneColumn", { width: "box", variant, align: alignOf(pending), name: nameOf(pending), content }));
        }
        pending = [];
      };
      const visit = (elements) => {
        for (const element of elements) {
          if (isForm(element)) {
            flush();
            used('template "Bottom CTA"', "caseReview");
            out.push(item("caseReview", { name: "Case Review Form" }));
            continue;
          }
          if (isWidget(element) || isHidden(element)) {
            pending.push(element);
            continue;
          }
          const own = backgroundOf(element).color;
          const results = amounts(element);
          if (results) {
            flush();
            out.push(results);
            continue;
          }
          // A dark block inside a light section is a section of its own
          if ((own === "navy" || own === "ink") && !dark) {
            flush();
            out.push(...sectionsOf(element));
            continue;
          }
          const columns = columnsOf(element);
          const isGroup = columns && widgetsIn([element]).every((child) => ["image", "icon", "heading"].includes(child.widgetType)) && !columns.some((column) => backgroundOf(column).image);
          if (columns && !isGroup && own !== "royal") {
            flush();
            const [left, right, third] = columns.map((column) => rich([column], context));
            used("section: columns", "twoColumn");
            out.push(item("twoColumn", { width: "box", variant, name: nameOf([element]), leftcolumn: left, rightColumn: right }));
            if (third) {
              partial("Third column", "the Studio has two columns: the third one goes below");
              pending.push(columns[2]);
              flush();
            }
            continue;
          }
          // A plain wrapper with rows inside
          if (!own && childrenOf(element).some((child) => columnsOf(child) || isForm(child))) {
            visit(childrenOf(element));
            continue;
          }
          pending.push(element);
        }
      };
      if (ownColumns && !out.some((section) => section._type === "hero")) visit([{ ...container, settings: { flex_direction: "row" }, elements: children }]);
      else visit(children);
      flush();
      return out;
    }

    return {
      replaced,
      /** The content of a practice area, article or video */
      body: () => rich(elements, { ...body, formBelow: true, inRichText: true }),
      /** Some of the elements, like the column with the bio of a lawyer */
      part: (some) => rich(some, { ...body, formBelow: true, inRichText: true }),
      replaces,
      /** A page of the page builder */
      sections: () =>
        elements.flatMap(sectionsOf).filter((section) => {
          if (inPage.has(section._type)) return true;
          partial(`${section._type} section`, "the Studio's page builder doesn't have it");
          return false;
        }),
    };
  }

  return { convertPost };
}

/** What happened to every widget, for the report */
export function createReport() {
  const usedCounts = new Map();
  const notes = { partial: new Map(), skipped: new Map() };
  const note = (kind) => (what, detail, post) => {
    const group = notes[kind].get(what) ?? [];
    group.push({ page: post.type === "elementor_library" ? post.title : post.path, detail });
    notes[kind].set(what, group);
  };
  return {
    used: (from, to) => usedCounts.set(`${from} → ${to}`, (usedCounts.get(`${from} → ${to}`) ?? 0) + 1),
    partial: note("partial"),
    skipped: note("skipped"),
    result: () => ({
      used: Object.fromEntries([...usedCounts].sort((a, b) => b[1] - a[1])),
      partial: Object.fromEntries(notes.partial),
      skipped: Object.fromEntries(notes.skipped),
    }),
  };
}

# Moving thesandersfirm.com from WordPress to Sanity

The old site is WordPress with Elementor, ACF, Yoast and Polylang (English and Spanish). The new site is this project: Sanity Studio and Astro, live at https://sanders-demo-project.vercel.app/.

`migrate.mjs` reads the WordPress export (Tools → Export → All content) and writes its content into a Sanity dataset. The steps to run it are in the [README](../README.md#migrating-from-wordpress).

## Before migrating

- **The WordPress export** saved as `migration/thesanderslawfirm.WordPress.<date>.xml`, or passed with `--file`. Git ignores it because it lists the old site's user accounts.
- **The old site online.** Images are downloaded from thesandersfirm.com while the script runs. Keep the old site up until production has been migrated.
- **A write token** with Editor rights, in `SANITY_WRITE_TOKEN`. The read token in `frontend/.env` can't write.
- **A staging dataset** to try it on first, optional. The free plan can't copy datasets, so export production and import that file into staging:

  ```shell
  cd studio
  npx sanity dataset create staging --visibility private
  npx sanity dataset export production production.tar.gz
  npx sanity dataset import production.tar.gz staging --replace
  ```

  Then run the migration with `--dataset staging`. To view it, start the site with `PUBLIC_SANITY_STUDIO_DATASET=staging npm run dev --workspace=frontend` and the Studio with `SANITY_STUDIO_DATASET=staging npm run dev --workspace=studio`.
- **The schema deployed.** This branch adds video pages, the news "Published" date, nested page URLs, `/es/news` and redirects. The Studio and site must run this code before editors open the migrated content.

## What moves where

Only published WordPress posts are migrated. Drafts, revisions and trash are not.

| WordPress | Sanity | URL on the new site |
| --- | --- | --- |
| Pages with the page type "Practice area" (126 English, 44 Spanish) | Practice Area | Same as before, like `/new-york-car-accident-lawyer/drunk-driving` |
| Other pages (About, FAQ, Contact, Privacy…) | Page, with the sections and widgets of the Elementor page (see [Widgets](#widgets)) | Same as before |
| Attorneys (19 English, 18 Spanish) | Lawyer | `/attorneys/<slug>`, `/es/abogados/<slug>` |
| News (39) | News | `/news/<slug>`, `/es/news/<slug>` |
| Case results (91) | Case Result | None. The old pages redirect to `/results` and `/es/veredictos` |
| Testimonials (49) | Testimonial | None. The old pages redirect to `/testimonials` and `/es` |
| Videos (190) | Video | `/videos/<slug>`, new pages with the transcript and related videos |
| Case, news and video categories | Case Category, News Category, Video Category | |
| Images used by the content (195) | Image assets | |
| Polylang translations | Translations, linked in the Studio's Translations menu | |
| Header and footer menus, and the legal links of the footer | Settings, in English and Spanish: only the links that are missing (`lib/menus.mjs`) | |
| Phones on the Locations page | Office: phone, when it is empty | |
| Old slugs, category archives, case result and testimonial pages | Redirects (207) | Answered by `frontend/src/middleware.ts` |

Details by type:

- **Practice areas:** the intro, body, parent, related practice areas, office (from the location tag), card image, the short title from the menu, and the Yoast title and description.
- **Lawyers:** the role, phone, fax, email, office (found from the address), practice areas, the Education, Bar Admissions, Languages, Speaking/Events and Publications lists, the bio and the photo. The "Hear From Our Clients" reviews become the lawyer's Testimonials, when none are picked yet.
- **News:** the date, category, featured image and body. The Related Case Result is the one with the same amount and a similar text. The amount, case type and short text of the news about a case go to its Case Result tab, when they are empty: the Featured Results widget shows them.
- **Structured data:** the JSON-LD of each page goes to SEO → Custom schema, when it is empty. The site doesn't print that field yet.
- **Case results:** the amount ("$2.25M" becomes 2250000) and the type: verdict or award when the text says so, otherwise settlement. Also the description, the category, and the order (largest amount first).
- **Testimonials:** the name, title and review.
- **Videos:** the YouTube link, category, date, transcript, related videos and SEO.

Phone numbers in the content become links to the phone in Settings (`lib/phones.mjs`), and show its label. Offices and attorneys keep their own number. `npm run phones -- --dataset <name>` does the same to the pages already in a dataset, with a backup in `output/`; add `--dry-run` to see the changes first.

Links in the content are changed to paths on this site (`https://thesandersfirm.com/about-us/` becomes `/about-us`). YouTube links become video embeds. Tables become one line per row, with their links and bold. Files like PDFs are uploaded to Sanity. Elementor styles and shortcodes are dropped.

### Widgets

174 of the old pages were built with Elementor, which saves them as a tree of widgets. `lib/elementor.mjs` reads that tree, and `lib/schema.mjs` reads the Studio's schema to know which widgets exist and where each is allowed.

| On the old site | In the Studio |
| --- | --- |
| White box with an H2 | Contact Card |
| "We Have Your Back" template | Photo Banner |
| Results page: blue cards from News / white cards of case results | Featured Results / Case Results Carousel with the Grid layout, both with Load More. Results hidden by hand stay hidden |
| Carousel of testimonials / case results | Testimonial Carousel / Case Results Carousel, with the same items picked |
| Video, image, button, divider | Video, Image, Button, Divider |
| Row of logos, practice area buttons or photos, offices with maps | Badges, Practice Areas (List or Cards), Locations |
| Top of the page, with a photo, video or form | Hero (Centered, Standard or Form) |
| Two boxes side by side, three amounts, colored strip | Two Column, Case Results, Banner (Light or Royal) |
| "Bottom CTA" template, Gravity Forms | Case Review Form, Contact Form |

FAQ accordions, tables, quote boxes and blue text boxes have no widget in the Studio. Their content is kept as text. To give one a widget: add it to the Studio, then return it in `lib/elementor.mjs`. Numbered lists need no change there: add "Number" to the lists of `blockContent.tsx` and they stay numbered.

### What is missing

Each run, also with `--dry-run`, takes every text, image, video and link from the export and looks for it in the result. Read **`migration/output/MISSING.md`** before publishing: what was lost, what changed form, pages that differ because they were edited in the Studio, broken links, drafts, tracking scripts and unused images.

### What stays as it is

The script matches what is already in the dataset by type, language and slug. It matches testimonials by name and case results by title.

- **Pages built in the Studio** keep their sections: the Home Page and the About, Attorneys, News, Locations, Practice Areas and Testimonials pages. Pages, practice areas, news, videos and lawyers from an earlier run get their widgets only while their content is still what the migration wrote. Once someone edits it, or it has an edited draft, it stays. `--rebuild /faq` replaces one anyway, drafts included (repeat it for more pages).
- **Practice areas, lawyers, news and the other types** that already exist get the WordPress fields. Their body or bio follows the rule above. Images, the order and the short titles are written only where they are empty.
- **The Spanish Home Page, the Spanish Attorneys and News listing pages (`/es/abogados`, `/es/news`) and the Spanish Settings** start as a copy of the English ones, linked as translations. The copy is then translated with the Spanish pages of the old site (`lib/translate.mjs`): the widgets of each English and Spanish Elementor page are lined up, which gives the Spanish version of each text, paragraph and link. References point to the Spanish documents. Texts no Spanish page had stay in English and are listed under `untranslated` in `migration/output/report.json`.
- **The menus in the Settings** keep their items, titles and order. A missing link goes next to the neighbor it had on WordPress. One that an editor removes after a run doesn't come back when the script runs on the same computer. Footer links still in English in the Spanish Settings get their Spanish title and page. `MISSING.md` lists what was added and what differs, also for the phone, social links and offices.
- **The Practice Areas page** gets a card for each area the old page had and it doesn't. The rest of the page stays.
- **A Spanish copy made before** is translated again only while nobody has edited it in the Studio (it is still the English copy, or the last translation). Otherwise it's left alone with a warning. `--retranslate` replaces it anyway, drafts included.

Running it again is safe. It doesn't upload images twice or duplicate documents, and it updates the WordPress fields.

## After migrating: in the Studio

1. **Finish translating the copies:** the texts of the Spanish Home Page, `/es/abogados`, `/es/news` and the Spanish Settings that the old site had no Spanish for are still in English. They are listed under `untranslated` in `migration/output/report.json` (on the Home Page: the Puerto Rico Bowl banner, Recent News and the SMS consent text of the form).
2. **Check the generic pages:** they arrive with their sections and widgets. Check the FAQ page and the long guides first, since they had boxes the Studio has no widget for.
3. **Check the header and footer:** the Videos link needs a page with the slug `videos`, made in the Studio. The script warns in `MISSING.md` when a menu link has no page.
4. **Review the case results:** the type (settlement, verdict, award) is a guess from the wording, and "Short description" is empty. The 3 case results built in the Studio are not matched to WordPress ones. Delete or merge them.
5. **Lawyers:** the 18 new lawyers have no testimonials picked. Their order follows the old site. Check the office: it comes from the "primary office" address on WordPress.
6. **Forms:** the Gravity Forms of the old site are not migrated. The contact card and the case review section handle contact.
7. **Point the domain** (thesandersfirm.com) to Vercel when production looks right. The redirects then catch the old URLs.

## Result of the test runs on staging

The run on 2026-12-22, the first with widgets, converted 137 pages, lawyers, news and videos and uploaded 20 more images. All 298 page, lawyer and news URLs and a sample of the videos returned 200, and a second run changed no content.

The run on 2026-12-18 created or updated 1,611 documents and uploaded 195 images, with 0 warnings. On the local site pointed at staging, all 192 page URLs and the 266 lawyer, news and video URLs of the old site returned 200. Old case result, testimonial, category and slug URLs redirected. A second run uploaded nothing and created no duplicates.

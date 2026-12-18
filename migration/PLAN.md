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
| Other pages (About, FAQ, Contact, Privacy…) | Page, with one "One column" section | Same as before |
| Attorneys (19 English, 18 Spanish) | Lawyer | `/attorneys/<slug>`, `/es/abogados/<slug>` |
| News (39) | News | `/news/<slug>`, `/es/news/<slug>` |
| Case results (91) | Case Result | None. The old pages redirect to `/results` and `/es/veredictos` |
| Testimonials (49) | Testimonial | None. The old pages redirect to `/testimonials` and `/es` |
| Videos (190) | Video | `/videos/<slug>`, new pages with the transcript and related videos |
| Case, news and video categories | Case Category, News Category, Video Category | |
| Images used by the content (195) | Image assets | |
| Polylang translations | Translations, linked in the Studio's Translations menu | |
| Spanish menus | Spanish Settings: header and footer navigation | |
| Old slugs, category archives, case result and testimonial pages | Redirects (207) | Answered by `frontend/src/middleware.ts` |

Details by type:

- **Practice areas:** the intro, body, parent, related practice areas, office (from the location tag), card image, the short title from the menu, and the Yoast title and description.
- **Lawyers:** the role, phone, fax, email, office (found from the address), practice areas, the Education, Bar Admissions, Languages, Speaking/Events and Publications lists, the bio and the photo. The "Hear From Our Clients" badges are left out.
- **News:** the date, category, featured image and body.
- **Case results:** the amount ("$2.25M" becomes 2250000) and the type: verdict or award when the text says so, otherwise settlement. Also the description, the category, and the order (largest amount first).
- **Testimonials:** the name, title and review.
- **Videos:** the YouTube link, category, date, transcript, related videos and SEO.

Links in the content are changed to paths on this site (`https://thesandersfirm.com/about-us/` becomes `/about-us`). YouTube links become video embeds. Tables become one line per row. Elementor styles, forms and shortcodes are dropped.

### What stays as it is

The script matches what is already in the dataset by type, language and slug. It matches testimonials by name and case results by title.

- **Pages built in the Studio** keep their sections: the Home Page and the About, Attorneys, News, Locations, Practice Areas and Testimonials pages. The same goes for generic pages from an earlier run, so a page an editor restyled isn't overwritten.
- **Practice areas, lawyers, news and the other types** that already exist get the WordPress text. Images, the order and the short titles are written only where they are empty.
- **The Spanish Home Page, the Spanish Attorneys and News listing pages (`/es/abogados`, `/es/news`) and the Spanish Settings** start as a copy of the English ones, linked as translations. The copy is then translated with the Spanish pages of the old site (`lib/translate.mjs`): the widgets of each English and Spanish Elementor page are lined up, which gives the Spanish version of each text, paragraph and link. References point to the Spanish documents. Texts no Spanish page had stay in English and are listed under `untranslated` in `migration/output/report.json`.
- **A Spanish copy made before** is translated again only while nobody has edited it in the Studio (it is still the English copy, or the last translation). Otherwise it's left alone with a warning. `--retranslate` replaces it anyway, drafts included.

Running it again is safe. It doesn't upload images twice or duplicate documents, and it updates the WordPress fields.

## After migrating: in the Studio

1. **Finish translating the copies:** the texts of the Spanish Home Page, `/es/abogados`, `/es/news` and the Spanish Settings that the old site had no Spanish for are still in English. They are listed under `untranslated` in `migration/output/report.json` (on the Home Page: the Puerto Rico Bowl banner, Recent News and the SMS consent text of the form).
2. **Restyle the generic pages:** contact, FAQ, locations, privacy, terms, thank you and the four long guides came from Elementor layouts. They arrive as one column of text. Add a hero, the contact card, the location cards and so on, the way the About page is built.
3. **Check the English navigation:** the script fills only the Spanish menus. The English header and footer are still the ones built in the Studio. Link the new pages there if needed.
4. **Review the case results:** the type (settlement, verdict, award) is a guess from the wording, and "Short description" is empty. The 3 case results built in the Studio are not matched to WordPress ones. Delete or merge them.
5. **Lawyers:** the 18 new lawyers have no testimonials picked. Their order follows the old site. Check the office: it comes from the "primary office" address on WordPress.
6. **Forms:** the Gravity Forms of the old site are not migrated. The contact card and the case review section handle contact.
7. **Point the domain** (thesandersfirm.com) to Vercel when production looks right. The redirects then catch the old URLs.

## Result of the test run on staging

The run on 2026-12-18 created or updated 1,611 documents and uploaded 195 images, with 0 warnings. On the local site pointed at staging, all 192 page URLs and the 266 lawyer, news and video URLs of the old site returned 200. Old case result, testimonial, category and slug URLs redirected. A second run uploaded nothing and created no duplicates.

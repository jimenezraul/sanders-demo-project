# The Sanders Law Firm website

The new website of The Sanders Law Firm, moved from WordPress (thesandersfirm.com) to Sanity and Astro.

**Live site:** https://sanders-demo-project.vercel.app/

- `studio/`: Sanity Studio, where editors manage the content
- `frontend/`: the Astro site, deployed on Vercel
- `migration/`: the script that imports the old WordPress site

The site is in English and Spanish. Spanish pages are under `/es` and are linked to their English versions in the Studio's Translations menu.

## Run it locally

1. Copy `studio/.env.example` to `studio/.env` and `frontend/.env.example` to `frontend/.env`. Fill in the project ID, the dataset (`production`) and, in the frontend, `SANITY_API_READ_TOKEN`.
2. Install and start:

   ```shell
   npm install
   npm run dev
   ```

The site runs on http://localhost:4321 and the Studio on http://localhost:3333.

## UI kit

The UI kit shows every section and widget that editors can add to a page, with the settings to pick in the Studio to get each look. Use it to choose a layout before building a page.

To open it, go to the Studio's **Presentation** tool and visit `/ui-kit`. On the live site, `/ui-kit` gives a 404 to visitors, since it only opens in a preview.

- Switch between desktop, tablet and phone sizes to see each example at that width.
- Each example uses real content from the dataset, through the same queries as a page.
- When you add a section, a widget or a variant, add an example for it in `frontend/src/utils/ui-kit.ts`.

## Migrate from WordPress

The script copies the old site's pages, practice areas, lawyers, news, case results, testimonials, videos, images, translations, header and footer menus and redirects into Sanity. Running it more than once is safe: nothing is duplicated, and images are uploaded only once. [migration/PLAN.md](migration/PLAN.md) has the details of what moves where.

**1. Get ready**

- In WordPress, go to **Tools → Export → All content**. Save the file in `migration/`, named `thesanderslawfirm.WordPress.<date>.xml`.
- Deploy this code to Vercel first, so the live site has the new pages and redirects.
- Keep thesandersfirm.com online until the migration is done, because the images are downloaded from it.

**2. Add a write token**

Create a token at [sanity.io/manage](https://www.sanity.io/manage). Open your project, then **API → Tokens → Add API token**, and choose **Editor**. Save it in `migration/.env`:

```shell
SANITY_WRITE_TOKEN="<your token>"
```

Git ignores this file, so the token is never committed.

**3. Back up production**

```shell
cd studio && npx sanity dataset export production backup.tar.gz && cd ..
```

**4. Migrate**

```shell
npm run migrate --workspace=migration -- --dataset production
```

To see what would change without writing anything, add `--dry-run`. The changes are saved to `migration/output/`. Read `migration/output/MISSING.md` there: it lists everything that could not be moved, or was moved in another form.

If something goes wrong, restore the backup:

```shell
cd studio && npx sanity dataset import backup.tar.gz production --replace
```

**5. Finish in the Studio**

- Finish the Spanish copies. The Spanish Home Page, Settings, `/es/abogados` and `/es/news` are translated with the Spanish pages of the old site. The texts it had no Spanish for are listed under `untranslated` in `migration/output/report.json`. Add `--retranslate` to replace a copy that was edited in the Studio.
- Check the pages that came from Elementor (FAQ, privacy, terms, the guides). They arrive with sections and widgets. A page edited in the Studio is left alone: add `--rebuild /faq` to replace it with the WordPress version.
- Check the case result types and the lawyers' offices and order.
- When everything looks right, point thesandersfirm.com to Vercel. Old URLs then redirect to the new ones.

To test the migration on a copy first, run it with `--dataset staging`. See [migration/PLAN.md](migration/PLAN.md) for how to create that copy.

## Deploy

- **Studio:** `npm run deploy --workspace=studio`
- **Site:** push to GitHub. Vercel builds the `frontend` folder.

Environment variables needed on the deployed site and Studio:

| Where | Variable | Value |
| --- | --- | --- |
| Vercel | `PUBLIC_SANITY_STUDIO_PROJECT_ID`, `PUBLIC_SANITY_STUDIO_DATASET` | The project and dataset |
| Vercel | `SANITY_API_READ_TOKEN` | A Viewer token, for draft previews |
| Vercel | `PUBLIC_SANITY_STUDIO_URL` | The deployed Studio URL, for the "Open in Studio" links |
| Studio | `SANITY_STUDIO_PREVIEW_URL` | https://sanders-demo-project.vercel.app |

## Draft previews

Visitors see published content. Drafts show only when the site is opened from the Studio's Presentation tool:

1. The Studio opens `/api/preview/enable` with a short-lived secret that only a logged-in user can create.
2. The site checks the secret with Sanity and sets a signed cookie that lasts 12 hours.
3. `frontend/src/middleware.ts` reads the cookie, and the pages then load drafts.

Changing `SANITY_API_READ_TOKEN` ends all open previews. In local development, `PUBLIC_SANITY_VISUAL_EDITING_ENABLED="true"` always shows drafts.

## Resources

- [Sanity documentation](https://www.sanity.io/docs/)
- [Astro documentation](https://docs.astro.build/)

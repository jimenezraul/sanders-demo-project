# The Sanders Law Firm: Astro + Sanity

The new website of The Sanders Law Firm, moving from WordPress (thesandersfirm.com) to Sanity and Astro.

**Live site:** https://sanders-demo-project.vercel.app/

This project includes an [Astro](https://astro.build/) app with a [Sanity Studio](https://www.sanity.io/) – an open-source React application that connects to your Sanity project’s hosted dataset. The Studio is configured locally and can then be deployed for content collaboration.

## Features

- Fetch content as data from [the Sanity Content Lake](https://www.sanity.io/docs/datastore)
- [Visual Editing](https://www.sanity.io/docs/visual-editing) with click-to-edit overlays powered by the [Presentation tool](https://www.sanity.io/docs/visual-editing/configuring-the-presentation-tool)
- Render block content with [Portable Text](https://www.sanity.io/docs/presenting-block-text)
- Manage and create content with the intuitive [Sanity Studio](https://www.sanity.io/docs/sanity-studio)
- Crop and render images with [Sanity Image URLs](https://www.sanity.io/docs/presenting-images)
- Optimized images with automatic WebP/AVIF format selection, responsive `srcset`, and no layout shift
- SEO-ready with `<meta>` description, Open Graph, and Twitter Card tags on every page, with per-post overrides via a dedicated SEO field in the Studio
- Custom 404 page for missing posts and invalid routes

## Site

https://sanders-demo-project.vercel.app/

- English and Spanish, with the Spanish pages under `/es` and linked to their English versions in the Studio's Translations menu
- Pages and practice areas keep the URLs of the old site, including nested ones like `/new-york-car-accident-lawyer/drunk-driving`
- Lawyers at `/attorneys/<slug>` (`/es/abogados/<slug>`), news at `/news/<slug>` (`/es/news/<slug>`), videos at `/videos/<slug>`
- Old URLs are redirected by the Redirect documents in the Studio

## Migrating from WordPress

`migration/` holds the script that moves the content of the old WordPress site into Sanity. [migration/PLAN.md](migration/PLAN.md) says what moves where, what is needed first and what to finish in the Studio afterwards.

### 1. Before you start

- Export the old site: in WordPress, **Tools → Export → All content**. Save the file as `migration/thesanderslawfirm.WordPress.<date>.xml`, or pass its path with `--file`. Git ignores the file because it lists the old site's user accounts.
- Keep thesandersfirm.com online until the migration is finished, since the images are downloaded from it.
- Deploy the Studio and the site from this branch first, so they know the new fields and routes (videos, nested page URLs, redirects).
- Install the packages at the repo root: `npm install`. The script is the `migration` workspace.

### 2. Get a write token

The script needs a token with Editor rights. Create one at [sanity.io/manage](https://www.sanity.io/manage) → your project → **API → Tokens → Add API token** (permissions: Editor), and keep it in your shell only:

```shell
export SANITY_WRITE_TOKEN="<your token>"
```

Or use the token of your CLI login: `export SANITY_WRITE_TOKEN=$(cd studio && npx sanity debug --secrets | sed -nE "s/.*Auth token: *'?([^' ]+)'?.*/\1/p")`.

The project ID comes from `studio/.env`. Never commit the token.

### 3. Make a staging copy of production

The free plan can't copy datasets directly, so export and import:

```shell
cd studio
npx sanity dataset create staging --visibility private
npx sanity dataset export production production.tar.gz
npx sanity dataset import production.tar.gz staging
```

To start over later, import again with `--replace`, or delete the dataset with `npx sanity dataset delete staging`.

### 4. Try it without writing

```shell
npm run migrate --workspace=migration -- --dataset staging --dry-run
```

A dry run reads the dataset and writes nothing (the read token in `frontend/.env` is enough). It saves every change it would make to `migration/output/mutations.ndjson` and the counts and warnings to `migration/output/report.json`.

### 5. Migrate staging

```shell
npm run migrate --workspace=migration -- --dataset staging
```

It takes a few minutes, most of it uploading the images. Running it again is safe: images aren't uploaded twice, documents aren't duplicated, and fields that editors fill in (images, order, short titles) aren't overwritten. Add `--skip-images` to reuse only the images uploaded before.

### 6. Check staging

Run the site and the Studio on staging data:

```shell
PUBLIC_SANITY_STUDIO_DATASET=staging npm run dev --workspace=frontend
SANITY_STUDIO_DATASET=staging npm run dev --workspace=studio
```

Open a few pages of each kind: a practice area and its Spanish version, a lawyer, a news article, `/videos`, the Spanish home `/es`. Then open some old URLs, like `/attorneys/meet-daniel-kim` or `/es/case-result/...`, to see the redirects.

### 7. Migrate production

When staging looks right, export production as a backup, then run the same command:

```shell
cd studio && npx sanity dataset export production backup-before-migration.tar.gz && cd ..
npm run migrate --workspace=migration -- --dataset production
```

If something goes wrong, restore the backup with `npx sanity dataset import backup-before-migration.tar.gz production --replace`.

### 8. Finish in the Studio and go live

1. Translate the Spanish copies: the Spanish Home Page, `/es/abogados`, `/es/news` and the Spanish Settings start with the English text.
2. Restyle the pages that came from Elementor layouts (contact, FAQ, locations, privacy, terms, the guides). They arrive as one column of text.
3. Review the case result types, the English navigation and the lawyers' offices and order. See the list in [migration/PLAN.md](migration/PLAN.md#after-migrating-in-the-studio).
4. Check https://sanders-demo-project.vercel.app/, then point thesandersfirm.com to the Vercel project. The redirects catch the old URLs from then on.

## Getting Started

### Install the template

#### 1. Initialize template with Sanity CLI

Run the command in your Terminal to initialize this template on your local computer.

See the documentation if you are [having issues with the CLI](https://www.sanity.io/help/cli-errors).

```shell
npm create sanity@latest -- --template sanity-io/sanity-template-astro-clean
```

#### 2. Run Studio and Astro app locally

Navigate to the template directory using `cd <your app name>`, and start the development servers by running the following command

```shell
npm run dev
```

#### 3. Open the app and sign in to the Studio

Open the Astro app running locally in your browser on [http://localhost:4321](http://localhost:4321).

Open the Studio running locally in your browser on [http://localhost:3333](http://localhost:3333). You should now see a screen prompting you to log in to the Studio. Use the same service (Google, GitHub, or email) that you used when you logged in to the CLI.

### Adding content with Sanity

#### 1. Publish your first document

The template comes pre-defined with a schema containing a `Post` document type.

From the Studio, click "+ Create" and select the `Post` document type. Go ahead and create and publish the document.

Your content should now appear in your Astro app ([http://localhost:4321](http://localhost:4321))

#### 2. Extending the Sanity schema

The schema for the `Post` document type is defined in the `studio/src/schemaTypes/documents/post.ts` file. You can [add more document types](https://www.sanity.io/docs/schema-types) to the schema to suit your needs.

### Deploying your application and inviting editors

#### 1. Deploy Sanity Studio

Your Astro frontend (`/frontend`) and Sanity Studio (`/studio`) are still only running on your local computer.

Back in your Studio directory (`/studio`), run the following command to deploy your Sanity Studio.

```shell
cd studio/
npx sanity deploy
```

#### 2. Deploy Astro app to Vercel

You have the freedom to deploy your Astro app to your hosting provider of choice. With Vercel and GitHub being a popular choice, we'll cover the basics of that approach.

1. Create a GitHub repository from this project. [Learn more](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github).
2. Create a new Vercel project and connect it to your Github repository.
3. Set the `Root Directory` to your Astro app.
4. Configure your Environment Variables.

#### 3. Invite a collaborator

Now that you’ve deployed your Astro application and Sanity Studio, you can optionally invite a collaborator to your Studio. Open up [Manage](https://www.sanity.io/manage), select your project and click "Invite project members"

They will be able to access the deployed Studio, where you can collaborate together on creating content.

## Environment variables

`PUBLIC_SANITY_STUDIO_URL` in `frontend/.env` is intentionally blank for local development (it defaults to `http://localhost:3333`). Before deploying to production, set it to your deployed Studio URL (e.g. `https://your-studio.sanity.studio`). Stega encoding uses this value to generate "Open in Studio" links from the visual editing overlays — leaving it blank in production will cause those links to point to localhost instead of the live Studio.

`PUBLIC_SANITY_VISUAL_EDITING_ENABLED="true"` always shows drafts in local development. A deployed site ignores it.

## Draft previews

Visitors get published content. Drafts show only when the site is opened from Presentation:

1. The Studio opens `/api/preview/enable` with a short-lived secret that only a logged-in user can create.
2. The site checks the secret with Sanity and sets a signed cookie that lasts 12 hours.
3. `frontend/src/middleware.ts` reads the cookie and sets `Astro.locals.preview`. Pages pass it to the queries in `frontend/src/utils/sanity.ts`.

A deployed site needs `SANITY_API_READ_TOKEN` and `PUBLIC_SANITY_STUDIO_URL`, and the deployed Studio needs `SANITY_STUDIO_PREVIEW_URL` set to the site's URL. Changing the token ends all open previews.

## Visual Editing notes

Stega encoding handles **string fields** (e.g. `title`, `excerpt`) automatically — invisible metadata is embedded in the string values returned by the Sanity client, and the visual editing overlay detects them in the DOM.

**Non-string fields** (objects and arrays) are not stega-encodable and require explicit `data-sanity` attributes on their rendered elements. Use `createDataAttribute` from `@sanity/visual-editing-csm` to generate these:

```ts
import { createDataAttribute } from "@sanity/visual-editing-csm";

const dataAttr = createDataAttribute({
  projectId: "your-project-id",
  dataset: "production",
  baseUrl: "http://localhost:3333", // studio URL
  id: post._id,
  type: post._type,
});
```

Then attach to the relevant element:

```html
<!-- image (object reference) -->
<img data-sanity={dataAttr.scope("mainImage").toString()} ... />

<!-- body (PortableText array) -->
<div data-sanity={dataAttr.scope("body").toString()}>...</div>
```

## Resources

- [Sanity documentation](https://www.sanity.io/docs/)
- [Astro documentation](https://docs.astro.build/en/getting-started/)
- [Join the Sanity Community](https://snty.link/community)
- [Learn Sanity](https://www.sanity.io/learn)
- [Visual Editing with Astro and Sanity](https://www.sanity.io/guides/sanity-astro-blog)

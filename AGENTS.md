# AGENTS.md

Website of The Sanders Law Firm (live: https://sanders-demo-project.vercel.app/), moved from WordPress. npm workspaces: `studio/` (Sanity Studio), `frontend/` (Astro, server output, Vercel adapter) and `migration/` (the WordPress import script). Node >= 22.12. Setup, deployment and visual editing notes are in [README.md](README.md).

## Layout

- `studio/sanity.config.ts`: Studio config (structure, presentation, vision, code-input plugins)
- `studio/src/schemaTypes/`: schema types, registered in `index.ts` (`documents/post.ts`, `objects/blockContent.tsx`, `objects/seo.ts`)
- `frontend/astro.config.mjs`: `@sanity/astro` integration (project ID, dataset, API version, stega)
- `frontend/src/utils/sanity.ts`: GROQ queries, the `loadQuery` helper and result types, using the `sanity:client` module from `@sanity/astro`
- `frontend/src/utils/image.ts`: image URL builder
- `frontend/src/pages/`: routes (`index.astro`, `post/[slug].astro`, `404.astro`)
- `frontend/src/pages/[...slug].astro` and `es/[...slug].astro`: pages and practice areas. Slugs can include a parent (`about/team`) to keep the old site's URLs
- `frontend/src/middleware.ts`: language, draft previews and the Redirect documents (`frontend/src/utils/redirects.ts`)
- `migration/`: `migrate.mjs` imports the WordPress export into a dataset. See `migration/PLAN.md` and the README. Run it on a staging dataset before production

## Setup and commands

- Env: if `studio/.env` or `frontend/.env` is missing (a raw git clone), copy it from its `.env.example`, then set the project ID and dataset (both files) and `SANITY_API_READ_TOKEN` (frontend).
- `npm install` at the repo root
- `npm run dev`: frontend on http://localhost:4321 and Studio on http://localhost:3333
- `npm run build --workspace=frontend`: `astro check`, `tsc --noEmit`, `astro build`
- `npm run build --workspace=studio`, `npm run deploy --workspace=studio`

There are no test, lint or typegen scripts. Types for query results are hand-written in `frontend/src/utils/sanity.ts`; keep them in sync with the schema.

## Current docs

Your training data may be out of date. Check these first:

- Sanity: https://www.sanity.io/docs/llms.txt
- Astro: https://docs.astro.build
- Sanity MCP server: `npx sanity@latest mcp configure`

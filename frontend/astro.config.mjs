// Loading environment variables from .env files
// https://docs.astro.build/en/guides/configuring-astro/#environment-variables
import { loadEnv } from "vite";
const {
  PUBLIC_SANITY_STUDIO_PROJECT_ID,
  PUBLIC_SANITY_STUDIO_DATASET,
  PUBLIC_SANITY_STUDIO_URL,
} = loadEnv(import.meta.env.MODE, process.cwd(), "");
import { defineConfig, fontProviders } from "astro/config";

const projectId = PUBLIC_SANITY_STUDIO_PROJECT_ID;
const dataset = PUBLIC_SANITY_STUDIO_DATASET;
const studioUrl = PUBLIC_SANITY_STUDIO_URL || "http://localhost:3333";

import sanity from "@sanity/astro";
import react from "@astrojs/react";

// Change this depending on your hosting provider (Vercel, Netlify etc)
// https://docs.astro.build/en/guides/server-side-rendering/#adding-an-adapter
import vercel from "@astrojs/vercel";

import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  // Set to 'server' for Visual Editing and on-demand rendering
  // Requires an adapter for deployment (Vercel, Netlify, Cloudflare, Node, etc.)
  output: "server",
  adapter: vercel(),
  integrations: [
    sanity({
      projectId,
      dataset,
      // studioBasePath: "/admin",
      // Set useCdn to false if you're building statically.
      useCdn: false,
      apiVersion: "2026-03-26", // Set to date of setup to use the latest API version
      stega: {
        studioUrl,
      },
    }),
    react(), // Required for Sanity Studio
  ],
  // Video covers are resized and converted to WebP on this site. Used in VideoPlayer.astro
  image: { domains: ["i.ytimg.com"] },
  // Downloaded at build time and served from this site. Used in src/styles/global.css
  fonts: [
    { name: "Inter", cssVariable: "--font-inter", weights: [500, 700, 800], fallbacks: ["sans-serif"] },
    { name: "Montserrat", cssVariable: "--font-montserrat", weights: [400, 500, 600, 700, 800, 900], fallbacks: ["sans-serif"] },
    { name: "Baskervville", cssVariable: "--font-baskervville", weights: [400, 600, 700], fallbacks: ["serif"] },
    { name: "PT Serif", cssVariable: "--font-pt-serif", weights: [400, 700], styles: ["normal", "italic"], fallbacks: ["serif"] },
    { name: "IBM Plex Mono", cssVariable: "--font-ibm-plex-mono", weights: [500, 700], fallbacks: ["monospace"] },
  ].map((font) => ({ styles: ["normal"], subsets: ["latin", "latin-ext"], ...font, provider: fontProviders.google() })),
  vite: {
    optimizeDeps: {
      include: [
        "react/compiler-runtime",
        "lodash/isObject.js",
        "lodash/groupBy.js",
        "lodash/keyBy.js",
        "lodash/partition.js",
        "lodash/sortedIndex.js",
      ],
    },

    plugins: [tailwindcss()],
  },
});
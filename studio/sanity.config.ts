import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {codeInput} from '@sanity/code-input'
import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'
import {schemaTypes} from './src/schemaTypes'
import {structure} from './src/structure'
import {OpenPreviewButton} from './src/components/OpenPreviewButton'
import {previewTypes} from './src/utils/preview-path'

// Environment variables for project configuration
const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'your-projectID'
const dataset = process.env.SANITY_STUDIO_DATASET || 'production'

// Presentation Preview URL
const previewUrl = process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:4321'

export default defineConfig({
  name: 'sanity-template-astro-clean',
  title: 'Demo Project',
  projectId,
  dataset,
  plugins: [
    structureTool({structure}),
    presentationTool({
      previewUrl: {
        initial: previewUrl,
        // Shows drafts on the site only when it's opened from here
        previewMode: {enable: '/api/preview/enable', disable: '/api/preview/disable'},
      },
      resolve: {
        // Maps a URL in the preview to the corresponding Sanity document,
        // so opening /post/my-slug in Presentation opens that post in the sidebar.
        mainDocuments: defineDocuments([
          {
            route: '/post/:slug',
            filter: ({params}) => `_type == "post" && slug.current == "${params.slug}"`,
          },
          {
            route: '/attorneys/:slug',
            filter: ({params}) => `_type == "lawyer" && slug.current == "${params.slug}"`,
          },
          {
            route: '/news/:slug',
            filter: ({params}) => `_type == "news" && slug.current == "${params.slug}"`,
          },
          {
            route: '/',
            filter: () => `_type == "homePage" && _id == "homePage"`,
          },
          {
            // The UI kit is built in code, so it has no document. Must stay above /:slug
            route: '/ui-kit',
            resolve: () => undefined,
          },
          {
            route: '/:slug',
            filter: ({params}) => `_type in ["page", "practiceArea"] && slug.current == "${params.slug}"`,
          },
        ]),
        // Maps page and post documents to their preview URLs,
        // so editors can jump straight to the preview from the Studio.
        locations: {
          homePage: defineLocations({
            message: 'This document is used to render the home page',
            locations: [{title: 'Home', href: '/'}],
          }),
          page: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug
                ? [{title: doc?.title || 'Untitled', href: doc.slug === '/' ? '/' : `/${doc.slug}`}]
                : [],
            }),
          }),
          practiceArea: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug ? [{title: doc?.title || 'Untitled', href: `/${doc.slug}`}] : [],
            }),
          }),
          lawyer: defineLocations({
            select: {name: 'name', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    {title: doc?.name || 'Untitled', href: `/attorneys/${doc.slug}`},
                    {title: 'Attorneys', href: '/attorneys'},
                  ]
                : [],
            }),
          }),
          news: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    {title: doc?.title || 'Untitled', href: `/news/${doc.slug}`},
                    {title: 'News', href: '/news'},
                  ]
                : [],
            }),
          }),
          post: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug
                ? [{title: doc?.title || 'Untitled', href: `/post/${doc.slug}`}]
                : [],
            }),
          }),
        },
      },
    }),
    visionTool(),
    codeInput(),
  ],
  schema: {types: schemaTypes},
  document: {
    // Sanity's only slot for a custom button in the document header
    unstable_languageFilter: (prev, {schemaType}) =>
      previewTypes.includes(schemaType) ? [...prev, OpenPreviewButton] : prev,
  },
})

import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {codeInput} from '@sanity/code-input'
import {documentInternationalization} from '@sanity/document-internationalization'
import {defineDocuments, defineLocations, presentationTool} from 'sanity/presentation'
import {schemaTypes} from './src/schemaTypes'
import {structure} from './src/structure'
import {OpenPreviewButton} from './src/components/OpenPreviewButton'
import {getListingPath, getPreviewPath, languagePrefix, previewTypes} from './src/utils/preview-path'
import {defaultLanguage, languages, languageOf, routeSegments, translatedTypes} from './src/i18n'

// Environment variables for project configuration
const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'your-projectID'
const dataset = process.env.SANITY_STUDIO_DATASET || 'production'

// Presentation Preview URL
const previewUrl = process.env.SANITY_STUDIO_PREVIEW_URL || 'http://localhost:4321'

// Singletons: one document per language, opened from the Structure, never created from the + menu
const singletonTypes = ['homePage', 'settings']

// A URL parameter that can span segments, like "parent/child", comes as a list
const joinParam = (value: string | string[]) => (Array.isArray(value) ? value.join('/') : value)

// Maps the URLs of one language to its documents. English URLs have no prefix
const routesForLanguage = (language: string) => {
  const prefix = languagePrefix(language)
  const inLanguage = `${languageOf} == "${language}"`
  const routes = [
    ...Object.entries(routeSegments).map(([type, segments]) => ({
      route: `${prefix}/${segments[language]}/:slug`,
      filter: ({params}: {params: Record<string, string>}) =>
        `_type == "${type}" && slug.current == "${params.slug}" && ${inLanguage}`,
    })),
    {
      route: prefix || '/',
      filter: () => `_type == "homePage" && ${inLanguage}`,
    },
  ]
  return {
    routes,
    // Pages can sit under a parent, like /new-york-car-accident-lawyer/hit-and-run
    page: {
      route: `${prefix}/:slug+`,
      filter: ({params}: {params: Record<string, string | string[]>}) =>
        `_type in ["page", "practiceArea"] && slug.current == "${joinParam(params.slug)}" && ${inLanguage}`,
    },
  }
}

const otherLanguages = languages.filter((language) => language.id !== defaultLanguage)
const english = routesForLanguage(defaultLanguage)
const translated = otherLanguages.map((language) => routesForLanguage(language.id))

// A document's own page, then its listing (like /attorneys) when it has one
const pageLocations = (type: string) =>
  defineLocations({
    select: {title: 'title', name: 'name', slug: 'slug.current', language: 'language'},
    resolve: (doc) => {
      const href = getPreviewPath(type, doc?.slug, doc?.language)
      if (!href) return {locations: []}
      const listing = getListingPath(type, doc?.language)
      return {
        locations: [
          {title: doc?.title || doc?.name || 'Untitled', href},
          ...(listing ? [{title: listing, href: listing}] : []),
        ],
      }
    },
  })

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
        // so opening /news/my-slug in Presentation opens that article in the sidebar.
        // The more specific routes come first: /es/... before /:slug
        mainDocuments: defineDocuments([
          {
            route: '/post/:slug',
            filter: ({params}) => `_type == "post" && slug.current == "${params.slug}"`,
          },
          ...translated.flatMap((language) => [...language.routes, language.page]),
          ...english.routes,
          {
            route: '/videos/:slug',
            filter: ({params}) => `_type == "video" && slug.current == "${params.slug}"`,
          },
          {
            // The video list is built in code
            route: '/videos',
            resolve: () => undefined,
          },
          {
            // The UI kit is built in code, so it has no document. Must stay above /:slug
            route: '/ui-kit',
            resolve: () => undefined,
          },
          english.page,
        ]),
        // Maps documents to their preview URLs,
        // so editors can jump straight to the preview from the Studio.
        locations: {
          homePage: defineLocations({
            select: {language: 'language'},
            resolve: (doc) => ({
              message: 'This document is used to render the home page',
              locations: [{title: 'Home', href: getPreviewPath('homePage', undefined, doc?.language)!}],
            }),
          }),
          page: pageLocations('page'),
          practiceArea: pageLocations('practiceArea'),
          lawyer: pageLocations('lawyer'),
          news: pageLocations('news'),
          video: defineLocations({
            select: {title: 'title', slug: 'slug.current'},
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    {title: doc.title || 'Untitled', href: `/videos/${doc.slug}`},
                    {title: 'Videos', href: '/videos'},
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
    // Adds the Translations button: makes a linked copy of a document in another language
    documentInternationalization({
      supportedLanguages: languages,
      schemaTypes: translatedTypes,
    }),
    visionTool(),
    codeInput(),
  ],
  schema: {types: schemaTypes},
  document: {
    // Sanity's only slot for a custom button in the document header
    unstable_languageFilter: (prev, {schemaType}) =>
      previewTypes.includes(schemaType) ? [...prev, OpenPreviewButton] : prev,
    // The + menu only offers documents with a language ("English Page", "Español Page"),
    // and no singletons: those are opened from the Structure
    newDocumentOptions: (prev, {creationContext}) =>
      creationContext.type === 'global'
        ? prev.filter(
            ({templateId}) =>
              !translatedTypes.includes(templateId) &&
              !singletonTypes.some((type) => templateId.startsWith(`${type}-`)),
          )
        : prev,
  },
})

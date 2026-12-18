import {defineField, getPublishedId} from 'sanity'
import type {ReferenceFilterResolver, SanityDocument, SlugIsUniqueValidator} from 'sanity'

// The site's languages. English is the default and has no prefix in the URL; the others are
// served under /<id>, like /es/about. Keep in step with frontend/src/utils/i18n.ts
export const languages = [
  {id: 'en', title: 'English'},
  {id: 'es', title: 'Español'},
]

export const defaultLanguage = 'en'

// Document types with one document per language, linked by the Translations button.
// Each needs the `languageField` below
export const translatedTypes = [
  'homePage',
  'page',
  'practiceArea',
  'news',
  'lawyer',
  'settings',
  'testimonial',
  'caseResult',
]

// The language of a document, set by the plugin when the document is created or translated.
// Documents created before translations existed have none, and count as English
export const languageField = defineField({
  name: 'language',
  title: 'Language',
  type: 'string',
  readOnly: true,
  hidden: true,
})

// The URL segment of each document type with a prefix, per language. "attorneys" in English
// becomes "abogados" in Spanish: /attorneys/jane-doe and /es/abogados/jane-doe.
// The same URLs as the old WordPress site
export const routeSegments: Record<string, Record<string, string>> = {
  lawyer: {en: 'attorneys', es: 'abogados'},
  news: {en: 'news', es: 'news'},
}

// GROQ for "the document's language", with English for documents saved before translations
export const languageOf = `coalesce(language, "${defaultLanguage}")`

const documentLanguage = (document: SanityDocument | undefined) =>
  typeof document?.language === 'string' ? document.language : defaultLanguage

// For reference fields: only lists documents in the language of the document being edited,
// so a Spanish page links to Spanish pages
export const sameLanguageFilter: ReferenceFilterResolver = ({document}) => ({
  filter: `${languageOf} == $language`,
  params: {language: documentLanguage(document)},
})

// The same, and only published documents: for links that would be empty until the document
// is published, like the menu. The picker searches drafts and published documents together, so
// leaving out the drafts and release versions leaves the published ones
export const publishedInSameLanguageFilter: ReferenceFilterResolver = (context) => {
  const {filter, params} = sameLanguageFilter(context) as {filter: string; params: Record<string, unknown>}
  return {filter: `${filter} && !(_id in path("drafts.**")) && !(_id in path("versions.**"))`, params}
}

// A slug only has to be unique among documents of the same type and language, since a
// translation can keep the slug of the original: /about and /es/about.
// The same query as Sanity's own check, with the language added
export const isUniqueInLanguage: SlugIsUniqueValidator = async (slug, {document, getClient}) => {
  if (!document) return true
  return getClient({apiVersion: '2025-02-19'})
    .withConfig({perspective: 'raw'})
    .fetch<boolean>(
      `!defined(*[
        _type == $type &&
        !sanity::versionOf($published) &&
        slug.current == $slug &&
        ${languageOf} == $language
      ][0]._id)`,
      {type: document._type, published: getPublishedId(document._id), slug, language: documentLanguage(document)},
    )
}

import {defaultLanguage, routeSegments} from '../i18n'

// Document types that have their own page on the site
export const previewTypes = ['homePage', 'page', 'practiceArea', 'lawyer', 'news', 'video']

// "/es" for Spanish, nothing for English
export function languagePrefix(language?: string): string {
  return language && language !== defaultLanguage ? `/${language}` : ''
}

// The URL of a listing like /attorneys or /es/abogados, for documents with a URL segment
export function getListingPath(type: string, language?: string): string | undefined {
  const segment = routeSegments[type]?.[language || defaultLanguage]
  return segment ? `${languagePrefix(language)}/${segment}` : undefined
}

// The URL of a document on the site. Mirrors frontend/src/utils/i18n.ts
export function getPreviewPath(type: string, slug?: string, language?: string): string | undefined {
  const prefix = languagePrefix(language)
  if (type === 'homePage') return prefix || '/'
  if (!slug || !previewTypes.includes(type)) return undefined
  // Videos are in English only
  if (type === 'video') return `/videos/${slug}`
  const listing = getListingPath(type, language)
  if (listing) return `${listing}/${slug}`
  return slug === '/' ? prefix || '/' : `${prefix}/${slug}`
}

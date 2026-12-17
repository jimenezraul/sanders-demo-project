// Document types that have their own page on the site
export const previewTypes = ['homePage', 'page', 'practiceArea', 'lawyer', 'news']

// The URL of a document on the site
export function getPreviewPath(type: string, slug?: string): string | undefined {
  if (type === 'homePage') return '/'
  if (!slug || !previewTypes.includes(type)) return undefined
  if (type === 'lawyer') return `/attorneys/${slug}`
  if (type === 'news') return `/news/${slug}`
  return slug === '/' ? '/' : `/${slug}`
}

import { defineArrayMember, defineField, defineType } from 'sanity'
import { publishedInSameLanguageFilter } from '../../i18n'

type LinkParent = { linkType?: 'page' | 'url' | 'none'; children?: unknown[] } | undefined

// Links saved before Link To existed have none, and use the URL
const isPage = (parent: unknown) => (parent as LinkParent)?.linkType === 'page'
// A menu item that only opens its dropdown
const isNone = (parent: unknown) => (parent as LinkParent)?.linkType === 'none'
// An item with dropdown links can go without a link of its own
const hasDropdown = (parent: unknown) => Boolean((parent as LinkParent)?.children?.length)

// navigation link items that can be in the navigation menu, or in a dropdown under another item. They can link to a page, a URL, or have no link and only open their dropdown.
const linkItems = [
  { type: 'page' },
  { type: 'practiceArea' },
  { type: 'news' },
  { type: 'video' },
] as const

// The fields of every menu link: a page picked from the site, or a URL. Menu items can also
// have no link, and only open their dropdown
const linkFields = ({ withNone = false } = {}) => [
  defineField({
    name: 'title',
    title: 'Title',
    type: 'string',
    validation: (Rule) => Rule.required(),
  }),
  defineField({
    name: 'linkType',
    title: 'Link To',
    type: 'string',
    options: {
      list: [
        { title: 'Page', value: 'page' },
        { title: 'URL', value: 'url' },
        ...(withNone ? [{ title: 'None', value: 'none' }] : []),
      ],
      layout: 'radio',
      direction: 'horizontal',
    },
    initialValue: 'page',
    validation: (Rule) =>
      Rule.custom((linkType, { parent }) =>
        linkType !== 'none' || hasDropdown(parent) ? true : 'Add dropdown links, or this item is hidden',
      ).warning(),
  }),
  defineField({
    name: 'page',
    title: 'Page',
    type: 'reference',
    description: 'Only published pages are listed. The link follows the page if its slug changes.',
    to: [...linkItems.map((item) => ({ type: item.type }))],
    options: { disableNew: true, filter: publishedInSameLanguageFilter },
    hidden: ({ parent }) => !isPage(parent),
    validation: (Rule) =>
      Rule.custom((page, { parent }) => (!isPage(parent) || page || hasDropdown(parent) ? true : 'Pick a page')),
  }),
  defineField({
    name: 'url',
    title: 'URL',
    type: 'url',
    description: 'A full URL like https://example.com, or a path on this site like /about',
    hidden: ({ parent }) => isPage(parent) || isNone(parent),
    validation: (Rule) =>
      Rule.uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] }).custom((url, { parent }) =>
        isPage(parent) || isNone(parent) || url || hasDropdown(parent) ? true : 'Add a URL',
      ),
  }),
]

const previewSelect = {
  title: 'title',
  linkType: 'linkType',
  url: 'url',
  pageTitle: 'page.title',
}
const linkLabel = ({ linkType, url, pageTitle }: Record<string, string | undefined>) =>
  linkType === 'page' ? pageTitle : linkType === 'none' ? 'No link' : url

export default defineType({
  name: 'navigationItem',
  title: 'Navigation Item',
  type: 'object',
  fields: [
    ...linkFields({ withNone: true }),
    defineField({
      name: 'children',
      title: 'Dropdown Links',
      description: 'Optional. Shown in a dropdown under this item in the header. The item itself can then go without a link.',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'navigationChild',
          title: 'Dropdown Link',
          type: 'object',
          fields: linkFields(),
          preview: {
            select: previewSelect,
            prepare: (selection) => ({ title: selection.title, subtitle: linkLabel(selection) }),
          },
        }),
      ],
    }),
  ],
  preview: {
    select: { ...previewSelect, children: 'children' },
    prepare: ({ children, ...selection }) => ({
      title: selection.title,
      subtitle: [linkLabel(selection), children?.length ? `${children.length} dropdown links` : null]
        .filter(Boolean)
        .join(' · '),
    }),
  },
})

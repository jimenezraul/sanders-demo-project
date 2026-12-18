import {defineArrayMember, defineField, defineType} from 'sanity'
import {sameLanguageFilter} from '../../i18n'

type LinkParent = {linkType?: 'page' | 'url'; children?: unknown[]} | undefined

// Links saved before Link To existed have none, and use the URL
const isPage = (parent: unknown) => (parent as LinkParent)?.linkType === 'page'
// An item with dropdown links can go without a link of its own
const hasDropdown = (parent: unknown) => Boolean((parent as LinkParent)?.children?.length)

// The fields of every menu link: a page picked from the site, or a URL
const linkFields = [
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
        {title: 'Page', value: 'page'},
        {title: 'URL', value: 'url'},
      ],
      layout: 'radio',
      direction: 'horizontal',
    },
    initialValue: 'page',
  }),
  defineField({
    name: 'page',
    title: 'Page',
    type: 'reference',
    description: 'The link follows the page if its slug changes. Publish the page before publishing the Settings.',
    to: [{type: 'page'}, {type: 'practiceArea'}],
    options: {disableNew: true, filter: sameLanguageFilter},
    hidden: ({parent}) => !isPage(parent),
    validation: (Rule) =>
      Rule.custom((page, {parent}) => (!isPage(parent) || page || hasDropdown(parent) ? true : 'Pick a page')),
  }),
  defineField({
    name: 'url',
    title: 'URL',
    type: 'url',
    description: 'A full URL like https://example.com, or a path on this site like /about',
    hidden: ({parent}) => isPage(parent),
    validation: (Rule) =>
      Rule.uri({allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel']}).custom((url, {parent}) =>
        isPage(parent) || url || hasDropdown(parent) ? true : 'Add a URL',
      ),
  }),
]

const previewSelect = {
  title: 'title',
  linkType: 'linkType',
  url: 'url',
  pageTitle: 'page.title',
}
const linkLabel = ({linkType, url, pageTitle}: Record<string, string | undefined>) =>
  linkType === 'page' ? pageTitle : url

export default defineType({
  name: 'navigationItem',
  title: 'Navigation Item',
  type: 'object',
  fields: [
    ...linkFields,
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
          fields: linkFields,
          preview: {
            select: previewSelect,
            prepare: (selection) => ({title: selection.title, subtitle: linkLabel(selection)}),
          },
        }),
      ],
    }),
  ],
  preview: {
    select: {...previewSelect, children: 'children'},
    prepare: ({children, ...selection}) => ({
      title: selection.title,
      subtitle: [linkLabel(selection), children?.length ? `${children.length} dropdown links` : null]
        .filter(Boolean)
        .join(' · '),
    }),
  },
})

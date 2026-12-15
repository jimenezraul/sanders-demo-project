import {defineArrayMember, defineField, defineType} from 'sanity'

const urlDescription = 'A page on this site like /about, or a full URL like https://example.com'
const uriOptions = {allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel']}

export default defineType({
  name: 'navigationItem',
  title: 'Navigation Item',
  type: 'object',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'url',
      title: 'URL',
      type: 'url',
      description: `${urlDescription}. Can be left empty when the item only opens a dropdown.`,
      validation: (Rule) =>
        Rule.uri(uriOptions).custom(
          (url, context) => {
            const parent = context.parent as {children?: unknown[]} | undefined
            return url || parent?.children?.length ? true : 'Add a URL, or add dropdown links'
          },
        ),
    }),
    defineField({
      name: 'children',
      title: 'Dropdown Links',
      description: 'Optional. Shown in a dropdown under this item in the header.',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'navigationChild',
          title: 'Dropdown Link',
          type: 'object',
          fields: [
            defineField({
              name: 'title',
              title: 'Title',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'url',
              title: 'URL',
              type: 'url',
              description: urlDescription,
              validation: (Rule) => Rule.required().uri(uriOptions),
            }),
          ],
          preview: {select: {title: 'title', subtitle: 'url'}},
        }),
      ],
    }),
  ],
  preview: {
    select: {title: 'title', url: 'url', children: 'children'},
    prepare: ({title, url, children}) => ({
      title,
      subtitle: [url, children?.length ? `${children.length} dropdown links` : null]
        .filter(Boolean)
        .join(' · '),
    }),
  },
})

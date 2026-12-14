import { defineType, defineArrayMember } from 'sanity'

// Text options and widgets shared by blockContent and columnContent.
// Column widgets are left out so they can't be nested inside a column.
export const baseContentMembers = [
  defineArrayMember({
    title: 'Block',
    type: 'block',
    styles: [
      { title: 'Normal', value: 'normal' },
      { title: 'Eyebrow', value: 'eyebrow' },
      { title: 'H1', value: 'h1' },
      { title: 'H2', value: 'h2' },
      { title: 'H3', value: 'h3' },
      { title: 'H4', value: 'h4' },
      { title: 'Quote', value: 'blockquote' },
    ],
    lists: [{ title: 'Bullet', value: 'bullet' }],
    marks: {
      decorators: [
        { title: 'Strong', value: 'strong' },
        { title: 'Emphasis', value: 'em' },
      ],
      annotations: [
        {
          title: 'URL',
          name: 'link',
          type: 'object',
          fields: [
            {
              title: 'URL',
              name: 'href',
              type: 'url',
            },
          ],
        },
      ],
    },
  }),
  // Widgets for the portable text
  defineArrayMember({ type: 'videoEmbed' }),
  defineArrayMember({ type: 'lawyerCards' }),
]

export default defineType({
  title: 'Block Content',
  name: 'blockContent',
  type: 'array',
  of: [
    ...baseContentMembers,
    defineArrayMember({ type: 'columnsWidget' }),
  ],
})

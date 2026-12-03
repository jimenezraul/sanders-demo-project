import {defineType, defineField, defineArrayMember} from 'sanity'
import {InlineElementIcon} from '@sanity/icons'

// Each column needs a blank text line: Sanity discards an initial value
// whose items hold nothing but _type and _key
function blankColumn(key: string) {
  return {
    _type: 'column',
    _key: key,
    content: [
      {
        _type: 'block',
        _key: `${key}-text`,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: `${key}-span`, text: '', marks: []}],
      },
    ],
  }
}

export default defineType({
  name: 'columnsWidget',
  title: 'Columns',
  type: 'object',
  icon: InlineElementIcon,
  // A newly inserted widget starts with two blank columns
  initialValue: {
    columns: [blankColumn('column1'), blankColumn('column2')],
  },
  fields: [
    defineField({
      name: 'columns',
      title: 'Columns',
      type: 'array',
      description: 'Add 2 or 3 columns. They appear from left to right in this order.',
      validation: (rule) => rule.required().min(2).max(3),
      of: [
        defineArrayMember({
          name: 'column',
          title: 'Column',
          type: 'object',
          fields: [
            defineField({
              name: 'content',
              title: 'Content',
              type: 'columnContent',
            }),
          ],
          preview: {
            select: {content: 'content'},
            prepare({content}: {content?: {_type: string; children?: {text?: string}[]}[]}) {
              const text = content
                ?.find((item) => item._type === 'block')
                ?.children?.map((child) => child.text ?? '')
                .join('')
              return {title: text || 'Column'}
            },
          },
        }),
      ],
    }),
  ],
  preview: {
    select: {columns: 'columns'},
    prepare({columns}: {columns?: unknown[]}) {
      const count = columns?.length ?? 0
      return {
        title: 'Columns',
        subtitle: `${count} column${count === 1 ? '' : 's'}`,
      }
    },
  },
})

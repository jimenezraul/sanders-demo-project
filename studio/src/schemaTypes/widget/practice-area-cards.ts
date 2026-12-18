import {defineArrayMember, defineField, defineType, type PreviewValue} from 'sanity'
import {PanelRightIcon} from '@sanity/icons'
import {sameLanguageFilter} from '../../i18n'

export default defineType({
  name: 'practiceAreaCards',
  title: 'Practice Areas',
  type: 'object',
  icon: PanelRightIcon,
  fields: [
    defineField({
      name: 'layout',
      title: 'Layout',
      type: 'string',
      description: 'Cards are photos side by side. List is one row per practice area with an arrow, and fits well in a Two Column section.',
      options: {
        list: [
          {title: 'Cards', value: 'cards'},
          {title: 'List', value: 'list'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'cards',
    }),
    defineField({
      name: 'columns',
      title: 'Columns',
      type: 'number',
      description: 'How many cards per row on desktop. Tablets show 2 and phones show 1.',
      options: {
        list: [2, 3, 4],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 3,
      hidden: ({parent}) => parent?.layout === 'list',
    }),
    defineField({
      name: 'practiceAreas',
      title: 'Practice Areas',
      type: 'array',
      description:
        'Pick the practice areas to show, in this order. They use the Short Title, and cards also use the Card Image.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'practiceArea'}], options: {filter: sameLanguageFilter}})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      practiceAreas: 'practiceAreas',
      first: 'practiceAreas.0.cardImage',
    },
    prepare({layout, practiceAreas, first}: {layout?: string; practiceAreas?: unknown[]; first?: PreviewValue['media']}) {
      const count = practiceAreas?.length ?? 0
      return {
        title: 'Practice Areas',
        subtitle: `${layout === 'list' ? 'List' : 'Cards'} · ${count} practice area${count === 1 ? '' : 's'}`,
        media: first ?? PanelRightIcon,
      }
    },
  },
})

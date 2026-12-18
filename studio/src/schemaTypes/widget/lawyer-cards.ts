import {defineType, defineField, defineArrayMember, type PreviewValue} from 'sanity'
import {UsersIcon} from '@sanity/icons'
import {sameLanguageFilter} from '../../i18n'

export default defineType({
  name: 'lawyerCards',
  title: 'Lawyers',
  type: 'object',
  icon: UsersIcon,
  fields: [
    defineField({
      name: 'layout',
      title: 'Layout',
      type: 'string',
      description: 'Carousel slides a few lawyers at a time. Grid shows them all.',
      options: {
        list: [
          {title: 'Carousel', value: 'carousel'},
          {title: 'Grid', value: 'grid'},
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'carousel',
    }),
    defineField({
      name: 'lawyers',
      title: 'Lawyers',
      type: 'array',
      description:
        'Optional. Pick lawyers to show in this order. Leave empty to show all lawyers by their Order.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'lawyer'}], options: {filter: sameLanguageFilter}})],
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      lawyers: 'lawyers',
      first: 'lawyers.0.photo',
    },
    prepare({layout, lawyers, first}: {layout?: string; lawyers?: unknown[]; first?: PreviewValue['media']}) {
      const count = lawyers?.length ?? 0
      return {
        title: layout === 'grid' ? 'Lawyer Grid' : 'Lawyer Carousel',
        subtitle: count ? `${count} lawyer${count === 1 ? '' : 's'}` : 'All lawyers',
        media: first ?? UsersIcon,
      }
    },
  },
})

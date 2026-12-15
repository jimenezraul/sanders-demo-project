import {defineType, defineField, defineArrayMember, type PreviewValue} from 'sanity'
import {UsersIcon} from '@sanity/icons'

export default defineType({
  name: 'lawyerCards',
  title: 'Lawyer Card Carousel',
  type: 'object',
  icon: UsersIcon,
  fields: [
    defineField({
      name: 'lawyers',
      title: 'Lawyers',
      type: 'array',
      description:
        'Optional. Pick lawyers to show in this order. Leave empty to show all lawyers by their Order.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'lawyer'}]})],
    }),
  ],
  preview: {
    select: {
      lawyers: 'lawyers',
      first: 'lawyers.0.photo',
    },
    prepare({lawyers, first}: {lawyers?: unknown[]; first?: PreviewValue['media']}) {
      const count = lawyers?.length ?? 0
      return {
        title: 'Lawyer Card Carousel',
        subtitle: count ? `${count} lawyer${count === 1 ? '' : 's'}` : 'All lawyers',
        media: first ?? UsersIcon,
      }
    },
  },
})

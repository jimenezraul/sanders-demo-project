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
    defineField({
      name: 'autoplay',
      title: 'Autoplay',
      type: 'boolean',
      description:
        'Moves to the next page of lawyers on its own. Pauses while a visitor hovers, touches or uses the keyboard, and stays off for visitors who turn on reduce motion.',
      initialValue: true,
    }),
    defineField({
      name: 'interval',
      title: 'Seconds Between Slides',
      type: 'number',
      initialValue: 5,
      hidden: ({parent}) => (parent as {autoplay?: boolean} | undefined)?.autoplay === false,
      validation: (rule) => rule.min(2).max(30),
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

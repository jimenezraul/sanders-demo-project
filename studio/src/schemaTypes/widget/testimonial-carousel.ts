import {defineArrayMember, defineField, defineType} from 'sanity'
import {StarFilledIcon} from '@sanity/icons'

type Parent = {testimonials?: unknown[]; clientExperience?: unknown; layout?: string} | undefined

export default defineType({
  name: 'testimonialCarousel',
  title: 'Testimonial Carousel',
  type: 'object',
  icon: StarFilledIcon,
  fields: [
    defineField({
      name: 'layout',
      title: 'Layout',
      type: 'string',
      description: 'Carousel shows the cards in one row to swipe through. Grid shows every card, three per row.',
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
      name: 'pageSize',
      title: 'Cards per page',
      type: 'number',
      description:
        'Show this many cards first, with a Load More button for the next ones. 9 when empty. To show every card, enter a number larger than the number of testimonials.',
      initialValue: 9,
      hidden: ({parent}) => (parent as Parent)?.layout !== 'grid',
      validation: (rule) => rule.integer().min(1).max(100),
    }),
    defineField({
      name: 'testimonials',
      title: 'Testimonials',
      type: 'array',
      description:
        'Optional. Pick testimonials to show in this order. Leave empty to show all testimonials, or those of a Client Experience, newest first.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'testimonial'}]})],
      validation: (rule) => rule.unique(),
    }),
    defineField({
      name: 'clientExperience',
      title: 'Client Experience',
      type: 'reference',
      to: [{type: 'clientExperience'}],
      description: 'Optional. When no testimonials are picked, only show those in this Client Experience.',
      hidden: ({parent}) => Boolean((parent as Parent)?.testimonials?.length),
    }),
    defineField({
      name: 'includeUntagged',
      title: 'Then show testimonials with no Client Experience',
      type: 'boolean',
      description: 'After the testimonials of this Client Experience, also show those that have none.',
      initialValue: false,
      hidden: ({parent}) => Boolean((parent as Parent)?.testimonials?.length) || !(parent as Parent)?.clientExperience,
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      pageSize: 'pageSize',
      testimonials: 'testimonials',
      clientExperience: 'clientExperience.title',
      includeUntagged: 'includeUntagged',
    },
    prepare: ({layout, pageSize, testimonials, clientExperience, includeUntagged}) => ({
      title: layout === 'grid' ? 'Testimonial Grid' : 'Testimonial Carousel',
      subtitle: [
        testimonials?.length
          ? `${testimonials.length} picked`
          : clientExperience
            ? `All in ${clientExperience}${includeUntagged ? ', then untagged' : ''}`
            : 'All testimonials',
        layout === 'grid' ? `${pageSize ?? 9} per page` : undefined,
      ]
        .filter(Boolean)
        .join(' · '),
    }),
  },
})

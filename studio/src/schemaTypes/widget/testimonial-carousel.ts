import {defineArrayMember, defineField, defineType} from 'sanity'
import {StarFilledIcon} from '@sanity/icons'

export default defineType({
  name: 'testimonialCarousel',
  title: 'Testimonial Carousel',
  type: 'object',
  icon: StarFilledIcon,
  fields: [
    defineField({
      name: 'testimonials',
      title: 'Testimonials',
      type: 'array',
      description:
        'Optional. Pick testimonials to show in this order. Leave empty to show all testimonials, newest first.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'testimonial'}]})],
      validation: (rule) => rule.unique(),
    }),
  ],
  preview: {
    select: {testimonials: 'testimonials'},
    prepare: ({testimonials}: {testimonials?: unknown[]}) => ({
      title: 'Testimonial Carousel',
      subtitle: testimonials?.length ? `${testimonials.length} picked` : 'All testimonials',
    }),
  },
})

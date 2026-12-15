import {defineField, defineType} from 'sanity'
import {StarIcon} from '@sanity/icons'

export default defineType({
  name: 'googleReviews',
  title: 'Google Reviews',
  type: 'object',
  icon: StarIcon,
  description: 'One line with five stars and the Google logo. It follows the alignment of the section.',
  fields: [
    defineField({
      name: 'textBefore',
      title: 'Text Before the Stars',
      type: 'string',
      initialValue: '5-Star',
    }),
    defineField({
      name: 'textAfter',
      title: 'Text After the Logo',
      type: 'string',
      initialValue: 'Reviews',
    }),
  ],
  preview: {
    select: {before: 'textBefore', after: 'textAfter'},
    prepare: ({before, after}) => ({
      title: 'Google Reviews',
      subtitle: [before, '★★★★★ Google', after].filter(Boolean).join(' '),
    }),
  },
})

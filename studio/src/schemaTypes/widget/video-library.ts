import {defineField, defineType} from 'sanity'
import {VideoIcon} from '@sanity/icons'

// Video cards in a grid, 3 per row: the videos of one category, or every video. Only the cards and a
// Load More button: a heading above it is a text block of the section
export default defineType({
  name: 'videoLibrary',
  title: 'Video Library',
  type: 'object',
  icon: VideoIcon,
  description:
    'Video cards in a grid, with a Load More button. Only the cards: add a heading above it as text.',
  fields: [
    defineField({
      name: 'category',
      title: 'Category',
      type: 'reference',
      to: [{type: 'videoCategory'}],
      description: 'Only show the videos of this category. Leave empty to show every video.',
    }),
    defineField({
      name: 'pageSize',
      title: 'Cards per page',
      type: 'number',
      description:
        'Show this many videos first, with a Load More button for the next ones. 9 when empty (3 rows of 3). To show every video, enter a larger number than there are videos.',
      initialValue: 9,
      validation: (rule) => rule.integer().min(1).max(200),
    }),
  ],
  preview: {
    select: {category: 'category.title', pageSize: 'pageSize'},
    prepare: ({category, pageSize}) => ({
      title: 'Video Library',
      subtitle: [category ?? 'All videos', `${pageSize ?? 9} per page`].join(' · '),
      media: VideoIcon,
    }),
  },
})

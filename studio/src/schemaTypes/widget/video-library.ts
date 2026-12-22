import {defineField, defineType} from 'sanity'
import {VideoIcon} from '@sanity/icons'

// The videos as cards, grouped by Video Category, like the old site's /videos page. Or the videos
// of one category. Each group shows its first cards, with a Load More button for the next ones
export default defineType({
  name: 'videoLibrary',
  title: 'Video Library',
  type: 'object',
  icon: VideoIcon,
  description: 'Videos as cards. All of them grouped by category, or the videos of one category.',
  fields: [
    defineField({
      name: 'category',
      title: 'Category',
      type: 'reference',
      to: [{type: 'videoCategory'}],
      description:
        'Optional. Only show the videos of this category. Leave empty to show every category that has videos, each with its heading and links to jump to it, then the videos without a category.',
    }),
    defineField({
      name: 'showLinks',
      title: 'Show links to each category',
      type: 'boolean',
      description:
        'Buttons above the groups that jump to each category. Turn off when the page has a Filter Dropdown for videos.',
      initialValue: true,
      hidden: ({parent}) => Boolean((parent as {category?: unknown} | undefined)?.category),
    }),
    defineField({
      name: 'pageSize',
      title: 'Cards per group',
      type: 'number',
      description:
        'Show this many videos per group first, with a Load More button for the next ones. 9 when empty (3 rows of 3). To show every video, enter a larger number than any group has.',
      initialValue: 9,
      validation: (rule) => rule.integer().min(1).max(200),
    }),
  ],
  preview: {
    select: {category: 'category.title', pageSize: 'pageSize'},
    prepare: ({category, pageSize}) => ({
      title: 'Video Library',
      subtitle: [category ? `All in ${category}` : 'All videos, by category', `${pageSize ?? 9} per group`].join(' · '),
      media: VideoIcon,
    }),
  },
})

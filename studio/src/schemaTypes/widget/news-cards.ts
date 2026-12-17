import {defineField, defineType} from 'sanity'
import {BookIcon} from '@sanity/icons'

export default defineType({
  name: 'newsCards',
  title: 'News Cards',
  type: 'object',
  icon: BookIcon,
  description: 'All news as cards, newest first. Add a News Filter to the same page to let visitors filter them.',
  fields: [
    defineField({
      name: 'category',
      title: 'Category',
      type: 'reference',
      to: [{type: 'newsCategory'}],
      description: 'Optional. Only show news from this category. Leave empty when the page has a News Filter.',
    }),
  ],
  preview: {
    select: {category: 'category.title'},
    prepare: ({category}) => ({
      title: 'News Cards',
      subtitle: category ? `All in ${category}` : 'All news',
      media: BookIcon,
    }),
  },
})

import {defineArrayMember, defineField, defineType} from 'sanity'
import {BillIcon} from '@sanity/icons'

export default defineType({
  name: 'featuredResults',
  title: 'Featured Results',
  type: 'object',
  icon: BillIcon,
  description: 'Blue cards for news about a case: the amount, the case type, a short text and a link to the article.',
  fields: [
    defineField({
      name: 'news',
      title: 'News',
      type: 'array',
      description:
        'Optional. Pick news to show in this order. Leave empty to show all news with an Amount, from the highest to the lowest.',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'news'}],
          options: {filter: 'defined(resultAmount)'},
        }),
      ],
      validation: (rule) => rule.unique(),
    }),
    defineField({
      name: 'pageSize',
      title: 'Cards per page',
      type: 'number',
      description: 'Show this many cards first, with a Load More button for the next ones. 3 when empty.',
      initialValue: 3,
      validation: (rule) => rule.integer().min(1).max(100),
    }),
  ],
  preview: {
    select: {news: 'news', pageSize: 'pageSize'},
    prepare: ({news, pageSize}) => ({
      title: 'Featured Results',
      subtitle: `${news?.length ? `${news.length} picked` : 'All news with an amount'} · ${pageSize ?? 3} per page`,
    }),
  },
})

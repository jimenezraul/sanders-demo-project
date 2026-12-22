import {defineField, defineType} from 'sanity'
import {FilterIcon} from '@sanity/icons'

const targets = [
  {title: 'News', value: 'news'},
  {title: 'Videos', value: 'videos'},
]

// One Filter Dropdown for every list with categories: pick what it filters. The name stays "newsFilter",
// from when it only filtered news, so the pages that already use it keep working. Filters saved
// before "Filters" existed have none, and filter news
export default defineType({
  name: 'newsFilter',
  title: 'Filter Dropdown',
  type: 'object',
  icon: FilterIcon,
  description:
    'A dropdown of categories. News: filters the News Cards on the same page. Videos: opens the page of the category picked (/video-category/...), the Videos page with only that category. It lists every category that has news or videos.',
  fields: [
    defineField({
      name: 'target',
      title: 'Filters',
      type: 'string',
      description:
        'News filters the News Cards on this page. Videos opens the category\'s page. Put it on the Videos page, and turn off "Show links to each category" on its Video Library, since the dropdown does the same.',
      options: {list: targets, layout: 'radio', direction: 'horizontal'},
      initialValue: 'news',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      description: 'The first option in the dropdown. Picking it shows everything (for videos, it opens the Videos page).',
      initialValue: 'View By Category',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {label: 'label', target: 'target'},
    prepare: ({label, target}) => ({
      title: `Filter Dropdown: ${targets.find((item) => item.value === (target ?? 'news'))?.title ?? 'News'}`,
      subtitle: label,
      media: FilterIcon,
    }),
  },
})

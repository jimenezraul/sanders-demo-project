import {defineField, defineType} from 'sanity'
import {FilterIcon} from '@sanity/icons'

export default defineType({
  name: 'newsFilter',
  title: 'News Filter',
  type: 'object',
  icon: FilterIcon,
  description: 'A dropdown that filters the News Cards widget on the same page. It lists every category that has news.',
  fields: [
    defineField({
      name: 'label',
      title: 'Label',
      type: 'string',
      description: 'The first option in the dropdown. Picking it shows all news.',
      initialValue: 'View By Category',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {label: 'label'},
    prepare: ({label}) => ({title: 'News Filter', subtitle: label, media: FilterIcon}),
  },
})

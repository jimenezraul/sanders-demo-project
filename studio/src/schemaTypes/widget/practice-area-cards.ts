import {defineArrayMember, defineField, defineType, type PreviewValue} from 'sanity'
import {PanelRightIcon} from '@sanity/icons'

export default defineType({
  name: 'practiceAreaCards',
  title: 'Practice Area Cards',
  type: 'object',
  icon: PanelRightIcon,
  fields: [
    defineField({
      name: 'practiceAreas',
      title: 'Practice Areas',
      type: 'array',
      description:
        'Pick the practice areas to show, in this order. Each card uses the Short Title and the Card Image of the practice area.',
      of: [defineArrayMember({type: 'reference', to: [{type: 'practiceArea'}]})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
  ],
  preview: {
    select: {
      practiceAreas: 'practiceAreas',
      first: 'practiceAreas.0.cardImage',
    },
    prepare({practiceAreas, first}: {practiceAreas?: unknown[]; first?: PreviewValue['media']}) {
      const count = practiceAreas?.length ?? 0
      return {
        title: 'Practice Area Cards',
        subtitle: `${count} practice area${count === 1 ? '' : 's'}`,
        media: first ?? PanelRightIcon,
      }
    },
  },
})

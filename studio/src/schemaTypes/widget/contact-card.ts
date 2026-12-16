import { defineField, defineType } from 'sanity'
import { EnvelopeIcon } from '@sanity/icons'

export default defineType({
    name: 'contactCard',
    title: 'Contact Card',
    type: 'object',
    icon: EnvelopeIcon,
    fields: [
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'content',
            title: 'Content',
            type: 'columnContent',
            description: 'Text, links and widgets like a video.',
        }),
    ],
    preview: {
        select: { heading: 'heading' },
        prepare: ({ heading }) => ({ title: heading || 'Contact Card', subtitle: 'Contact Card' }),
    },
})

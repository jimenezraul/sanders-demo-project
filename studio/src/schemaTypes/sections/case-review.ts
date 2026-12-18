import { defineField, defineType } from 'sanity'
import { EnvelopeIcon } from '@sanity/icons'

export default defineType({
    name: 'caseReview',
    title: 'Case Review Form',
    type: 'object',
    icon: EnvelopeIcon,
    description: 'All the text of the form is in the code, in English and Spanish (frontend/src/components/sections/CaseReview.astro and ui/CaseReviewForm.astro).',
    fields: [
        defineField({
            name: 'name',
            title: 'Section Name',
            type: 'string',
            description: 'Only for the Studio, not shown on the site.',
            initialValue: 'Case Review Form',
        }),
    ],
    preview: {
        select: { title: 'name' },
        prepare: ({ title }) => ({ title: title || 'Case Review Form', subtitle: 'Case Review Form' }),
    },
})

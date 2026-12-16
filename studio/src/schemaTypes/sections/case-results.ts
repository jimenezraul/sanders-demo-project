import { defineArrayMember, defineField, defineType } from 'sanity'
import { ThListIcon } from '@sanity/icons'

export default defineType({
    name: 'caseResults',
    title: 'Case Results',
    type: 'object',
    icon: ThListIcon,
    fields: [
        defineField({
            name: 'results',
            title: 'Case Results',
            type: 'array',
            description: 'Optional. Pick up to 3 results to show in this order. Leave empty to show the first 3 by their Order.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'caseResult' }] })],
            validation: (rule) => rule.unique().max(3),
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            description: 'The blue box after the results. Leave empty to hide it.',
            initialValue: 'View All Results',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            type: 'url',
            description: 'A page on this site like /results, or a full URL.',
            initialValue: '/results',
            hidden: ({ parent }) => !parent?.buttonLabel,
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
    ],
    preview: {
        select: { results: 'results' },
        prepare: ({ results }) => ({
            title: 'Case Results',
            subtitle: results?.length ? `${results.length} picked` : 'First 3 by Order',
        }),
    },
})

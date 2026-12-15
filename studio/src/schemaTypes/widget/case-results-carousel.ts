import { defineArrayMember, defineField, defineType } from 'sanity'
import { ThListIcon } from '@sanity/icons'

export default defineType({
    name: 'caseResultsCarousel',
    title: 'Case Results Carousel',
    type: 'object',
    icon: ThListIcon,
    fields: [
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            description:
                'Feature shows the amount and the short description. Standard shows the amount, title and full description.',
            options: {
                list: [
                    { title: 'Feature', value: 'feature' },
                    { title: 'Standard', value: 'standard' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'feature',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'results',
            title: 'Case Results',
            type: 'array',
            description: 'Optional. Pick results to show in this order. Leave empty to show all case results by their Order.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'caseResult' }] })],
        }),
        defineField({
            name: 'category',
            title: 'Category',
            type: 'reference',
            to: [{ type: 'caseCategory' }],
            description: 'Optional. When no results are picked, only show results from this category.',
            hidden: ({ parent }) => Boolean((parent as { results?: unknown[] } | undefined)?.results?.length),
        }),
    ],
    preview: {
        select: { variant: 'variant', results: 'results', category: 'category.title' },
        prepare: ({ variant, results, category }) => ({
            title: 'Case Results Carousel',
            subtitle: [
                variant,
                results?.length ? `${results.length} picked` : category ? `All in ${category}` : 'All results',
            ]
                .filter(Boolean)
                .join(' · '),
        }),
    },
})

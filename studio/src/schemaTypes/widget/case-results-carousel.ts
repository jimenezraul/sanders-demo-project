import { defineArrayMember, defineField, defineType } from 'sanity'
import { ThListIcon } from '@sanity/icons'

type Parent = { results?: unknown[]; layout?: string } | undefined

export default defineType({
    name: 'caseResultsCarousel',
    title: 'Case Results Carousel',
    type: 'object',
    icon: ThListIcon,
    fields: [
        defineField({
            name: 'layout',
            title: 'Layout',
            type: 'string',
            description:
                'Carousel shows the cards in one row to swipe through. Grid shows three per row, with the amount, category and description.',
            options: {
                list: [
                    { title: 'Carousel', value: 'carousel' },
                    { title: 'Grid', value: 'grid' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'carousel',
        }),
        defineField({
            name: 'pageSize',
            title: 'Cards per page',
            type: 'number',
            description: 'Show this many cards first, with a Load More button for the next ones. 9 when empty.',
            initialValue: 9,
            hidden: ({ parent }) => (parent as Parent)?.layout !== 'grid',
            validation: (rule) => rule.integer().min(1).max(100),
        }),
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
            hidden: ({ parent }) => (parent as Parent)?.layout === 'grid',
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
            hidden: ({ parent }) => Boolean((parent as Parent)?.results?.length),
        }),
        defineField({
            name: 'hiddenResults',
            title: 'Hide these results',
            type: 'array',
            description: 'Optional. When no results are picked, leave these out, like the ones already shown above on the page.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'caseResult' }] })],
            hidden: ({ parent }) => Boolean((parent as Parent)?.results?.length),
            validation: (rule) => rule.unique(),
        }),
    ],
    preview: {
        select: { layout: 'layout', variant: 'variant', results: 'results', category: 'category.title' },
        prepare: ({ layout, variant, results, category }) => ({
            title: layout === 'grid' ? 'Case Results Grid' : 'Case Results Carousel',
            subtitle: [
                layout === 'grid' ? undefined : variant,
                results?.length ? `${results.length} picked` : category ? `All in ${category}` : 'All results',
            ]
                .filter(Boolean)
                .join(' · '),
        }),
    },
})

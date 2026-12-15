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
            name: 'autoplay',
            title: 'Autoplay',
            type: 'boolean',
            description:
                'Moves to the next page of results on its own. Pauses while a visitor hovers, touches or uses the keyboard, and stays off for visitors who turn on reduce motion.',
            initialValue: true,
        }),
        defineField({
            name: 'interval',
            title: 'Seconds Between Slides',
            type: 'number',
            initialValue: 5,
            hidden: ({ parent }) => (parent as { autoplay?: boolean } | undefined)?.autoplay === false,
            validation: (rule) => rule.min(2).max(30),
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

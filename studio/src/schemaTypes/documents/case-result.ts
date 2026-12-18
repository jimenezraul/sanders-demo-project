import { defineField, defineType } from 'sanity'
import {languageField} from '../../i18n'

export default defineType({
    name: 'caseResult',
    title: 'Case Result',
    type: 'document',
    fields: [
        languageField,
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            validation: (Rule) => Rule.required()
        }),
        defineField({
            name: 'amount',
            title: 'Amount',
            type: 'number',
            validation: (Rule) => Rule.required().min(1)
        }),
        defineField({
            name: 'resultType',
            title: 'Result Type',
            type: 'string',
            options: {
                list: [
                    { title: 'Settlement', value: 'settlement' },
                    { title: 'Verdict', value: 'verdict' },
                    { title: 'Award', value: 'award' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'shortDescription',
            title: 'Short Description',
            type: 'string',
            description: 'One line shown under the amount in the case results carousel, like "Department Store Slip and Fall". Up to 80 characters.',
            validation: (Rule) =>
                Rule.max(80).error('Keep the short description under 80 characters'),
        }),
        defineField({
            name: 'description',
            title: 'Description',
            type: 'text',
            rows: 6,
            description: 'Up to 1,000 characters.',
            validation: (Rule) =>
                Rule.required().max(1000).error('Keep the description under 1,000 characters'),
        }),
        defineField({
            name: 'caseCategory',
            title: 'Case Category',
            type: 'reference',
            to: [{ type: 'caseCategory' }],
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'order',
            title: 'Order',
            type: 'number',
            description: 'The order in which this case result should be displayed. Lower numbers are displayed first.',
            // New results go to the end of the list: the highest existing order plus 1, or 0 for the first
            initialValue: async (_params, { getClient }) => {
                const client = getClient({ apiVersion: '2024-01-01' })
                const highest = await client.fetch<number | null>(
                    'math::max(*[_type == "caseResult" && defined(order)].order)',
                )
                return typeof highest === 'number' ? Math.floor(highest) + 1 : 0
            },
            validation: (Rule) => Rule.required().min(0),
        }),
    ],
    preview: {
        select: {
            title: 'title',
            subtitle: 'amount',
        },
    }
})
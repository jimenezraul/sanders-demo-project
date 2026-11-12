import { defineField, defineType } from 'sanity'

export default defineType({
    name: 'caseResult',
    title: 'Case Result',
    type: 'document',
    fields: [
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
        // description textarea that is required and has a max length of 500 characters
        defineField({
            name: 'description',
            title: 'Description',
            type: 'text',
            validation: (Rule) => Rule.required().max(500),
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
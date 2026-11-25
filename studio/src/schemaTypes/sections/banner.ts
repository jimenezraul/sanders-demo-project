import { defineField, defineType } from 'sanity'

export default defineType({
    name: 'banner',
    title: 'Banner',
    type: 'object',
    fields: [
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            options: {
                list: [
                    { title: 'Light', value: 'light' },
                    { title: 'Dark', value: 'dark' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'light',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'text',
            title: 'Text',
            type: 'string'
        }),
        defineField({
            name: 'icon',
            title: 'Icon',
            type: 'image',
            options: { hotspot: true },
        }),
        defineField({
            name: 'showPhone',
            title: 'Show Phone',
            type: 'boolean'
        }),
    ],
    preview: {
        select: { title: 'heading', variant: 'variant' },
        prepare: ({ title, variant }) => ({
            title: title || 'Text + Media',
            subtitle: variant ? `Text + Media · ${variant}` : 'Text + Media',
        }),
    },
})
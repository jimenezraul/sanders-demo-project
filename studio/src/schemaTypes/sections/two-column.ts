import { defineField, defineType } from 'sanity'

export default defineType({
    name: 'twoColumn',
    title: 'Two Column',
    type: 'object',
    groups: [
        {
            name: 'content',
            title: 'Content',
            default: true,
        },
        {
            name: 'settings',
            title: 'Settings',
        }
    ],
    fields: [
        defineField({
            name: 'width',
            title: 'Width',
            type: 'string',
            group: 'settings',
            options: {
                list: [
                    { title: 'Full', value: 'full' },
                    { title: 'Box', value: 'box' }
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'box',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            group: 'settings',
            description: 'Background color. Feature is gray, Standard is white, Dark is navy blue with light text.',
            options: {
                list: [
                    { title: 'Feature', value: 'feature' },
                    { title: 'Standard', value: 'standard' },
                    { title: 'Dark', value: 'dark' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'feature',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'name',
            title: 'Section Name',
            type: 'string',
            group: 'content',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'leftcolumn',
            title: 'Left Column Content',
            type: 'blockContent',
            group: 'content'
        }),
        defineField({
            name: 'rightColumn',
            title: 'Right Column Content',
            type: 'blockContent',
            group: 'content'
        }),
    ],
    preview: {
        select: { title: 'name', variant: 'variant' },
        prepare: ({ title, variant }) => ({
            title: title || 'Two Column',
            subtitle: variant ? `Two Column · ${variant}` : 'Two Column',
        }),
    },
})
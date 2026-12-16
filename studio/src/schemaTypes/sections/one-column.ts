import { defineField, defineType } from 'sanity'

export default defineType({
    name: 'oneColumn',
    title: 'One Column',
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
            description: 'How wide cards and carousels can get. Text and buttons always stay in a centered column.',
            options: {
                list: [
                    { title: 'Full', value: 'full' },
                    { title: 'Box', value: 'box' },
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
            description: 'Background color. Feature is gray, Standard is white, Dark is navy blue with light text. Dark Framed adds a gray frame, a blue glow, serif headings and wider text.',
            options: {
                list: [
                    { title: 'Feature', value: 'feature' },
                    { title: 'Standard', value: 'standard' },
                    { title: 'Dark', value: 'dark' },
                    { title: 'Dark Framed', value: 'darkFramed' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'feature',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'align',
            title: 'Alignment',
            type: 'string',
            group: 'settings',
            options: {
                list: [
                    { title: 'Left', value: 'left' },
                    { title: 'Center', value: 'center' },
                    { title: 'Right', value: 'right' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'left',
        }),
        defineField({
            name: 'name',
            title: 'Section Name',
            type: 'string',
            group: 'content',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'content',
            title: 'Content',
            type: 'blockContent',
            group: 'content',
        }),
    ],
    preview: {
        select: { title: 'name', variant: 'variant' },
        prepare: ({ title, variant }) => ({
            title: title || 'One Column',
            subtitle: variant ? `One Column · ${variant}` : 'One Column',
        }),
    },
})
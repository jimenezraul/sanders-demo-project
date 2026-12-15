import { defineField, defineType } from 'sanity'
import { RemoveIcon } from '@sanity/icons'

// A divider between two page sections. The Divider widget is the same lines inside rich text.
export default defineType({
    name: 'dividerSection',
    title: 'Divider',
    type: 'object',
    icon: RemoveIcon,
    fields: [
        defineField({
            name: 'lines',
            title: 'Number of Lines',
            type: 'number',
            options: {
                list: [
                    { title: '1 line', value: 1 },
                    { title: '2 lines', value: 2 },
                    { title: '3 lines', value: 3 },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 2,
            validation: (rule) => rule.required().min(1).max(3),
        }),
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            description: 'Match the sections around it: Feature is gray, Standard is white.',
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
            name: 'width',
            title: 'Width',
            type: 'string',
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
    ],
    preview: {
        select: { lines: 'lines', variant: 'variant' },
        prepare: ({ lines, variant }) => ({
            title: 'Divider',
            subtitle: [`${lines ?? 2} line${lines === 1 ? '' : 's'}`, variant].filter(Boolean).join(' · '),
        }),
    },
})

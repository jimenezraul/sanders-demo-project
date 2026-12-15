import { defineField, defineType } from 'sanity'
import { RemoveIcon } from '@sanity/icons'

export default defineType({
    name: 'dividerWidget',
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
    ],
    preview: {
        select: { lines: 'lines' },
        prepare: ({ lines }) => ({
            title: 'Divider',
            subtitle: `${lines ?? 2} line${lines === 1 ? '' : 's'}`,
        }),
    },
})

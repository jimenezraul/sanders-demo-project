import { defineField, defineType } from 'sanity'
import { ChevronRightIcon } from '@sanity/icons'
import { breadcrumbsFields, breadcrumbsPreview } from '../widget/breadcrumbs-widget'

// Breadcrumbs as their own page section. The Breadcrumbs widget is the same inside rich text.
export default defineType({
    name: 'breadcrumbsSection',
    title: 'Breadcrumbs',
    type: 'object',
    icon: ChevronRightIcon,
    fields: [
        ...breadcrumbsFields,
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            description: 'Match the section below it: Feature is gray, Standard is white, Dark is navy blue with light text.',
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
    ],
    preview: breadcrumbsPreview,
})

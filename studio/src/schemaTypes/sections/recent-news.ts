import { defineArrayMember, defineField, defineType } from 'sanity'
import { BookIcon } from '@sanity/icons'
import {sameLanguageFilter} from '../../i18n'

export default defineType({
    name: 'recentNews',
    title: 'Recent News',
    type: 'object',
    icon: BookIcon,
    fields: [
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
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
            name: 'eyebrow',
            title: 'Small Text Above the Heading',
            type: 'string',
            initialValue: 'Stay informed with news and updates about the firm',
        }),
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            initialValue: 'Recent News',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            description: 'Leave empty to hide the button.',
            initialValue: 'Read More News',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            type: 'url',
            description: 'A page on this site like /news, or a full URL.',
            initialValue: '/news',
            hidden: ({ parent }) => !parent?.buttonLabel,
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
        defineField({
            name: 'news',
            title: 'News',
            type: 'array',
            description: 'Optional. Pick news to show in this order. Leave empty to show the 3 newest.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'news' }], options: { filter: sameLanguageFilter } })],
            validation: (rule) => rule.unique(),
        }),
    ],
    preview: {
        select: { heading: 'heading', news: 'news' },
        prepare: ({ heading, news }) => ({
            title: heading || 'Recent News',
            subtitle: `Recent News · ${news?.length ? `${news.length} picked` : '3 newest'}`,
        }),
    },
})

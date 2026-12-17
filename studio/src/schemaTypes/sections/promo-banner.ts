import { defineField, defineType } from 'sanity'
import { TagIcon } from '@sanity/icons'

export default defineType({
    name: 'promoBanner',
    title: 'Promo Banner',
    type: 'object',
    icon: TagIcon,
    fields: [
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'text',
            title: 'Text',
            type: 'text',
            rows: 2,
        }),
        defineField({
            name: 'image',
            title: 'Image',
            description: 'Wide image shown on the left, like the ticket.',
            type: 'image',
            fields: [
                defineField({
                    name: 'alt',
                    title: 'Alt Text',
                    type: 'string',
                }),
            ],
        }),
        defineField({
            name: 'mobileImage',
            title: 'Mobile Image',
            description: 'Optional smaller version for phones. Leave empty to use the same image.',
            type: 'image',
        }),
        defineField({
            name: 'icon',
            title: 'Icon',
            description: 'Optional. Shown next to the text on desktop only.',
            type: 'image',
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            description: 'A page on this site like /contact-us, or a full URL (opens in a new tab).',
            type: 'url',
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
    ],
    preview: {
        select: { title: 'heading', subtitle: 'text', media: 'image' },
        prepare: ({ title, subtitle, media }) => ({
            title: title || 'Promo Banner',
            subtitle: subtitle ? `Promo Banner · ${subtitle}` : 'Promo Banner',
            media,
        }),
    },
})

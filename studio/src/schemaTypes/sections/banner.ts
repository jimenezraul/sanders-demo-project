import { defineField, defineType } from 'sanity'

const isPromo = (parent: unknown) => (parent as { variant?: string } | undefined)?.variant === 'promo'

export default defineType({
    name: 'banner',
    title: 'Banner',
    type: 'object',
    fields: [
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            description:
                'Promo has an image, a button and a three-color stripe. Royal: a serif heading, the icon and the text side by side on royal blue, like "Legal Help in Your Language".',
            options: {
                list: [
                    { title: 'Light', value: 'light' },
                    { title: 'Dark', value: 'dark' },
                    { title: 'Promo', value: 'promo' },
                    { title: 'Royal', value: 'royal' },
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
            type: 'string',
        }),
        defineField({
            name: 'icon',
            title: 'Icon',
            type: 'image',
            options: { hotspot: true },
        }),

        // Light and Dark only
        defineField({
            name: 'showPhone',
            title: 'Show Phone',
            type: 'boolean',
            hidden: ({ parent }) => isPromo(parent) || (parent as { variant?: string } | undefined)?.variant === 'royal',
        }),

        // Promo only
        defineField({
            name: 'image',
            title: 'Image',
            description: 'Wide image shown on the left, like a ticket.',
            type: 'image',
            hidden: ({ parent }) => !isPromo(parent),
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
            hidden: ({ parent }) => !isPromo(parent),
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            hidden: ({ parent }) => !isPromo(parent),
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            description: 'A page on this site like /contact-us, or a full URL (opens in a new tab).',
            type: 'url',
            hidden: ({ parent }) => !isPromo(parent),
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] })
                    .custom((url, { parent }) =>
                        isPromo(parent) && (parent as { buttonLabel?: string }).buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
    ],
    preview: {
        select: { title: 'heading', variant: 'variant' },
        prepare: ({ title, variant }) => ({
            title: title || 'Banner',
            subtitle: variant ? `Banner · ${variant}` : 'Banner',
        }),
    },
})

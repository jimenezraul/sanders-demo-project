import { defineField, defineType } from 'sanity'
import { LinkIcon } from '@sanity/icons'

type ButtonValue = { linkType?: 'url' | 'phone' } | undefined
const isPhone = (parent: unknown) => (parent as ButtonValue)?.linkType === 'phone'

export default defineType({
    name: 'buttonWidget',
    title: 'Button',
    type: 'object',
    icon: LinkIcon,
    fields: [
        defineField({
            name: 'label',
            title: 'Label',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'linkType',
            title: 'Link To',
            type: 'string',
            options: {
                list: [
                    { title: 'URL', value: 'url' },
                    { title: 'Phone number from Settings', value: 'phone' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'url',
        }),
        defineField({
            name: 'url',
            title: 'URL',
            type: 'url',
            description: 'A page on this site like /contact-us, a full URL, tel: or mailto:',
            hidden: ({ parent }) => isPhone(parent),
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] })
                    .custom((url, { parent }) => (isPhone(parent) || url ? true : 'Add a URL')),
        }),
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            description: 'Light is white, Dark is blue. Light stands out most on dark backgrounds.',
            options: {
                list: [
                    { title: 'Light', value: 'light' },
                    { title: 'Dark', value: 'dark' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'dark',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'align',
            title: 'Alignment',
            type: 'string',
            options: {
                list: [
                    { title: 'Auto', value: 'auto' },
                    { title: 'Left', value: 'left' },
                    { title: 'Center', value: 'center' },
                    { title: 'Right', value: 'right' },
                    { title: 'Full', value: 'full' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            description: 'Auto follows the alignment of the section the button is in. Full stretches the button as wide as the cards, or edge to edge at the bottom of a One Column section set to Full.',
            initialValue: 'auto',
        }),
    ],
    preview: {
        select: { label: 'label', variant: 'variant', url: 'url', linkType: 'linkType' },
        prepare: ({ label, variant, url, linkType }) => ({
            title: label || 'Button',
            subtitle: [
                variant ? `Button · ${variant}` : 'Button',
                linkType === 'phone' ? 'Settings phone' : url,
            ]
                .filter(Boolean)
                .join(' · '),
        }),
    },
})

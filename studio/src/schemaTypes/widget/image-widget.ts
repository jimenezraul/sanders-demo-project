import { defineField, defineType } from 'sanity'
import { ImageIcon } from '@sanity/icons'

export default defineType({
    name: 'imageWidget',
    title: 'Image',
    type: 'object',
    icon: ImageIcon,
    fields: [
        defineField({
            name: 'image',
            title: 'Image',
            type: 'image',
            options: { hotspot: true },
            validation: (rule) => rule.required().assetRequired(),
        }),
        defineField({
            name: 'alt',
            title: 'Alt Text',
            type: 'string',
            description: 'Describes the image for screen readers and search engines.',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'size',
            title: 'Size',
            type: 'string',
            description: 'Small fits logos. Full is as wide as the text.',
            options: {
                list: [
                    { title: 'Small', value: 'small' },
                    { title: 'Medium', value: 'medium' },
                    { title: 'Full', value: 'full' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'medium',
        }),
        defineField({
            name: 'url',
            title: 'Link',
            type: 'url',
            description: 'Optional. A page on this site like /about, or a full URL.',
            validation: (rule) => rule.uri({ allowRelative: true, scheme: ['http', 'https'] }),
        }),
    ],
    preview: {
        select: { alt: 'alt', size: 'size', media: 'image' },
        prepare: ({ alt, size, media }) => ({
            title: alt || 'Image',
            subtitle: size ? `Image · ${size}` : 'Image',
            media,
        }),
    },
})

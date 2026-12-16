import { defineField, defineType } from 'sanity'
import { UserIcon } from '@sanity/icons'

export default defineType({
    name: 'personBanner',
    title: 'Person Banner',
    type: 'object',
    icon: UserIcon,
    description: 'A blue band with a round photo, a name and a button. Put it last to close off the bottom of a section.',
    fields: [
        defineField({
            name: 'photo',
            title: 'Photo',
            type: 'image',
            description: 'Cropped to a circle. Set the hotspot on the face.',
            options: { hotspot: true },
        }),
        defineField({
            name: 'label',
            title: 'Small Text Before the Name',
            type: 'string',
            initialValue: 'In Memoriam',
        }),
        defineField({
            name: 'name',
            title: 'Name',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            description: 'Leave empty to hide the button.',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            type: 'url',
            description: 'A page on this site like /about, or a full URL.',
            hidden: ({ parent }) => !parent?.buttonLabel,
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
    ],
    preview: {
        select: { name: 'name', label: 'label', media: 'photo' },
        prepare: ({ name, label, media }) => ({
            title: name || 'Person Banner',
            subtitle: ['Person Banner', label].filter(Boolean).join(' · '),
            media,
        }),
    },
})

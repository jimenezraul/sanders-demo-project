import { defineArrayMember, defineField, defineType } from 'sanity'
import { StarIcon } from '@sanity/icons'

export default defineType({
    name: 'badgesWidget',
    title: 'Badges',
    type: 'object',
    icon: StarIcon,
    fields: [
        defineField({
            name: 'badges',
            title: 'Badges',
            type: 'array',
            description: 'Shown in one row, in this order. Use dark logos with a transparent background; they turn white on dark sections.',
            of: [
                defineArrayMember({
                    type: 'image',
                    fields: [
                        defineField({
                            name: 'alt',
                            title: 'Alt Text',
                            type: 'string',
                            description: 'The name of the award or organization.',
                            validation: (rule) => rule.required(),
                        }),
                        defineField({
                            name: 'url',
                            title: 'Link',
                            type: 'url',
                            description: 'Optional.',
                        }),
                    ],
                }),
            ],
            options: { layout: 'grid' },
            validation: (rule) => rule.required().min(1),
        }),
    ],
    preview: {
        select: { badges: 'badges', media: 'badges.0' },
        prepare: ({ badges, media }) => ({
            title: 'Badges',
            subtitle: `${badges?.length ?? 0} ${badges?.length === 1 ? 'badge' : 'badges'}`,
            media,
        }),
    },
})

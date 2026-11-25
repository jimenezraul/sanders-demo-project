import { defineField, defineType } from 'sanity'

type Parent = { source?: string } | undefined

const isHosted = (parent: unknown) => (parent as Parent)?.source === 'hosted'

export default defineType({
    name: 'videoEmbed',
    title: 'Video',
    type: 'object',
    fields: [
        defineField({
            name: 'source',
            title: 'Source',
            type: 'string',
            options: {
                list: [
                    { title: 'YouTube', value: 'youtube' },
                    { title: 'Vimeo', value: 'vimeo' },
                    { title: 'Self Hosted', value: 'hosted' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'youtube',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'url',
            title: 'Link',
            type: 'url',
            hidden: ({ parent }) => isHosted(parent),
            validation: (rule) =>
                rule.custom((value, { parent }) =>
                    isHosted(parent) || value ? true : 'Add a video link',
                ),
        }),
        defineField({
            name: 'file',
            title: 'Video File',
            type: 'file',
            options: { accept: 'video/*' },
            hidden: ({ parent }) => !isHosted(parent),
            validation: (rule) =>
                rule.custom((value, { parent }) =>
                    !isHosted(parent) || value?.asset ? true : 'Upload a video file',
                ),
        }),
        defineField({
            name: 'poster',
            title: 'Poster',
            type: 'image',
            description: 'Shown before the video plays.',
            hidden: ({ parent }) => !isHosted(parent),
        }),
    ],
    preview: {
        select: { source: 'source', url: 'url', filename: 'file.asset.originalFilename' },
        prepare: ({ source, url, filename }) => ({
            title: 'Video',
            subtitle: source === 'hosted' ? filename : url,
        }),
    },
})

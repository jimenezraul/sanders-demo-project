import { defineField, defineType } from 'sanity'

export default defineType({
    name: "video",
    title: "Video",
    type: "document",
    fields: [
        defineField({
            name: "title",
            title: "Title",
            type: "string",
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'source',
            title: 'Video Source',
            type: 'string',
            options: {
                list: [
                    { title: 'YouTube', value: 'youtube' },
                    { title: 'Upload', value: 'upload' },
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'youtube',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "youtubeUrl",
            title: "Youtube URL",
            type: "url",
            hidden: ({ document }) => document?.source !== 'youtube',
        }),
        defineField({
            name: "file",
            title: "Media",
            description: 'Upload a video file in MP4 or WebM format.',
            type: "file",
            options: {
                accept: 'video/mp4,video/webm',
            },
            hidden: ({ document }) => document?.source !== 'upload',
        }),
        defineField({
            name: 'poster',
            title: 'Poster Image',
            description: 'Thumbnail image displayed before the video plays.',
            type: 'image',
            options: {
                hotspot: true,
            },
            hidden: ({ document }) => document?.source !== 'upload',
        }),
        defineField({
            name: "category",
            title: "Category",
            description: 'Select the category for this video.',
            type: 'reference',
            to: [{ type: 'videoCategory' }],
        }),
        defineField({
            name: 'order',
            title: 'Order',
            description: 'Lower numbers appear first in lists.',
            type: 'number',
            initialValue: 0,
            validation: (Rule) => Rule.integer().min(0),
        }),
    ]
})
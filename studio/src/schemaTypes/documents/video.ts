import { defineField, defineType } from 'sanity'
import { VideoIcon } from '@sanity/icons'

// A video with its own page at /videos/<slug>, also used by the video widgets
export default defineType({
    name: "video",
    title: "Video",
    type: "document",
    icon: VideoIcon,
    groups: [
        { name: 'video', title: 'Video', default: true },
        { name: 'content', title: 'Page' },
        { name: 'seo', title: 'SEO' },
    ],
    fields: [
        defineField({
            name: "title",
            title: "Title",
            type: "string",
            group: 'video',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'slug',
            title: 'Slug',
            type: 'slug',
            group: 'video',
            description: 'The page of the video is /videos/<slug>.',
            options: {
                source: 'title',
                maxLength: 96,
            },
        }),
        defineField({
            name: 'source',
            title: 'Video Source',
            type: 'string',
            group: 'video',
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
            group: 'video',
            hidden: ({ document }) => document?.source !== 'youtube',
        }),
        defineField({
            name: "file",
            title: "Media",
            description: 'Upload a video file in MP4 or WebM format.',
            type: "file",
            group: 'video',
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
            group: 'video',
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
            group: 'video',
            to: [{ type: 'videoCategory' }],
        }),
        defineField({
            name: 'publishedAt',
            title: 'Published',
            type: 'datetime',
            group: 'video',
            initialValue: () => new Date().toISOString(),
        }),
        defineField({
            name: 'order',
            title: 'Order',
            description: 'Lower numbers appear first in lists.',
            type: 'number',
            group: 'video',
            initialValue: 0,
            validation: (Rule) => Rule.integer().min(0),
        }),
        defineField({
            name: 'body',
            title: 'Transcript',
            type: 'blockContent',
            group: 'content',
            description: 'Shown under the video on its page.',
        }),
        defineField({
            name: 'relatedVideos',
            title: 'Related Videos',
            type: 'array',
            group: 'content',
            of: [{ type: 'reference', to: [{ type: 'video' }] }],
            validation: (Rule) => Rule.unique(),
        }),
        defineField({
            name: 'seo',
            title: 'SEO',
            type: 'seo',
            group: 'seo',
            options: { collapsible: false },
        }),
    ],
    orderings: [
        {
            title: 'Newest first',
            name: 'publishedAtDesc',
            by: [{ field: 'publishedAt', direction: 'desc' }],
        },
    ],
    preview: {
        select: { title: 'title', subtitle: 'category.title' },
    },
})

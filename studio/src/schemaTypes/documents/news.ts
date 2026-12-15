import {defineField, defineType} from 'sanity'

export default defineType({
    name: 'news',
    title: 'News',
    type: 'document',
    groups: [
        {name: 'header', title: 'Header', default: true},
        {name: 'content', title: 'Content'},
        {name: 'seo', title: 'SEO'},
    ],
    fields: [
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            group: 'header',
        }),
        defineField({
            name: 'slug',
            title: 'Slug',
            type: 'slug',
            group: 'header',
            validation: (Rule) => Rule.required(),
            options: {
                source: 'title',
                maxLength: 96,
            },
        }),
        defineField({
            name: 'publishedAt',
            title: 'Published At',
            type: 'datetime',
            group: 'header',
            description: 'Shown on the news card. The newest news appear first.',
            initialValue: () => new Date().toISOString(),
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'category',
            title: 'Category',
            type: 'reference',
            group: 'header',
            to: [{type: 'newsCategory'}],
        }),
        defineField({
            name: 'caseResults',
            title: 'Case Results',
            type: 'reference',
            group: 'header',
            to: [{type: 'caseResult'}],
        }),
        defineField({
            name: 'mainImage',
            title: 'Main image',
            type: 'image',
            group: 'header',
            options: {
                hotspot: true,
            },
        }),
        defineField({
            name: 'body',
            title: 'Body',
            type: 'blockContent',
            group: 'content',
        }),
        defineField({
            name: 'seo',
            title: 'SEO',
            type: 'seo',
            group: 'seo',
        }),
    ],
    orderings: [
        {
            title: 'Newest first',
            name: 'publishedAtDesc',
            by: [{field: 'publishedAt', direction: 'desc'}],
        },
    ],
    preview: {
        select: {
            title: 'title',
            subtitle: 'category.title',
            media: 'mainImage',
        },
    },
})
import {defineField, defineType} from 'sanity'
import {isUniqueInLanguage, languageField} from '../../i18n'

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
        languageField,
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
                isUnique: isUniqueInLanguage,
            },
        }),
        defineField({
            name: 'publishedAt',
            title: 'Published',
            type: 'datetime',
            group: 'header',
            description: 'The date shown on the article and used to sort the news.',
            initialValue: () => new Date().toISOString(),
        }),
        defineField({
            name: 'category',
            title: 'News Category',
            type: 'reference',
            group: 'header',
            description: 'The type of news, like Team Updates. Used by the filter on the News page.',
            to: [{type: 'newsCategory'}],
        }),
        defineField({
            name: 'relatedCaseResult',
            title: 'Related Case Result',
            type: 'reference',
            group: 'header',
            description: 'Optional. The case this article is about, with its amount.',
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
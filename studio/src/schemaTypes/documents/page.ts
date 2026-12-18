import { defineField, defineType } from 'sanity'
import {isUniqueInLanguage, languageField} from '../../i18n'

export default defineType({
    name: 'page',
    title: 'Page',
    type: 'document',
    groups: [
        {name: 'content', title: 'Content', default: true},
        {name: 'seo', title: 'seo'},
    ],
    fields: [
        languageField,
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            group: 'content'
        }),
        defineField({
            name: 'slug',
            title: 'Slug',
            type: 'slug',
            group: 'content',
            description: 'The URL of the page. Can include a parent, like about/our-team for /about/our-team.',
            validation: (Rule) => Rule.required(),
            options: {
                source: 'title',
                maxLength: 96,
                isUnique: isUniqueInLanguage,
            },
        }),
        defineField({
            name: "sections",
            type: "pageBuilder",
            group: 'content'
        }),
        defineField({
            name: 'seo',
            title: 'SEO',
            type: 'seo',
            group: 'seo',
            options: { collapsible: false },
        }),
    ],
    preview: {
        select: {
            title: 'title',
        },
    },
})

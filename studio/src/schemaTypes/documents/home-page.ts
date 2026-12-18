import { defineField, defineType } from 'sanity'
import { HomeIcon } from '@sanity/icons'
import {languageField} from '../../i18n'

export default defineType({
    name: 'homePage',
    title: 'Home Page',
    type: 'document',
    icon: HomeIcon,
    groups: [
        { name: 'content', title: 'Content', default: true },
        { name: 'seo', title: 'SEO' },
    ],
    fields: [
        languageField,
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            group: 'content',
            description: 'Internal title, used in the Studio and as a fallback page title.',
            initialValue: 'Home',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'sections',
            title: 'Sections',
            type: 'pageBuilder',
            group: 'content',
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
        prepare: ({ title }) => ({
            title: title || 'Home Page',
            subtitle: '/',
        }),
    },
})

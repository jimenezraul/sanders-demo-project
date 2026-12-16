import { defineArrayMember, defineField, defineType } from 'sanity'
import { ChevronRightIcon } from '@sanity/icons'

export default defineType({
    name: 'breadcrumbsWidget',
    title: 'Breadcrumbs',
    type: 'object',
    icon: ChevronRightIcon,
    fields: [
        defineField({
            name: 'links',
            title: 'Links in Between',
            type: 'array',
            description: 'Optional. Home and the current page are added automatically. Only add the pages between them, like Attorneys.',
            of: [
                defineArrayMember({
                    type: 'object',
                    name: 'breadcrumbLink',
                    title: 'Link',
                    fields: [
                        defineField({
                            name: 'title',
                            title: 'Title',
                            type: 'string',
                            validation: (rule) => rule.required(),
                        }),
                        defineField({
                            name: 'url',
                            title: 'URL',
                            type: 'url',
                            description: 'A page on this site, like /attorneys',
                            validation: (rule) => rule.required().uri({ allowRelative: true, scheme: ['http', 'https'] }),
                        }),
                    ],
                    preview: { select: { title: 'title', subtitle: 'url' } },
                }),
            ],
        }),
        defineField({
            name: 'currentTitle',
            title: 'Current Page Name',
            type: 'string',
            description: 'Optional. Uses the page title when empty.',
        }),
    ],
    preview: {
        select: { links: 'links', currentTitle: 'currentTitle' },
        prepare: ({ links, currentTitle }) => ({
            title: 'Breadcrumbs',
            subtitle: [
                'Home',
                ...Object.values((links ?? {}) as Record<string, { title?: string }>).map((link) => link?.title),
                currentTitle || 'Page title',
            ]
                .filter(Boolean)
                .join(' | '),
        }),
    },
})

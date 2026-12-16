import { defineField, defineType } from 'sanity'
import { ImageIcon } from '@sanity/icons'

export default defineType({
    name: 'photoBanner',
    title: 'Photo Banner',
    type: 'object',
    icon: ImageIcon,
    fields: [
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            initialValue: 'We Have Your Back',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'text',
            title: 'Text',
            type: 'text',
            rows: 4,
            initialValue:
                'Founded in 1967, The Sanders Law Firm has grown into a large, thriving organization of attorneys, paralegals, medical consultants, and support staff – all committed to providing the highest level of legal representation to injured New Yorkers.',
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            description: 'Leave empty to hide the button.',
            initialValue: 'Get Help Now',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            type: 'url',
            description: 'Use #case-review to go to the form on the same page, a page on this site like /about, or a full URL.',
            initialValue: '#case-review',
            hidden: ({ parent }) => !parent?.buttonLabel,
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
        defineField({
            name: 'photo',
            title: 'Photo',
            type: 'image',
            description: 'Optional. Leave empty to use the Lady Justice photo. The text covers the left side, so pick one with the subject on the right.',
            options: { hotspot: true },
        }),
    ],
    preview: {
        select: { heading: 'heading', media: 'photo' },
        prepare: ({ heading, media }) => ({ title: heading || 'Photo Banner', subtitle: 'Photo Banner', media }),
    },
})

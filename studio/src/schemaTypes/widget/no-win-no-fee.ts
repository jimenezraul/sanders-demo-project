import { defineField, defineType } from 'sanity'

// Call-to-action box over the New York skyline. The background image is part of
// the frontend (frontend/src/assets/new-york-city-view.webp), so it isn't a field here.
export default defineType({
    name: 'noWinNoFee',
    title: 'No Win No Fee',
    type: 'object',
    fields: [
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            initialValue: 'No win no fee',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'text',
            title: 'Text',
            type: 'text',
            rows: 3,
            initialValue:
                'We work on a contingency-fee basis: pay no fees unless you receive a settlement or verdict.',
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            initialValue: 'Contact us',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button Link',
            type: 'url',
            description: 'A page on this site like /contact-us, or a full URL',
            initialValue: '/contact-us',
            validation: (rule) =>
                rule.uri({ allowRelative: true, scheme: ['http', 'https', 'mailto', 'tel'] }),
        }),
    ],
    preview: {
        select: { title: 'heading', subtitle: 'buttonLabel' },
        prepare: ({ title, subtitle }) => ({
            title: title || 'No Win No Fee',
            subtitle: subtitle ? `No Win No Fee · ${subtitle}` : 'No Win No Fee',
        }),
    },
})

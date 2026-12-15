import { defineField, defineType } from 'sanity'
import { EnvelopeIcon } from '@sanity/icons'

export default defineType({
    name: 'caseReview',
    title: 'Case Review Form',
    type: 'object',
    icon: EnvelopeIcon,
    fields: [
        defineField({
            name: 'eyebrow',
            title: 'Small Text Above the Heading',
            type: 'string',
            initialValue: 'Get a Free Case Review',
        }),
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            initialValue: 'Don’t Pay Unless You Win',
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
            name: 'consentText',
            title: 'Consent Text',
            type: 'text',
            rows: 4,
            description: 'Shown next to the checkbox visitors must tick before sending the form.',
            initialValue:
                'I agree to receive communications by text message about my inquiry. You may opt out by replying STOP or ask for more information by replying HELP. Message frequency varies. Message and data rates may apply. You may review our Privacy Policy to learn how your data is used',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            initialValue: 'Get Help Now',
            validation: (rule) => rule.required(),
        }),
    ],
    preview: {
        select: { title: 'heading' },
        prepare: ({ title }) => ({ title: title || 'Case Review Form', subtitle: 'Case Review Form' }),
    },
})

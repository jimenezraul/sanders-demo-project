import { defineArrayMember, defineField, defineType } from 'sanity'
import {languageField} from '../../i18n'

export default defineType({
    name: 'testimonial',
    title: 'Testimonial',
    type: 'document',
    fields: [
        languageField,
        defineField({
            name: 'name',
            title: 'Name',
            type: 'string',
        }),
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            description: 'Optional. A short headline above the review.',
        }),
        defineField({
            name: 'reviewText',
            title: 'Review Text',
            type: 'text',
        }),
        defineField({
            name: 'clientExperiences',
            title: 'Client Experience',
            type: 'array',
            description: 'Optional. The groups this review shows in on the Testimonials page. It can be in more than one.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'clientExperience' }] })],
            validation: (rule) => rule.unique(),
        }),
    ],
    preview: {
        select: {
            title: 'name',
            subtitle: 'title',
        },
    }
})
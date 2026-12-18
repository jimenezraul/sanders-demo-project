import { defineField, defineType } from 'sanity'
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
    ],
    preview: {
        select: {
            title: 'name',
            subtitle: 'title',
        },
    }
})
import { defineField, defineType } from 'sanity'
import { TagIcon } from '@sanity/icons'

// The "Client Experience" taxonomy of the old site's testimonials: Communication, Timeliness,
// Highlighted Attorneys & Staff. A Testimonial Carousel can show the testimonials of one
export default defineType({
    name: 'clientExperience',
    title: 'Client Experience',
    type: 'document',
    icon: TagIcon,
    fields: [
        defineField({
            name: 'title',
            title: 'Title',
            type: 'string',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'slug',
            title: 'Slug',
            type: 'slug',
            validation: (Rule) => Rule.required(),
            options: {
                source: 'title',
                maxLength: 96,
            },
        }),
    ],
    preview: {
        select: {
            title: 'title',
        },
    },
})

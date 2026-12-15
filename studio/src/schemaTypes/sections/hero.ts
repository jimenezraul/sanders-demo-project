import { defineField, defineType } from 'sanity'
import { linkAnnotation } from '../objects/blockContent'

const showFor =
    (...variants: string[]) =>
        ({ parent }: { parent?: { variant?: string } }) =>
            !variants.includes(parent?.variant ?? '')

export default defineType({
    name: 'hero',
    title: 'Hero',
    type: 'object',
    fields: [
        // All layouts
        defineField({
            name: 'variant',
            title: 'Variant',
            type: 'string',
            options: {
                list: [
                    { title: 'Feature', value: 'feature' },
                    { title: 'Standard', value: 'standard' },
                    { title: 'Centered', value: 'centered' }
                ],
                layout: 'radio',
                direction: 'horizontal',
            },
            initialValue: 'feature',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'eyebrow',
            title: 'Eyebrow',
            type: 'string',
        }),
        defineField({
            name: 'heading',
            title: 'Heading',
            type: 'string',
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: 'subheading',
            title: 'Sub-heading',
            description: 'A short line shown below the heading.',
            type: 'string',
        }),
        defineField({
            name: 'intro',
            title: 'Intro',
            type: 'array',
            of: [
                {
                    type: 'block',
                    styles: [{ title: 'Normal', value: 'normal' }],
                    lists: [],
                    marks: {
                        decorators: [
                            { title: 'Strong', value: 'strong' },
                            { title: 'Emphasis', value: 'em' },
                            { title: 'Underline', value: 'underline' },
                        ],
                        annotations: [linkAnnotation],
                    },
                },
            ],
        }),
        defineField({
            name: 'background',
            title: 'Background Image',
            type: 'image',
            options: { hotspot: true },
        }),

        // Feature and Standard only
        defineField({
            name: 'media',
            title: 'Media',
            type: 'object',
            hidden: showFor('feature', 'standard'),
            fields: [
                defineField({
                    name: 'type',
                    title: 'Type',
                    type: 'string',
                    options: {
                        list: [
                            { title: 'None', value: 'none' },
                            { title: 'Photo', value: 'photo' },
                            { title: 'Video', value: 'video' },
                        ],
                        layout: 'radio',
                        direction: 'horizontal',
                    },
                    initialValue: 'none',
                }),
                defineField({
                    name: 'photo',
                    title: 'Photo',
                    type: 'image',
                    options: { hotspot: true, collapsible: false },
                    hidden: ({ parent }) => parent?.type !== 'photo',
                    // Checked here rather than on the alt field, because here `parent` is the
                    // media object, so a photo left over after switching to Video is skipped.
                    // `path` puts the error on the Alt Text input.
                    validation: (rule) =>
                        rule.custom((photo: { asset?: unknown; alt?: string } | undefined, { parent }) => {
                            if ((parent as { type?: string } | undefined)?.type !== 'photo') return true
                            return photo?.asset && !photo.alt
                                ? { message: 'Alt text is required', path: ['alt'] }
                                : true
                        }),
                    components: {
                        field: (props) => props.children,
                    },
                    fields: [
                        defineField({
                            name: 'alt',
                            title: 'Alt Text',
                            type: 'string',
                        }),
                    ],
                }),
                defineField({
                    name: 'videoUrl',
                    title: 'Video URL',
                    type: 'url',
                    hidden: ({ parent }) => parent?.type !== 'video',
                    validation: (rule) => rule.uri({ scheme: ['https'] }),
                }),
            ],
        }),

        // Feature only
        defineField({
            name: 'badges',
            title: 'Show Award Badges',
            description: 'Displays award logos from Site Settings',
            type: 'boolean',
            initialValue: false,
            hidden: showFor('feature'),
        }),

        // Centered and Fade only
        defineField({
            name: 'extra',
            title: 'Extra',
            type: 'string',
            options: {
                list: [
                    { title: 'None', value: 'none' },
                    { title: 'Button', value: 'button' },
                    { title: 'Rating', value: 'rating' },
                    { title: 'Form', value: 'form' },
                    { title: 'Video Categories', value: 'videoCategories' },
                ],
                layout: 'radio',
            },
            initialValue: 'none',
            hidden: showFor('centered', 'fade'),
        }),
        // defineField({
        //   name: 'cta',
        //   title: 'CTA',
        //   type: 'cta',
        //   hidden: ({parent}) =>
        //     !['centered', 'fade'].includes(parent?.variant) || parent?.extra !== 'button',
        // }),
    ],
    preview: {
        select: { title: 'heading', variant: 'variant' },
        prepare: ({ title, variant }) => ({
            title: title || 'Hero',
            subtitle: variant ? `Hero · ${variant}` : 'Hero',
        }),
    },
})
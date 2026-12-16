import { defineArrayMember, defineField, defineType } from 'sanity'
import { PinIcon } from '@sanity/icons'

export default defineType({
    name: 'locationCards',
    title: 'Locations',
    type: 'object',
    icon: PinIcon,
    groups: [
        { name: 'offices', title: 'Offices', default: true },
        { name: 'lastCard', title: 'Last Card' },
    ],
    fields: [
        defineField({
            name: 'offices',
            title: 'Offices',
            type: 'array',
            group: 'offices',
            description: 'Optional. Pick offices to show in this order. Leave empty to show all offices by name. Their address, phone and map come from the Office.',
            of: [defineArrayMember({ type: 'reference', to: [{ type: 'office' }] })],
            validation: (rule) => rule.unique(),
        }),
        defineField({
            name: 'icon',
            title: 'Icon',
            type: 'image',
            group: 'lastCard',
            description: 'Use a white icon, the card is navy blue.',
        }),
        defineField({
            name: 'text',
            title: 'Text',
            type: 'text',
            rows: 4,
            group: 'lastCard',
            description: 'A navy blue card after the offices. Leave empty to hide it.',
        }),
        defineField({
            name: 'buttonLabel',
            title: 'Button Label',
            type: 'string',
            group: 'lastCard',
            description: 'Leave empty to hide the button.',
        }),
        defineField({
            name: 'buttonUrl',
            title: 'Button URL',
            type: 'url',
            group: 'lastCard',
            description: 'A page on this site like /contact-us, or a full URL.',
            hidden: ({ parent }) => !parent?.buttonLabel,
            validation: (rule) =>
                rule
                    .uri({ allowRelative: true, scheme: ['http', 'https'] })
                    .custom((url, { parent }) =>
                        (parent as { buttonLabel?: string } | undefined)?.buttonLabel && !url ? 'Add a URL' : true,
                    ),
        }),
    ],
    preview: {
        select: { offices: 'offices' },
        prepare: ({ offices }) => {
            const count = offices?.length ?? 0
            return {
                title: 'Locations',
                subtitle: count ? `${count} office${count === 1 ? '' : 's'}` : 'All offices',
            }
        },
    },
})

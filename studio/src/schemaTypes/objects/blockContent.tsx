import { defineType, defineArrayMember, defineField } from 'sanity'
import { HighlightIcon } from '@sanity/icons'

type LinkValue = { linkType?: 'url' | 'phone' } | undefined
const isPhone = (parent: unknown) => (parent as LinkValue)?.linkType === 'phone'

// Link mark for rich text. Either a URL (a site path like /contact-us, a full URL, tel: or
// mailto:) or the phone number from Settings, which the frontend query fills in.
export const linkAnnotation = {
  title: 'Link',
  name: 'link',
  type: 'object',
  fields: [
    defineField({
      title: 'Link To',
      name: 'linkType',
      type: 'string',
      options: {
        list: [
          { title: 'URL', value: 'url' },
          { title: 'Phone number from Settings', value: 'phone' },
        ],
        layout: 'radio',
        direction: 'horizontal',
      },
      initialValue: 'url',
    }),
    defineField({
      title: 'URL',
      name: 'href',
      type: 'url',
      description: 'A page on this site like /contact-us, a full URL, tel:5551234567 or mailto:name@example.com',
      hidden: ({ parent }) => isPhone(parent),
      // Plain url fields only accept absolute http(s) links, which rejects
      // site paths, phone links and email links
      validation: (Rule) =>
        Rule.uri({
          allowRelative: true,
          scheme: ['http', 'https', 'mailto', 'tel'],
        }).custom((href, { parent }) => (isPhone(parent) || href ? true : 'Add a URL')),
    }),
  ],
}

// Text options and widgets shared by blockContent and columnContent.
// blockContent adds the widgets that don't fit inside a Contact Card.
export const baseContentMembers = [
  defineArrayMember({
    title: 'Block',
    type: 'block',
    styles: [
      { title: 'Normal', value: 'normal' },
      { title: 'Eyebrow', value: 'eyebrow' },
      { title: 'H1', value: 'h1' },
      { title: 'H2', value: 'h2' },
      { title: 'H3', value: 'h3' },
      { title: 'H4', value: 'h4' },
      { title: 'Quote', value: 'blockquote' },
    ],
    lists: [{ title: 'Bullet', value: 'bullet' }],
    marks: {
      decorators: [
        { title: 'Strong', value: 'strong' },
        { title: 'Emphasis', value: 'em' },
        { title: 'Underline', value: 'underline' },
        {
          title: 'Highlight',
          value: 'highlight',
          icon: HighlightIcon,
          component: ({ children }) => <span style={{ color: '#0a8df5' }}>{children}</span>,
        },
      ],
      annotations: [
        linkAnnotation,
      ],
    },
  }),
  // Widgets for the portable text
  defineArrayMember({ type: 'imageWidget' }),
  defineArrayMember({ type: 'badgesWidget' }),
  defineArrayMember({ type: 'personBanner' }),
  defineArrayMember({ type: 'videoEmbed' }),
  defineArrayMember({ type: 'lawyerCards' }),
  defineArrayMember({ type: 'practiceAreaCards' }),
  defineArrayMember({ type: 'googleReviews' }),
  defineArrayMember({ type: 'testimonialCarousel' }),
  defineArrayMember({ type: 'noWinNoFee' }),
  defineArrayMember({ type: 'buttonWidget' }),
  defineArrayMember({ type: 'dividerWidget' }),
  defineArrayMember({ type: 'caseResultsCarousel' }),
  defineArrayMember({ type: 'featuredResults' }),
  defineArrayMember({ type: 'contactForm' }),
]

export default defineType({
  title: 'Block Content',
  name: 'blockContent',
  type: 'array',
  of: [
    ...baseContentMembers,
    defineArrayMember({ type: 'breadcrumbsWidget' }),
    defineArrayMember({ type: 'locationCards' }),
    defineArrayMember({ type: 'newsFilter' }),
    defineArrayMember({ type: 'newsCards' }),
    defineArrayMember({ type: 'videoLibrary' }),
    defineArrayMember({ type: 'contactCard' }),
    defineArrayMember({ type: 'photoBanner' }),
  ],
})

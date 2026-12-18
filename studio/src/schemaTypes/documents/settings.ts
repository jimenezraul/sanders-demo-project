import { defineField, defineType } from 'sanity'
import {PhoneInput, phoneRule} from '../../components/PhoneInput'
import {languageField, sameLanguageFilter} from '../../i18n'

// for the groups i need Branding, navigation, footer, practice area

export default defineType({
    name: 'settings',
    title: 'Settings',
    type: 'document',
    groups: [
        { name: 'branding', title: 'Branding', default: true },
        { name: 'navigation', title: 'Navigation' },
        { name: 'footer', title: 'Footer' },
        { name: 'practiceArea', title: 'Practice Area' },
    ],
    fields: [
        languageField,
        defineField({
            name: 'siteTitle',
            title: 'Site Title',
            type: 'string',
            group: 'branding',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'logo',
            title: 'Logo',
            type: 'image',
            group: 'branding',
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: 'footerLogo',
            title: 'Footer Logo',
            description: 'Shown on the dark blue footer, so use a white version.',
            type: 'image',
            group: 'branding',
        }),
        defineField({
            name: 'phone',
            title: 'Phone',
            type: 'string',
            group: 'branding',
            components: { input: PhoneInput },
            validation: (Rule) => [Rule.required(), phoneRule(Rule)],
        }),
        defineField({
            name: 'socialLinks',
            title: 'Social Links',
            type: 'array',
            group: 'branding',
            of: [{ type: 'socialLink' }],
        }),
        defineField({
            name: 'badges',
            title: 'Awards & Recognitions',
            description: 'Add badges the firm has earned.',
            type: 'array',
            group: 'branding',
            of: [
                {
                    type: 'image',
                    options: { hotspot: true },
                    fields: [
                        defineField({ name: 'alt', title: 'Alt text', type: 'string' }),
                        defineField({ name: 'url', title: 'Link', type: 'url' }), // optional, if badges link out
                    ],
                },
            ],
            options: { layout: 'grid' },
        }),
        defineField({
            name: 'headerTagline',
            title: 'Header Tagline',
            description: 'Short text in the strip above the header, like "Free consultation 24/7". Also shown above the phone in the footer.',
            type: 'string',
            group: 'navigation',
        }),
        defineField({
            name: 'phoneLabel',
            title: 'Phone Label',
            description: 'How the phone number is shown, like "(833) SANDERS". The link always dials the Phone number.',
            type: 'string',
            group: 'navigation',
        }),
        defineField({
            name: 'navigation',
            title: 'Navigation',
            type: 'array',
            group: 'navigation',
            of: [{ type: 'navigationItem' }],
        }),
        defineField({
            name: 'headerSearch',
            title: 'Header Search',
            type: 'boolean',
            group: 'navigation',
        }),
        defineField({
            name: 'searchHeading',
            title: 'Search Heading',
            type: 'string',
            group: 'navigation',
        }),
        defineField({
            name: 'searchPlaceholder',
            title: 'Search Placeholder',
            type: 'string',
            group: 'navigation',
        }),
        defineField({
            name: 'headerExtraLink',
            title: 'Header Extra Link',
            type: 'navigationItem',
            group: 'navigation',
            description: 'This is an optional link that will be displayed in the header. It can be used for links such as "Español" or "Client Portal".',
        }),
        defineField({
            name: 'footerPhoneLabel',
            title: 'Footer Phone Label',
            description: 'Optional. Leave empty to use the Phone Label from Navigation.',
            type: 'string',
            group: 'footer',
        }),
        defineField({
            name: 'footerDisclaimerTitle',
            title: 'Footer Disclaimer Title',
            description: 'Shown in bold before the disclaimer, like "Attorney Advertising".',
            type: 'string',
            group: 'footer',
        }),
        defineField({
            name: 'footerDisclaimer',
            title: 'Footer Disclaimer',
            type: 'text',
            rows: 3,
            group: 'footer',
        }),
        defineField({
            name: 'footerCopyright',
            title: 'Footer Copyright',
            type: 'string',
            group: 'footer',
        }),
        defineField({
            name: 'footerNavigation',
            title: 'Footer Navigation',
            type: 'array',
            group: 'footer',
            of: [{ type: 'navigationItem' }],
        }),
        defineField({
            name: 'footerLegalLinks',
            title: 'Footer Legal Links',
            type: 'array',
            group: 'footer',
            of: [{ type: 'navigationItem' }],
        }),
        defineField({
            name: 'footerOffices',
            title: 'Footer Offices',
            description: 'Shown side by side, in this order. Drag to reorder.',
            type: 'array',
            group: 'footer',
            of: [{ type: 'reference', to: [{ type: 'office' }] }],
            validation: (Rule) => Rule.unique(),
        }),
        defineField({
            name: 'defaultReviewer',
            title: 'Default Reviewer',
            type: 'reference',
            group: 'practiceArea',
            to: [{ type: 'lawyer' }],
            options: { filter: sameLanguageFilter },
        }),
    ],
})

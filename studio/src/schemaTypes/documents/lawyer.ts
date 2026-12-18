import {defineField, defineType} from 'sanity'
import {PhoneInput, phoneRule} from '../../components/PhoneInput'
import {isUniqueInLanguage, languageField, sameLanguageFilter} from '../../i18n'

export default defineType({
  name: 'lawyer',
  title: 'Lawyer',
  type: 'document',
  groups: [
    {name: 'profile', title: 'Profile', default: true},
    {name: 'credentials', title: 'Credentials'},
    {name: 'contact', title: 'Contact'},
    {name: 'seo', title: 'SEO'},
  ],
  orderings: [
    {
      title: 'Order',
      name: 'orderAsc',
      by: [{field: 'order', direction: 'asc'}],
    },
  ],
  fields: [
    languageField,
    defineField({
      name: 'name',
      title: 'Name',
      type: 'string',
      group: 'profile',
    }),
    defineField({
      name: 'role',
      title: 'Role',
      type: 'string',
      group: 'profile',
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group: 'profile',
      validation: (Rule) => Rule.required(),
      options: {
        source: 'name',
        maxLength: 96,
        isUnique: isUniqueInLanguage,
      },
    }),
    defineField({
      name: 'order',
      title: 'Order',
      type: 'number',
      group: 'profile',
      description: 'This field is used to order the lawyers in the listing. Lower numbers will appear first.',
    }),
    defineField({
      name: 'photo',
      title: 'Photo',
      type: 'image',
      group: 'profile',
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: 'bio',
      title: 'Bio',
      type: 'blockContent',
      group: 'profile',
    }),
    defineField({
      name: 'testimonials',
      title: 'Testimonials',
      type: 'array',
      group: 'profile',
      of: [{type: 'reference', to: [{type: 'testimonial'}]}],
    }),
    defineField({
      name: 'practiceAreas',
      title: 'Practice Areas',
      type: 'array',
      group: 'credentials',
      of: [{type: 'reference', to: [{type: 'practiceArea'}], options: {filter: sameLanguageFilter}}],
    }),
    defineField({
      name: 'education',
      title: 'Education',
      type: 'array',
      group: 'credentials',
      of: [{type: 'string'}],
    }),
    defineField({
      name: 'barAdmissions',
      title: 'Bar Admissions',
      type: 'array',
      group: 'credentials',
      of: [{type: 'string'}],
    }),
    defineField({
      name: 'languages',
      title: 'Languages',
      type: 'array',
      group: 'credentials',
      of: [{type: 'string'}],
    }),
    defineField({
        name: 'speakingEvents',
        title: 'Speaking Events',
        type: 'array',
        group: 'contact',
        of: [{type: 'string'}],
    }),
    defineField({
      name: 'publications',
      title: 'Publications',
      type: 'array',
      group: 'contact',
      of: [{type: 'string'}],
    }),
    defineField({
      name: 'office',
      title: 'Office',
      type: 'reference',
      group: 'contact',
      to: [{type: 'office'}],
    }),
    defineField({
      name: 'email',
      title: 'Email',
      type: 'string',
      group: 'contact',
    }),
    defineField({
      name: 'phone',
      title: 'Phone',
      type: 'string',
      group: 'contact',
      components: {input: PhoneInput},
      validation: phoneRule,
    }),
    defineField({
        name: 'phoneExtension',
        title: 'Phone Extension',
        type: 'string',
        group: 'contact',
    }),
    defineField({
        name: 'fax',
        title: 'Fax',
        type: 'string',
        group: 'contact',
        components: {input: PhoneInput},
        validation: phoneRule,
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seo',
      group: 'seo',
    }),
  ],
  preview: {
    select: {
      title: 'name',
      subtitle: 'role',
      media: 'photo',
    },
  },
})
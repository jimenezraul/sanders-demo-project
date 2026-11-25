import {defineField, defineType} from 'sanity'

export default defineType({
  name: 'redirect',
  title: 'Redirect',
  type: 'document',
  fields: [
    defineField({
      name: 'source',
      title: 'Source Path',
      description: 'The incoming URL path to redirect from (e.g., /old-page).',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'destination',
      title: 'Destination Path',
      description: 'The target URL path or full URL to redirect to (e.g., /new-page).',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'permanent',
      title: 'Permanent Redirect (301)',
      description: 'Toggle on for a permanent 301 redirect, or off for a temporary 302 redirect.',
      type: 'boolean',
      initialValue: true,
    }),
  ],
})

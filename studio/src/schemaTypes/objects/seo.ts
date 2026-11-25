import {defineField, defineType} from 'sanity'

export default defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  components: {
    field: (props) => props.children,
  },
  fields: [
    defineField({
      name: 'metaTitle',
      title: 'Meta title',
      type: 'string',
      description: 'Overrides the post title in search results and browser tabs. Recommended: 50–60 characters.',
      validation: (Rule) =>
        Rule.max(60).warning('Meta titles over 60 characters may be truncated in search results.'),
    }),
    defineField({
      name: 'metaDescription',
      title: 'Meta description',
      type: 'text',
      rows: 3,
      description: 'Overrides the excerpt in search results and social previews. Recommended: 120–160 characters.',
      validation: (Rule) =>
        Rule.max(160).warning('Meta descriptions over 160 characters may be truncated in search results.'),
    }),
    defineField({
      name: 'ogImage',
      title: 'Social share image',
      type: 'image',
      description: 'Overrides the main image when sharing on social media. Recommended size: 1200×630px.',
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: 'canonicalUrl',
      title: 'Canonical URL',
      type: 'url',
      description: 'Overrides the default canonical URL for this post. Useful for syndicated content.',
    }),
    defineField({
      name: 'noIndex',
      title: 'No index',
      type: 'boolean',
      description: 'Prevents search engines from indexing this post. Use with caution.',
    }),
    defineField({
      name: 'noFollow',
      title: 'No follow',
      type: 'boolean',
      description: 'Prevents search engines from following links on this post. Use with caution.',
    }),
    defineField({
      name: 'customSchema',
      title: 'Custom schema',
      type: 'text',
      rows: 4,
      description: 'Add custom JSON-LD schema for this post. Must be valid JSON.',
      validation: (Rule) =>
        Rule.custom((value) => {
          if (!value) return true
          try {
            JSON.parse(value)
            return true
          } catch (e) {
            return 'Invalid JSON'
          }
        }),
    }),
  ],
  options: {
    collapsible: true,
    collapsed: true,
  },
})

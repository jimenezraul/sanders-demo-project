import {defineField, defineType} from 'sanity'

export default defineType({
  name: 'practiceArea',
  title: 'Practice Area',
  type: 'document',
  groups: [
    {name: 'hero', title: 'Hero', default: true},
    {name: 'content', title: 'Content'},
    {name: 'sidebar', title: 'Sidebar'},
    {name: 'bottomForm', title: 'Bottom Form'},
    {name: 'card', title: 'Listing card'},
    {name: 'seo', title: 'SEO'},
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'hero',
    }),
    defineField({
      name: 'shortTitle',
      title: 'Short Title',
      type: 'string',
      group: 'hero',
      description: 'This is used for the hero section and the listing card. Keep it short and sweet.',
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      group: 'hero',
      validation: (Rule) => Rule.required(),
      options: {
        source: 'title',
        maxLength: 96,
      },
    }),
    defineField({
      name: 'parent',
      title: 'Parent Practice Area',
      type: 'reference',
      group: 'hero',
      to: [{type: 'practiceArea'}],
      description: 'If this practice area is a sub-area of another, select the parent here.',
    }),
    defineField({
      name: 'mainImage',
      title: 'Main image',
      type: 'image',
      group: 'hero',
      options: {
        hotspot: true,
      },
			fields: [
				defineField({
					name: 'alt',
					title: 'Alternative text',
					type: 'string',
					validation: (Rule) => Rule.required(),
				}),
			],
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'blockContent',
      group: 'content',
    }),
    defineField({
      name: 'extraSection',
      title: 'Extra Section',
      type: 'blockContent',
      group: 'content',
      description: 'This section is optional. Use it for additional content, such as testimonials, related pages, or any other section.',
    }),
    defineField({
      name: 'office',
      title: 'Office',
      type: 'reference',
      group: 'sidebar',
      to: [{type: 'office'}],
    }),
    defineField({
      name: 'relatedPracticeAreas',
      title: 'Related Practice Areas',
      type: 'array',
      group: 'sidebar',
      of: [{type: 'reference', to: [{type: 'practiceArea'}]}],
    }),
    defineField({
      name: 'cardImage',
      title: 'Card Image',
      type: 'image',
      group: 'card',
      description: 'The photo behind the title on practice area cards. The card text is the Short Title.',
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seo',
      group: 'seo',
      options: { collapsible: false },
    }),
  ],
  preview: {
    select: {
      title: 'title',
      author: 'author.name',
      media: 'mainImage',
    },
    prepare(selection) {
      const {author} = selection
      return {...selection, subtitle: author && `by ${author}`}
    },
  },
})

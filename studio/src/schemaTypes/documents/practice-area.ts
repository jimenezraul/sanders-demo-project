import {defineArrayMember, defineField, defineType} from 'sanity'
import {linkAnnotation} from '../objects/blockContent'
import {sectionsMenu} from '../objects/pageBuilder'
import {isUniqueInLanguage, languageField, sameLanguageFilter} from '../../i18n'

export default defineType({
  name: 'practiceArea',
  title: 'Practice Area',
  type: 'document',
  groups: [
    {name: 'hero', title: 'Hero', default: true},
    {name: 'content', title: 'Content'},
    {name: 'sidebar', title: 'Sidebar'},
    {name: 'card', title: 'Listing card'},
    {name: 'seo', title: 'SEO'},
  ],
  fields: [
    languageField,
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
      description: 'The URL of the page. Can include a parent, like new-york-car-accident-lawyer/hit-and-run.',
      validation: (Rule) => Rule.required(),
      options: {
        source: 'title',
        maxLength: 96,
        isUnique: isUniqueInLanguage,
      },
    }),
    defineField({
      name: 'parent',
      title: 'Parent Practice Area',
      type: 'reference',
      group: 'hero',
      to: [{type: 'practiceArea'}],
      options: {filter: sameLanguageFilter},
      description: 'If this practice area is a sub-area of another, select the parent here.',
    }),
    defineField({
      name: 'intro',
      title: 'Intro',
      type: 'array',
      group: 'hero',
      description: 'A short paragraph under the title.',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [{title: 'Normal', value: 'normal'}],
          lists: [],
          marks: {
            decorators: [
              {title: 'Strong', value: 'strong'},
              {title: 'Emphasis', value: 'em'},
            ],
            annotations: [linkAnnotation],
          },
        }),
      ],
    }),
    defineField({
      name: 'mainImage',
      title: 'Background Image',
      type: 'image',
      group: 'hero',
      description: 'Optional. The photo behind the title at the top of the page. Leave empty to use the Manhattan skyline. The Featured image, shown on Google, is in the SEO tab, and the one for the cards is in the Listing card tab.',
      options: {
        hotspot: true,
      },
    }),
    defineField({
      name: 'reviewedBy',
      title: 'Content Reviewed By',
      type: 'reference',
      group: 'content',
      description: 'Optional. Uses the Default Reviewer from Settings when empty.',
      to: [{type: 'lawyer'}],
      options: {filter: sameLanguageFilter},
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'blockContent',
      group: 'content',
      description: 'Every Heading 2 is added to the table of contents.',
    }),
    defineField({
      name: 'extraSections',
      title: 'Extra Sections',
      type: 'array',
      group: 'content',
      description: 'Optional. Full width sections below the article and the sidebar, above the case review form.',
      of: [
        defineArrayMember({type: 'oneColumn'}),
        defineArrayMember({type: 'twoColumn'}),
        defineArrayMember({type: 'caseResults'}),
        defineArrayMember({type: 'recentNews'}),
      ],
      options: {insertMenu: sectionsMenu},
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
      of: [{type: 'reference', to: [{type: 'practiceArea'}], options: {filter: sameLanguageFilter}}],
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
      media: 'cardImage',
    },
    prepare(selection) {
      const {author} = selection
      return {...selection, subtitle: author && `by ${author}`}
    },
  },
})

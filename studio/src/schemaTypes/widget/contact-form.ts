import {defineField, defineType} from 'sanity'
import {EnvelopeIcon} from '@sanity/icons'

// The free consultation form, to put in any text: the same fields and sending as the Case Review
// Form section, with its button centered. Write the heading and the text above it as text blocks
export default defineType({
  name: 'contactForm',
  title: 'Contact Form',
  type: 'object',
  icon: EnvelopeIcon,
  description:
    'The free consultation form: name, phone, email, what happened and details, sent like the Case Review Form. The labels are in the code, in English and Spanish. Write the heading and text above it as text, and center the section to center them.',
  fields: [
    defineField({
      name: 'buttonLabel',
      title: 'Button Label',
      type: 'string',
      description: 'Optional. "Get Help Now" (or "Obtenga ayuda ahora" on Spanish pages) when empty.',
    }),
  ],
  preview: {
    select: {buttonLabel: 'buttonLabel'},
    prepare: ({buttonLabel}) => ({
      title: 'Contact Form',
      subtitle: `Button: ${buttonLabel || 'Get Help Now'}`,
      media: EnvelopeIcon,
    }),
  },
})

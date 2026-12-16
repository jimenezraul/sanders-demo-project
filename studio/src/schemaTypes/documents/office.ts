import {defineField, defineType} from 'sanity'
import {PhoneInput, phoneRule} from '../../components/PhoneInput'

export default defineType({
  name: 'office',
  title: 'Office',
  type: 'document',
  groups: [
    {name: 'details', title: 'Details', default: true},
    {name: 'address', title: 'Address'}
  ],
    fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'details',
    }),
    defineField({
      name: 'phone',
      title: 'Phone',
      type: 'string',
      group: 'details',
      components: {input: PhoneInput},
      validation: phoneRule,
    }),
    defineField({
        name: 'hours',
        title: 'Hours',
        type: 'string',
        group: 'details',
    }),
    defineField({
      name: 'street',
      title: 'Street',
      type: 'string',
      group: 'address',
    }),
    defineField({
      name: 'city',
      title: 'City',
      type: 'string',
      group: 'address',
    }),
    defineField({
      name: 'state',
      title: 'State',
      type: 'string',
      group: 'address',
    }),
    defineField({
      name: 'zip',
      title: 'Zip Code',
      type: 'string',
      group: 'address',
    }),
    defineField({
        name: 'mapUrl',
        title: 'Map URL',   
        type: 'url',
        group: 'address',
        description: 'This is the URL for the Google Maps location of the office. It will be used to link the address to Google Maps.',
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'street'
    }
  }
})
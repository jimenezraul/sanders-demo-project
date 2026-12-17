import {defineType} from 'sanity'
import {baseContentMembers} from './blockContent'

// Rich text used inside a Contact Card
export default defineType({
  title: 'Column Content',
  name: 'columnContent',
  type: 'array',
  of: baseContentMembers,
})

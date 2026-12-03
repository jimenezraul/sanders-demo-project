import {defineType} from 'sanity'
import {baseContentMembers} from './blockContent'

// Rich text used inside a column of the Columns widget
export default defineType({
  title: 'Column Content',
  name: 'columnContent',
  type: 'array',
  of: baseContentMembers,
})

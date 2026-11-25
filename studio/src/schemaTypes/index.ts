import documentTypes from './documents'
import objects from './objects'
import sections from './sections'
import widget from './widget'


// Export an array of all the schema types.  This is used in the Sanity Studio configuration. https://www.sanity.io/docs/schema-types

export const schemaTypes = [
    ...documentTypes,
    ...objects,
    ...sections,
    ...widget
]

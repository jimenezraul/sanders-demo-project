import {at, defineMigration, setIfMissing} from 'sanity/migrate'
import {defaultLanguage, translatedTypes} from '../../src/i18n'

// Documents saved before translations were added have no language. The site already treats
// them as English; this saves that on them, so the Translations button and the Studio lists
// agree with the site.
//
// Dry run:  npx sanity migration run set-default-language
// Run:      npx sanity migration run set-default-language --no-dry-run
export default defineMigration({
  title: 'Set the language of documents without one to English',
  documentTypes: translatedTypes,
  filter: '!defined(language)',
  migrate: {
    document() {
      return [at('language', setIfMissing(defaultLanguage))]
    },
  },
})

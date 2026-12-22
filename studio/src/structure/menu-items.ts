import type { ComponentType } from 'react'
import type { ListItemBuilder, StructureBuilder } from 'sanity/structure'
import { defaultLanguage, languageOf, languages } from '../i18n'
import {
    BookIcon,
    DocumentTextIcon,
    StarFilledIcon,
    UsersIcon,
    ThListIcon,
    TagIcon,
    PanelRightIcon,
    CaseIcon,
    EarthAmericasIcon,
    VideoIcon,
    SyncIcon,
    HomeIcon
} from '@sanity/icons'

const apiVersion = '2025-02-19'

// A list per language. New documents get the language of the list they're created in
const translatedTypeList = (S: StructureBuilder, type: string, title: string, icon: ComponentType) =>
    S.list()
        .title(title)
        .items(
            languages.map((language) =>
                S.listItem()
                    .id(language.id)
                    .title(language.title)
                    .icon(icon)
                    .child(
                        S.documentList()
                            .id(`${type}-${language.id}`)
                            .title(`${title} (${language.title})`)
                            .schemaType(type)
                            .apiVersion(apiVersion)
                            .filter(`_type == $type && ${languageOf} == $language`)
                            .params({ type, language: language.id })
                            .initialValueTemplates([S.initialValueTemplateItem(`${type}-${language.id}`)])
                    )
            )
        )

// A singleton per language. The English one has a fixed ID. The others are made with the
// Translations button on the English one, which links them, so they can't be created here
const translatedSingleton = (S: StructureBuilder, type: string, title: string, icon: ComponentType) =>
    S.list()
        .title(title)
        .items(
            languages.map((language) =>
                S.listItem()
                    .id(language.id)
                    .title(language.title)
                    .icon(icon)
                    .child(
                        language.id === defaultLanguage
                            ? S.document()
                                  .schemaType(type)
                                  .documentId(type)
                                  .initialValueTemplate(`${type}-${language.id}`)
                                  .title(`${title} (${language.title})`)
                            : S.documentList()
                                  .id(`${type}-${language.id}`)
                                  .title(`${title} (${language.title})`)
                                  .schemaType(type)
                                  .apiVersion(apiVersion)
                                  .filter('_type == $type && language == $language')
                                  .params({ type, language: language.id })
                                  .initialValueTemplates([])
                    )
            )
        )

export const homePageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Home Page')
        .icon(HomeIcon)
        .child(translatedSingleton(S, 'homePage', 'Home Page', HomeIcon))

export const pageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Pages')
        .icon(DocumentTextIcon)
        .child(translatedTypeList(S, 'page', 'Pages', DocumentTextIcon))

export const practiceAreaMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Practice Areas')
        .icon(PanelRightIcon)
        .child(translatedTypeList(S, 'practiceArea', 'Practice Areas', PanelRightIcon))

export const newsMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('News')
        .icon(BookIcon)
        .child(
            S.list()
                .title('News')
                .items([
                    S.listItem()
                        .title('All News')
                        .icon(DocumentTextIcon)
                        .child(translatedTypeList(S, 'news', 'News', DocumentTextIcon)),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('newsCategory')),
                ])
        )

export const testimonialMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Testimonials')
        .icon(StarFilledIcon)
        .child(
            S.list()
                .title('Testimonials')
                .items([
                    S.listItem()
                        .title('All Testimonials')
                        .icon(StarFilledIcon)
                        .child(translatedTypeList(S, 'testimonial', 'Testimonials', StarFilledIcon)),
                    S.listItem()
                        .title('Client Experience')
                        .icon(TagIcon)
                        .child(S.documentTypeList('clientExperience')),
                ])
        )

export const lawyerMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Lawyers')
        .icon(UsersIcon)
        .child(translatedTypeList(S, 'lawyer', 'Lawyers', UsersIcon))

export const officeMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Offices')
        .icon(CaseIcon)
        .child(S.documentTypeList('office'))

export const caseResultMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Case Results')
        .icon(ThListIcon)
        .child(
            S.list()
                .title('Case Results')
                .items([
                    S.listItem()
                        .title('All Case Results')
                        .icon(DocumentTextIcon)
                        .child(translatedTypeList(S, 'caseResult', 'Case Results', DocumentTextIcon)),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('caseCategory')),
                ])
        )

export const videoMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Videos')
        .icon(VideoIcon)
        .child(
            S.list()
                .title('Videos')
                .items([
                    S.listItem()
                        .title('All Videos')
                        .icon(VideoIcon)
                        .child(S.documentTypeList('video').defaultOrdering([{ field: 'publishedAt', direction: 'desc' }])),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('videoCategory')),
                ])
        )

        export const redirectMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Redirect')
        .icon(SyncIcon)
        .child(S.documentTypeList('redirect'))

// setting is a si
export const settingsMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Settings')
        .icon(EarthAmericasIcon)
        .child(translatedSingleton(S, 'settings', 'Settings', EarthAmericasIcon))

export const dividerMenuItem = (S: StructureBuilder, title: string): ReturnType<StructureBuilder['divider']> => {
    return S.divider().title(title)
}
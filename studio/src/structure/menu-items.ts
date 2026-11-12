import type { ListItemBuilder, StructureBuilder } from 'sanity/structure'
import {
    BookIcon,
    DocumentTextIcon,
    StarFilledIcon,
    UsersIcon,
    ThListIcon,
    TagIcon,
    PanelRightIcon,
    CaseIcon,
    EarthAmericasIcon
} from '@sanity/icons'

export const pageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Pages')
        .icon(DocumentTextIcon)
        .child(S.documentTypeList('page').title('Pages'))

export const practiceAreaMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Practice Areas')
        .icon(PanelRightIcon)
        .child(S.documentTypeList('practiceArea').title('Practice Areas'))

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
                        .child(S.documentTypeList('news').title('All News')),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('newsCategory').title('Categories')),
                ])
        )

export const testimonialMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Testimonials')
        .icon(StarFilledIcon)
        .child(S.documentTypeList('testimonial').title('Testimonials'))

export const lawyerMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Lawyers')
        .icon(UsersIcon)
        .child(S.documentTypeList('lawyer').title('Lawyers'))

export const officeMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Offices')
        .icon(CaseIcon)
        .child(S.documentTypeList('office').title('Offices'))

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
                        .child(S.documentTypeList('caseResult').title('All Case Results')),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('caseCategory').title('Categories')),
                ])
        )

export const settingsMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Settings')
        .icon(EarthAmericasIcon)
        .child(S.documentTypeList('settings').title('Settings'))

export const DividerMenuItem = (S: StructureBuilder, title: string): ReturnType<StructureBuilder['divider']> => {
    return S.divider().title(title)
}
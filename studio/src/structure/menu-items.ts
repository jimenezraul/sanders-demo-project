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
    EarthAmericasIcon,
    VideoIcon,
    SyncIcon,
    HomeIcon
} from '@sanity/icons'

export const homePageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Home Page')
        .icon(HomeIcon)
        .child(
            S.document()
                .schemaType('homePage')
                .documentId('homePage')
                .title('Home Page')
        )

export const pageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Pages')
        .icon(DocumentTextIcon)
        .child(S.documentTypeList('page'))

export const practiceAreaMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Practice Areas')
        .icon(PanelRightIcon)
        .child(S.documentTypeList('practiceArea'))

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
                        .child(S.documentTypeList('news')),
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
        .child(S.documentTypeList('testimonial'))

export const lawyerMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Lawyers')
        .icon(UsersIcon)
        .child(S.documentTypeList('lawyer'))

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
                        .child(S.documentTypeList('caseResult')),
                    S.listItem()
                        .title('Categories')
                        .icon(TagIcon)
                        .child(S.documentTypeList('caseCategory')),
                ])
        )

export const videoMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Video')
        .icon(VideoIcon)
        .child(S.documentTypeList('video'))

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
        .child(
            S.document()
                .schemaType('settings')
                .documentId('settings')
                .title('Settings')
        )

export const dividerMenuItem = (S: StructureBuilder, title: string): ReturnType<StructureBuilder['divider']> => {
    return S.divider().title(title)
}
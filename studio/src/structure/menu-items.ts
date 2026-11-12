import type { ListItemBuilder, StructureBuilder } from 'sanity/structure'
import {
  DocumentsIcon, 
  EditIcon, 
  HomeIcon, 
  PublishIcon, 
  DocumentTextIcon, 
  StarFilledIcon, 
  UsersIcon, 
  ThListIcon, 
  AddIcon, 
  TagIcon, 
  CogIcon, 
  TranslateIcon,
  CaseIcon,
} from '@sanity/icons'

export const pageMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Pages')
        .icon(DocumentTextIcon)
        .child(S.documentTypeList('page').title('Pages'))

export const practiceAreaMenuItem = (S: StructureBuilder): ListItemBuilder =>
    S.listItem()
        .title('Practice Areas')
        .icon(CaseIcon)
        .child(S.documentTypeList('practiceArea').title('Practice Areas'))

export const DividerMenuItem = (S: StructureBuilder, title: string): ReturnType<StructureBuilder['divider']> => {
    return S.divider().title(title)
}
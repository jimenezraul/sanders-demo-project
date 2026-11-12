import type { StructureResolver } from 'sanity/structure'

// Import the menu items for the structure
import {
    pageMenuItem,
    practiceAreaMenuItem,
    newsMenuItem,
    testimonialMenuItem,
    lawyerMenuItem,
    officeMenuItem,
    caseResultMenuItem,
    settingsMenuItem,
    DividerMenuItem
} from './menu-items'

export const structure: StructureResolver = (S) => {
    return S.list()
        .title('The Sanders Law Firm')
        .items([
            DividerMenuItem(S, 'Documents'),

            pageMenuItem(S),
            practiceAreaMenuItem(S),
            newsMenuItem(S),
            testimonialMenuItem(S),
            caseResultMenuItem(S),
            lawyerMenuItem(S),
            officeMenuItem(S),

            DividerMenuItem(S, 'Settings'),

            settingsMenuItem(S),
        ])
}

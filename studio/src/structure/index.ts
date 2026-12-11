import type { StructureResolver } from 'sanity/structure'

// Import the menu items for the structure
import {
    homePageMenuItem,
    pageMenuItem,
    practiceAreaMenuItem,
    newsMenuItem,
    testimonialMenuItem,
    lawyerMenuItem,
    officeMenuItem,
    caseResultMenuItem,
    settingsMenuItem,
    dividerMenuItem,
    videoMenuItem,
    redirectMenuItem
} from './menu-items'

export const structure: StructureResolver = (S) => {
    return S.list()
        .title('The Sanders Law Firm')
        .items([
            homePageMenuItem(S),
            
            dividerMenuItem(S, 'Documents'),

            pageMenuItem(S),
            practiceAreaMenuItem(S),
            newsMenuItem(S),
            testimonialMenuItem(S),
            caseResultMenuItem(S),
            lawyerMenuItem(S),
            officeMenuItem(S),
            videoMenuItem(S),
            redirectMenuItem(S),

            dividerMenuItem(S, 'Settings'),

            settingsMenuItem(S),
        ])
}

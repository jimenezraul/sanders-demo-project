import type { StructureResolver } from 'sanity/structure'

// Import the menu items for the structure
import { 
    pageMenuItem,
    practiceAreaMenuItem,
    DividerMenuItem
} from './menu-items'

export const structure: StructureResolver = (S) => {
    return S.list()
        .title('The Sanders Law Firm')
        .items([
            DividerMenuItem(S, 'Documents'),
            pageMenuItem(S),
            practiceAreaMenuItem(S),
            
            DividerMenuItem(S, 'Settings'),
        ])
}

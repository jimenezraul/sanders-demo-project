import { defineType, defineArrayMember, type InsertMenuOptions } from "sanity";

// The section picker, with a picture of each section
export const sectionsMenu: InsertMenuOptions = {
    views: [
        {
            name: 'grid',
            previewImageUrl: (schemaTypeName) =>
                `/static/page-builder-thumbnails/${schemaTypeName}.webp`,
        },
        { name: 'list' },
    ],
};

export const pageBuilderType = defineType({
    name: "pageBuilder",
    type: "array",
    of: [
        defineArrayMember({ type: "hero" }),
        defineArrayMember({ type: "banner" }),
        defineArrayMember({ type: "promoBanner" }),
        defineArrayMember({ type: "breadcrumbsSection" }),
        defineArrayMember({ type: "oneColumn" }),
        defineArrayMember({ type: "twoColumn" }),
        defineArrayMember({ type: "dividerSection" }),
        defineArrayMember({ type: "recentNews" }),
        defineArrayMember({ type: "caseResults" }),
        defineArrayMember({ type: "caseReview" }),
    ],
    options: { insertMenu: sectionsMenu },
});

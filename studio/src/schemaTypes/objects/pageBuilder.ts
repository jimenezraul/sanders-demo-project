import { defineType, defineArrayMember } from "sanity";

export const pageBuilderType = defineType({
    name: "pageBuilder",
    type: "array",
    of: [
        defineArrayMember({ type: "hero" }),
        defineArrayMember({ type: "banner" }),
        defineArrayMember({ type: "breadcrumbsSection" }),
        defineArrayMember({ type: "oneColumn" }),
        defineArrayMember({ type: "twoColumn" }),
        defineArrayMember({ type: "dividerSection" }),
        defineArrayMember({ type: "recentNews" }),
        defineArrayMember({ type: "caseResults" }),
        defineArrayMember({ type: "caseReview" }),
    ],
    options: {
        insertMenu: {
            views: [
                {
                    name: 'grid',
                    previewImageUrl: (schemaTypeName) =>
                        `/static/page-builder-thumbnails/${schemaTypeName}.webp`,
                },
                { name: 'list' },
            ],
            groups: [
                // optional category filters, e.g. Hero, Content, CTA
            ],
        },
    },
});
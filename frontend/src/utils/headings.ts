import { stegaClean } from "@sanity/client/stega";
import type { PortableTextBlock } from "@portabletext/types";
import { slugify } from ".";
import type { ColumnsWidget, ContactCardWidget, RichTextValue } from "./sanity";

// Inside a component the text is nested in links and highlights, so this goes through every level
type TextNode = { text?: unknown; children?: unknown };
const nestedText = ({ text, children }: TextNode): string =>
  Array.isArray(children) ? children.map((child) => nestedText(child as TextNode)).join("") : String(text ?? "");

const plainText = (block: PortableTextBlock) => stegaClean(nestedText(block)).trim();

/** The anchor of a heading, the same in the text and in the table of contents */
export const headingId = (block: PortableTextBlock) => slugify(plainText(block)) || undefined;

/** Every H2 of a rich text field in order, also inside Columns and Contact Cards, for a table of contents */
export function getHeadings(value?: RichTextValue | null): { id: string; text: string }[] {
  return (value ?? []).flatMap((item) => {
    if (item._type === "columnsWidget" && "columns" in item) {
      return ((item as ColumnsWidget).columns ?? []).flatMap((column) => getHeadings(column.content));
    }
    if (item._type === "contactCard" && "heading" in item) {
      const { heading, content } = item as ContactCardWidget;
      const text = stegaClean(heading ?? "").trim();
      return [...(slugify(text) ? [{ id: slugify(text), text }] : []), ...getHeadings(content)];
    }
    if (item._type !== "block" || (item as PortableTextBlock).style !== "h2") return [];
    const id = headingId(item as PortableTextBlock);
    return id ? [{ id, text: plainText(item as PortableTextBlock) }] : [];
  });
}

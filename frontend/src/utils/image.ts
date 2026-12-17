import { createImageUrlBuilder } from "@sanity/image-url";
import type { SanityImageSource } from "@sanity/image-url";
import { sanityClient } from "sanity:client";

const builder = createImageUrlBuilder(sanityClient);

export function urlFor(source: SanityImageSource) {
  return builder.image(source);
}

/**
 * Generates a responsive srcset string using Sanity's image CDN.
 * Widths should be in ascending order.
 */
export function buildSrcSet(
  source: SanityImageSource,
  widths: number[],
  quality = 80,
): string {
  return widths
    .map(
      (w) =>
        `${builder.image(source).width(w).auto("format").quality(quality).url()} ${w}w`,
    )
    .join(", ");
}

/**
 * src and srcset for an image shown at a fixed height, like a logo: one for standard screens
 * and one for sharp (2x) screens. Never bigger than the original.
 */
export function fixedHeight(source: SanityImageSource, height: number) {
  const at = (h: number) => builder.image(source).height(h).fit("max").auto("format").url();
  return { src: at(height), srcset: `${at(height)} 1x, ${at(height * 2)} 2x` };
}

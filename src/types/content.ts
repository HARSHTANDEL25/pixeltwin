/**
 * Shared primitives for section props.
 *
 * Rule: components receive plain, serialisable typed objects. Whatever feeds
 * src/lib/content (static files today, an API or CMS later) maps into these types
 * there, so swapping the source never changes a component.
 */

export interface ImageAsset {
  url: string;
  /** Alt text. Empty string = decorative. */
  alt: string;
  width: number;
  height: number;
  mimeType?: string;
}

export interface LinkItem {
  label: string;
  href: string;
  external?: boolean;
}

/**
 * Every section entry carries a stable id and its section type.
 * `type` is the discriminator SectionRenderer switches on.
 */
export interface SectionBase<TType extends string> {
  id: string;
  type: TType;
}

export interface SeoFields {
  title: string;
  description: string;
  ogImage?: ImageAsset;
  noIndex?: boolean;
}

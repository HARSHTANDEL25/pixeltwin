/**
 * FONTS: orchestrator-owned. Builders never edit this file.
 *
 * Reference: isuzuute.com.au. Exact files downloaded by
 * `node scripts/extract/fonts-download.mjs` (see docs/research/isuzuute.com.au/fonts-local.json).
 * The client's web-font licence covers this POC (confirmed 2026-11-25).
 *
 * Every face is declared EXACTLY as the reference's @font-face rules declare it,
 * including its quirks, because that's what the browser renders:
 * - "Montserrat" is declared as weight 400 normal but its file is Montserrat-BlackItalic.
 *   Headings request weight 300 and get this face (heavy italic look). Don't "fix" it.
 * - riftdemi/riftbold have only a 400 face. Headings request 500, which is NOT synthesised.
 * - icomoon has only a 400 face. The CTA chevron requests 700, which IS synthesised bold
 *   in the reference, so we keep font-synthesis at its default.
 * - aktiv_groteskbold is a separate family (weight 700), not a weight of aktiv_grotesk.
 *
 * adjustFontFallback: false, so a failed load looks obviously wrong in QA instead of
 * rendering a metric-matched Arial.
 */
import localFont from "next/font/local";

export const riftDemi = localFont({
  src: [{ path: "../../public/fonts/riftdemi-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-rift-demi-face",
  display: "swap",
  adjustFontFallback: false,
});

export const riftBold = localFont({
  src: [{ path: "../../public/fonts/riftbold-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-rift-bold-face",
  display: "swap",
  adjustFontFallback: false,
});

export const aktivGrotesk = localFont({
  src: [
    { path: "../../public/fonts/aktiv-grotesk-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/aktiv-grotesk-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-aktiv-face",
  display: "swap",
  adjustFontFallback: false,
});

export const aktivGroteskBold = localFont({
  src: [{ path: "../../public/fonts/aktiv-groteskbold-700-normal.woff2", weight: "700", style: "normal" }],
  variable: "--font-aktiv-bold-face",
  display: "swap",
  adjustFontFallback: false,
});

// Declared 400 normal by the reference; the file is Montserrat Black Italic (see above).
// Not preloaded: only the feature-carousel headings use it, well below the fold, and an 89 KB
// preload would compete with the LCP hero image.
export const montserrat = localFont({
  src: [{ path: "../../public/fonts/montserrat-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-montserrat-face",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

// Icon font (CTA chevron U+E943 and other glyphs).
export const icomoon = localFont({
  src: [{ path: "../../public/fonts/icomoon-400-normal.woff", weight: "400", style: "normal" }],
  variable: "--font-icomoon-face",
  display: "block",
  adjustFontFallback: false,
});

/** Applied to <html>. Every font's `.variable` must be listed here. */
export const fontVariables = [riftDemi, riftBold, aktivGrotesk, aktivGroteskBold, montserrat, icomoon]
  .map((f) => f.variable)
  .join(" ");

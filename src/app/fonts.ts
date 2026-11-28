/**
 * FONTS: orchestrator-owned. Builders never edit this file.
 *
 * isuzuute.com.au's own font files (docs/research/isuzuute.com.au/fonts.json; the
 * themes/iua/fonts set from pre-optimized-min.css, which wins the cascade), saved to
 * public/fonts/. Only the faces the tow calculator uses are loaded:
 *   riftdemi      headings (site h1/h2)
 *   riftbold      buttons and labels (uppercase)
 *   aktiv_grotesk body copy, 400 + the site's separate "aktiv_groteskbold" face as 700
 */
import localFont from "next/font/local";

export const riftDemi = localFont({
  src: [{ path: "../../public/fonts/riftdemi-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--ff-rift-demi",
  display: "swap",
  adjustFontFallback: false, // a failed load must look obviously wrong in QA
});

export const riftBold = localFont({
  src: [{ path: "../../public/fonts/riftbold-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--ff-rift-bold",
  display: "swap",
  adjustFontFallback: false,
});

export const aktivGrotesk = localFont({
  src: [
    { path: "../../public/fonts/aktiv-grotesk-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/aktiv-grotesk-bold-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--ff-aktiv-grotesk",
  display: "swap",
  adjustFontFallback: false,
});

export const fontVariables = [riftDemi.variable, riftBold.variable, aktivGrotesk.variable].join(" ");

/**
 * FONTS: orchestrator-owned. Builders never edit this file.
 *
 * The reference's OWN font files (public/fonts/, from `node scripts/extract/fonts-download.mjs`),
 * one localFont per family in docs/research/isuzuute.com.au/fonts.json → loaded.
 * Each family is declared at the single weight the reference declares (400): headings ask for
 * 500 and render the 400 face exactly as on the reference (no synthetic bold below 600).
 */
import localFont from "next/font/local";

export const riftDemi = localFont({
  src: [{ path: "../../public/fonts/riftdemi-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-riftdemi",
  display: "swap",
  adjustFontFallback: false,
});

export const riftBold = localFont({
  src: [{ path: "../../public/fonts/riftbold-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-riftbold",
  display: "swap",
  adjustFontFallback: false,
});

export const aktivGrotesk = localFont({
  src: [
    { path: "../../public/fonts/aktiv-grotesk-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/aktiv-grotesk-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-aktiv-grotesk",
  display: "swap",
  adjustFontFallback: false,
});

export const fontVariables = [riftDemi.variable, riftBold.variable, aktivGrotesk.variable].join(" ");

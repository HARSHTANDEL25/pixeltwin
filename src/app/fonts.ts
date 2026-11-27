/**
 * FONTS: orchestrator-owned. Builders never edit this file.
 *
 * Starts empty. During the foundation step, declare the reference's OWN font files
 * (downloaded to public/fonts/ by `node scripts/extract/fonts-download.mjs`) with
 * next/font/local, one `src` entry per face in docs/research/<host>/fonts.json → loaded:
 *
 *   import localFont from "next/font/local";
 *   export const brandSans = localFont({
 *     src: [{ path: "../../public/fonts/brand-400-normal.woff2", weight: "400", style: "normal" }],
 *     variable: "--font-brand-sans",
 *     display: "swap",
 *     adjustFontFallback: false, // a failed load must look obviously wrong in QA
 *   });
 *   export const fontVariables = [brandSans.variable].join(" ");
 *
 * Use next/font/google only if the reference itself loads from fonts.gstatic.com.
 * Never substitute a family.
 */
export const fontVariables = "";

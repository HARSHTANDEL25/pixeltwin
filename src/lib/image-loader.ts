/**
 * next/image loader (next.config.ts → images.loaderFile).
 *
 * Serves the AVIF re-encode from scripts/optimize-images.mjs: same pixel dimensions as the
 * reference file, so every srcset width maps to the one file (a pre-resized copy would not match
 * the reference pixel for pixel; see that script). Anything not in the manifest (SVGs, remote
 * URLs) is served as-is.
 */
import variants from "./image-variants.json";

const table = variants as Record<string, string>;

export default function imageLoader({ src }: { src: string; width: number; quality?: number }): string {
  return table[src] ?? src;
}

import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // `next dev` gets its own build folder. Otherwise a dev server running next to
  // the QA server (`npm run qa:serve`, which serves `.next`) overwrites its
  // manifests and QA measures a broken or stale app.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
  images: {
    // Performance phase: every raster image ships as an AVIF re-encode of the reference's own file
    // at the same pixel dimensions (scripts/optimize-images.mjs, run by prebuild/predev), mapped by
    // src/lib/image-loader.ts. No runtime optimizer, so any static host serves them as-is.
    // Same dimensions on purpose: pre-resized copies don't match the reference pixel for pixel.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },
  // POC copy of a client's live site: tell every crawler not to index any response
  // (pages, images, fonts), on top of the <meta name="robots"> tag in layout.tsx.
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
      // Re-encode names are not content hashes, so cache for a day, not forever.
      { source: "/images/opt/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
});

export default nextConfig;

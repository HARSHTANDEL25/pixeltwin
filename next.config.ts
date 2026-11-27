import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // `next dev` gets its own build folder. Otherwise a dev server running next to
  // the QA server (`npm run qa:serve`, which serves `.next`) overwrites its
  // manifests and QA measures a broken or stale app.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
  images: {
    // Pixel-fidelity phase: serve the reference's exact image bytes. next/image's
    // optimizer re-encodes (WebP, q75) and picks its own srcset candidates, which
    // shifts pixels against the reference. When Contentful is wired, switch to the
    // Contentful Images API loader (src/lib/contentful/image-loader.ts) with
    // explicit fm/q matching the reference.
    unoptimized: true,
  },
  // POC copy of a client's live site: tell every crawler not to index any response
  // (pages, images, fonts), on top of the <meta name="robots"> tag in layout.tsx.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
});

export default nextConfig;

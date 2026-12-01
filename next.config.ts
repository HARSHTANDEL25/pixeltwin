import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // `next dev` gets its own build folder. Otherwise a dev server running next to
  // the QA server (`npm run qa:serve`, which serves `.next`) overwrites its
  // manifests and QA measures a broken or stale app.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
  // Images. Default (pixel-fidelity phase): serve the reference's exact bytes. next/image's
  // optimizer re-encodes and picks its own srcset candidates, which can shift pixels.
  // PIXELTWIN_IMAGES=optimized (set at build time; /poc passes it to Vercel as a build env)
  // turns the optimizer on: AVIF/WebP, resized to the srcset candidate the browser asks for,
  // quality 90 for every image without an explicit `quality`. Only ship it when the pixel
  // gate passes on an optimized build: `node scripts/poc.mjs gate` records which mode it measured.
  images:
    process.env.PIXELTWIN_IMAGES === "optimized"
      ? { formats: ["image/avif", "image/webp"], qualities: [90], minimumCacheTTL: 31536000 }
      : { unoptimized: true },
  // POC copy of a client's live site: tell every crawler not to index any response
  // (pages, images, fonts), on top of the <meta name="robots"> tag in layout.tsx.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
});

export default nextConfig;

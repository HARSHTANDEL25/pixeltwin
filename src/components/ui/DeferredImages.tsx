"use client";

import { useEffect } from "react";

/**
 * Loads `<img loading="lazy" data-defer>` images that native lazy-loading would never fetch, or
 * would fetch too late: carousel slides parked off to the side inside an `overflow: hidden` track.
 * The browser treats them as off-screen, so without this a slide change would flash empty.
 *
 * It waits for `window.load` (the LCP image goes first, uncontested), then watches each
 * `[data-section]` that holds deferred images and, once the section is within ~one screen of the
 * viewport, switches its rendered deferred images to eager. Images that aren't rendered at this
 * width (`display: none`, e.g. the desktop crop on a phone) are left alone, so they never download.
 * Mounted once in layout.tsx; renders nothing.
 */
export function DeferredImages() {
  useEffect(() => {
    let observer: IntersectionObserver | undefined;
    let idle: number | undefined;

    const promote = (root: Element) => {
      let pending = 0;
      for (const img of root.querySelectorAll<HTMLImageElement>("img[data-defer]")) {
        if (img.getClientRects().length === 0) {
          pending++; // not rendered at this width; maybe after a resize
          continue;
        }
        img.removeAttribute("data-defer");
        img.loading = "eager";
      }
      return pending;
    };

    const start = () => {
      const roots = new Set<Element>();
      for (const img of document.querySelectorAll("img[data-defer]")) {
        const root = img.closest("[data-section]");
        if (root) roots.add(root);
      }
      if (roots.size === 0) return;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            if (promote(entry.target) === 0) observer?.unobserve(entry.target);
          }
        },
        { rootMargin: "100% 0px" },
      );
      roots.forEach((root) => observer?.observe(root));
    };

    const afterLoad = () => {
      idle = window.setTimeout(start, 0);
    };

    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });

    return () => {
      window.removeEventListener("load", afterLoad);
      if (idle !== undefined) window.clearTimeout(idle);
      observer?.disconnect();
    };
  }, []);

  return null;
}

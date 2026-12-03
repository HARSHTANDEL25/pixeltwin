# Deferred carousel images: lazy + `data-defer`, promoted after load

Native `loading="lazy"` never fetches a slide parked to the side in an `overflow: hidden` track, and `loading="eager"` fetches every slide up front and competes with the LCP image. The clone's middle path (`src/components/ui/DeferredImages.tsx`, mounted once in `layout.tsx`):

```tsx
// slide markup: only the first real slide is eager + fetchPriority="high"
<img loading="lazy" data-defer="" … />
```

- After `window.load`, it observes each `[data-section]` that holds `img[data-defer]` (IntersectionObserver, `rootMargin: "100% 0px"`). When the section is within about one screen, it switches the **rendered** deferred images to `loading = "eager"`.
- Images that aren't rendered at this width (`getClientRects().length === 0`, e.g. a desktop crop that is `display: none` on a phone) are skipped, so they never download.
- Check it with a request log, not by eye. On isuzuute.com.au at 390px, all 11 hero slide nodes loaded right after `load`. The Partnerships carousel and news cards loaded on approach, and no `_desktop` crop was requested.
- Pixel QA is unaffected: the gate parks carousels on slide 0 and waits for visible images.

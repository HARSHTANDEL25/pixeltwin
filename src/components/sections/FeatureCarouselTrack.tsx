"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type TransitionEvent,
} from "react";
import { CarouselArrowLeft, CarouselArrowRight } from "@/components/icons";
import { FeatureSlide } from "@/components/sections/FeatureSlide";
import { cn } from "@/lib/utils";
import type { FeatureSplitEntry } from "@/types/sections";

/**
 * Client leaf of the feature carousel (Slick replacement). Owns the track position, the clone wrap,
 * arrows, dots, drag/swipe, the per-copy panel `data-active` and the phone adaptive height.
 * Spec: docs/research/components/home/feature-carousel.spec.md
 *
 * Track positions: 0 = clone of slide N-1, 1…N = real slides, N+1…2N = clones of slides 0…N-1 (Slick order). At rest pos = index + 1.
 * Every copy whose logical index is current gets `data-active`, so a real slide and its clone animate together.
 *
 * Inline style is used for exactly two dynamic values: the track transform and the phone viewport height
 * (as the `--feature-carousel-h` custom property, consumed only below 768px).
 */

const SLIDE_MS = 1000;
const PREV_LABEL = "Previous";
const NEXT_LABEL = "Next";

// 40×40 button, margin 0 12px, font-size/line-height 0; svg opacity .75 → 1 on hover/focus/active (.3s ease-in-out).
const arrowButton = cn(
  "group/arrow mx-3 block size-10 cursor-pointer border-0 bg-transparent p-0 text-center text-[0px]/[0px] text-transparent",
);
const arrowSvg = cn(
  "inline size-10 fill-foreground align-middle opacity-75 transition-opacity duration-300 ease-isz",
  "group-hover/arrow:opacity-100 group-focus/arrow:opacity-100 group-active/arrow:opacity-100",
);

type Drag = { id: number; x: number; y: number; active: boolean };

export function FeatureCarouselTrack({ slides }: { slides: FeatureSplitEntry[] }) {
  const count = slides.length;
  const multi = count > 1;
  const [pos, setPos] = useState(multi ? 1 : 0);
  const [animating, setAnimating] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [viewportH, setViewportH] = useState<number | null>(null);

  const posRef = useRef(pos);
  const animRef = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const index = multi ? (pos - 1 + count) % count : 0;
  /** Track position → logical slide index (clones map to the slide they copy). */
  const logical = (p: number) => (multi ? (p - 1 + count) % count : 0);

  // Panel slide-in at init (≥768): paint the inactive state first, then activate (double rAF).
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);

  const goTo = useCallback((target: number) => {
    if (animRef.current || drag.current?.active || target === posRef.current) return;
    animRef.current = true;
    posRef.current = target;
    setAnimating(true);
    setPos(target);
  }, []);

  // End of a slide move: drop the transition, and jump from a clone to its real slide.
  const finalize = useCallback(() => {
    if (!animRef.current) return;
    animRef.current = false;
    let p = posRef.current;
    if (p > count) p -= count;
    else if (p === 0) p = count;
    posRef.current = p;
    setAnimating(false);
    setPos(p);
  }, [count]);

  // Fallback when no transitionend fires (e.g. a snap-back from a zero-distance drag).
  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(finalize, SLIDE_MS + 50);
    return () => window.clearTimeout(t);
  }, [animating, finalize]);

  const goNext = () => goTo(posRef.current + 1);
  const goPrev = () => goTo(posRef.current - 1);

  // QA determinism: rest on slide 0, panel in, no transition.
  useEffect(() => {
    const onReset = () => {
      drag.current = null;
      animRef.current = false;
      posRef.current = multi ? 1 : 0;
      setAnimating(false);
      setDragX(null);
      setReady(true);
      setPos(posRef.current);
    };
    window.addEventListener("qa:carousel-reset", onReset);
    return () => window.removeEventListener("qa:carousel-reset", onReset);
  }, [multi]);

  // Adaptive height (phone): the viewport height follows the active real slide.
  useLayoutEffect(() => {
    const el = trackRef.current?.children[multi ? index + 1 : 0];
    if (!(el instanceof HTMLElement)) return;
    const update = () => setViewportH(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, multi]);

  const onTrackTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.propertyName === "transform") finalize();
  };

  // Drag / swipe (threshold = viewport width / 5).
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!multi || animRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.active = true;
      viewportRef.current?.setPointerCapture(e.pointerId);
    }
    setDragX(dx);
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.active) return;
    suppressClick.current = true;
    const dx = e.type === "pointercancel" ? 0 : e.clientX - d.x;
    const threshold = (viewportRef.current?.offsetWidth ?? 0) / 5;
    setDragX(null);
    if (dx < -threshold) goTo(posRef.current + 1);
    else if (dx > threshold) goTo(posRef.current - 1);
    else {
      // Snap back to the current slide.
      animRef.current = true;
      setAnimating(true);
    }
  };
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  // Track order = Slick's exact DOM (measured on the reference): one clone of the last slide,
  // the real slides, then a clone of EVERY slide. The extra trailing clones are never shown,
  // but their text is part of the section's innerText, so text-diff needs the same sequence.
  // Wrapping forward still lands on position N+1 (the clone of slide 0).
  const copies = multi ? [slides[count - 1], ...slides, ...slides] : slides;

  const translate = multi ? -pos * 100 : 0;
  const trackStyle: CSSProperties = {
    transform:
      dragX == null ? `translate3d(${translate}%, 0, 0)` : `translate3d(calc(${translate}% + ${dragX}px), 0, 0)`,
  };
  const viewportStyle =
    viewportH == null ? undefined : ({ "--feature-carousel-h": `${viewportH}px` } as CSSProperties);

  return (
    <>
      <div className="relative">
        {/* Viewport (slick-list): explicit height below 768 only (adaptive height). */}
        <div
          ref={viewportRef}
          className={cn(
            "relative touch-pan-y overflow-hidden max-md:h-(--feature-carousel-h)",
            animating && "max-md:transition-[height] max-md:duration-1000 max-md:ease-[cubic-bezier(.37,0,.63,1)]",
          )}
          style={viewportStyle}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          {/* Track: <768 each slide keeps its own height; ≥768 every slide stretches to the tallest. */}
          <div
            ref={trackRef}
            className={cn(
              "flex items-start md:items-stretch",
              animating && dragX == null && "transition-[transform] duration-1000 ease-isz-reveal",
            )}
            style={trackStyle}
            data-qa-controlled={multi ? "feature-carousel-next" : undefined}
            onTransitionEnd={onTrackTransitionEnd}
          >
            {copies.map((slide, p) => {
              const clone = multi && (p === 0 || p > count);
              const real = clone ? -1 : logical(p);
              let qa: string | undefined;
              if (multi && real === 0) qa = "feature-carousel-prev";
              else if (real > 0) qa = `feature-carousel-dot-${real + 1}`;
              return (
                <FeatureSlide
                  key={`${slide.id}-${p}`}
                  entry={slide}
                  active={ready && logical(p) === index}
                  clone={clone}
                  className="shrink-0"
                  imageLoading="deferred"
                  qaControlled={qa}
                />
              );
            })}
          </div>
        </div>

        {multi ? (
          <div className="absolute bottom-0 left-0 mb-6 hidden w-full justify-center md:flex">
            <button
              type="button"
              aria-label={PREV_LABEL}
              data-qa-interaction="feature-carousel-prev"
              className={arrowButton}
              onClick={goPrev}
            >
              <CarouselArrowLeft aria-hidden="true" focusable="false" className={arrowSvg} />
            </button>
            <button
              type="button"
              aria-label={NEXT_LABEL}
              data-qa-interaction="feature-carousel-next"
              className={arrowButton}
              onClick={goNext}
            >
              <CarouselArrowRight aria-hidden="true" focusable="false" className={arrowSvg} />
            </button>
          </div>
        ) : null}
      </div>

      {multi ? (
        <div>
          <ul role="tablist" className="mt-4 flex list-none justify-center p-0">
            {slides.map((slide, i) => {
              const selected = i === index;
              return (
                <li key={slide.id} role="presentation" className="relative mx-2 w-5 cursor-pointer">
                  <button
                    type="button"
                    role="tab"
                    aria-label={`${i + 1} of ${count}`}
                    aria-selected={selected}
                    // Dot 1 is the default state (clicking it changes nothing), so the gate skips it.
                    data-qa-interaction={i > 0 ? `feature-carousel-dot-${i + 1}` : undefined}
                    className={cn(
                      "flex h-8 w-5 cursor-pointer items-center justify-center border-0 bg-transparent py-4 text-[0px]/[0px] text-transparent",
                      "before:absolute before:top-4 before:left-0 before:h-0.5 before:w-5 before:content-['']",
                      selected ? "before:bg-isz-brand-red" : "before:bg-isz-grey-lighter",
                    )}
                    onClick={() => goTo(i + 1)}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </>
  );
}

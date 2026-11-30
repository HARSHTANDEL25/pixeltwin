"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type TransitionEvent,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Client leaf of the hero carousel (Slick replacement). Owns track position, clone wrap, dots,
 * arrows, autoplay, drag/swipe and the phone adaptive height.
 * Specs: docs/research/components/home/hero-carousel.spec.md, hero-carousel-slide.spec.md
 *
 * `slides` arrive in Slick's clone order: pos 0 = clone of N-1, pos 1…N = real slides, pos N+1…2N = clones.
 * At rest pos = active + 1 (SSR: slide 0 at pos 1, dot 1 red).
 *
 * Inline style is used for exactly two dynamic values: the track transform and the phone list height
 * (as the `--hero-list-h` custom property, consumed only below 768px).
 */

const AUTOPLAY_MS = 5000;
const SLIDE_MS = 500;
// Slick arrow copy (font-size 0, kept in innerText like the reference).
const PREV_LABEL = "Previous";
const NEXT_LABEL = "Next";

const slideWrapper =
  "group/slide w-full shrink-0 md:h-[500px] min-[992px]:h-[700px] min-[992px]:max-h-[70vh] min-[992px]:min-h-[370px]";

const arrowBase = cn(
  "absolute top-1/2 hidden h-[100px] w-[17px] -translate-y-[50px] cursor-pointer border-0 bg-transparent p-0",
  "text-[0px]/[0px] text-transparent outline-none md:block",
  "before:block before:h-[100px] before:w-[17px] before:bg-[url(/images/hero-carousel-arrow.svg)] before:bg-[position:0_0] before:bg-no-repeat before:opacity-40 before:content-['']",
  "hover:before:opacity-100 focus:before:opacity-100",
);

type Props = {
  /** data-section name (the entry id without its `section-` prefix). */
  section: string;
  /** 2N+1 slide nodes in clone order (1 node when count is 1). */
  slides: ReactNode[];
  /** N real slides. */
  count: number;
  autoplay: boolean;
};

type Drag = { id: number; x: number; y: number; active: boolean };

export function HeroCarouselSlider({ section, slides, count, autoplay }: Props) {
  const multi = count > 1;
  const [pos, setPos] = useState(multi ? 1 : 0);
  const [animating, setAnimating] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [qaStopped, setQaStopped] = useState(false);
  const [listH, setListH] = useState<number | null>(null);

  const posRef = useRef(pos);
  const animRef = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const index = multi ? (pos - 1 + count) % count : 0;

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

  const goNext = useCallback(() => goTo(posRef.current + 1), [goTo]);
  const goPrev = useCallback(() => goTo(posRef.current - 1), [goTo]);

  // Autoplay: one 5000ms timeout, re-armed after every slide change.
  useEffect(() => {
    if (!multi || !autoplay || hovered || focused || qaStopped) return;
    const t = window.setTimeout(goNext, AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [multi, autoplay, hovered, focused, qaStopped, index, goNext]);

  // QA determinism: stop autoplay for good and rest on slide 0 with no transition.
  useEffect(() => {
    const onReset = () => {
      drag.current = null;
      animRef.current = false;
      posRef.current = multi ? 1 : 0;
      setQaStopped(true);
      setAnimating(false);
      setDragX(null);
      setPos(posRef.current);
    };
    window.addEventListener("qa:carousel-reset", onReset);
    return () => window.removeEventListener("qa:carousel-reset", onReset);
  }, [multi]);

  // Adaptive height (phone): list height follows the active real slide.
  useLayoutEffect(() => {
    const el = slideRefs.current[multi ? index + 1 : 0];
    if (!el) return;
    const update = () => setListH(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, multi]);

  const onTrackTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.propertyName === "transform") finalize();
  };

  // Drag / swipe.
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
      listRef.current?.setPointerCapture(e.pointerId);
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
    const threshold = (listRef.current?.offsetWidth ?? 0) / 5;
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

  const onFocus = () => setFocused(true);
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  const translate = multi ? -pos * 100 : 0;
  const trackStyle: CSSProperties = {
    transform:
      dragX == null ? `translate3d(${translate}%, 0, 0)` : `translate3d(calc(${translate}% + ${dragX}px), 0, 0)`,
  };
  const listStyle = listH == null ? undefined : ({ "--hero-list-h": `${listH}px` } as CSSProperties);

  return (
    <section
      data-section={section}
      aria-roledescription="carousel"
      className="relative flow-root w-full"
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="mb-[15px] md:mb-[30px]">
        <div
          ref={listRef}
          className={cn(
            "relative touch-pan-y overflow-hidden max-md:h-(--hero-list-h)",
            animating && "max-md:transition-[height] max-md:duration-500 max-md:ease-[cubic-bezier(.37,0,.63,1)]",
          )}
          style={listStyle}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
        >
          <div
            className={cn(
              "flex w-full items-start",
              animating && dragX == null && "transition-[transform] duration-500 ease-[ease]",
            )}
            style={trackStyle}
            data-qa-controlled={multi ? "hero-next" : undefined}
            onTransitionEnd={onTrackTransitionEnd}
          >
            {slides.map((node, p) => {
              const clone = multi && (p === 0 || p > count);
              const real = clone ? -1 : multi ? p - 1 : 0;
              const active = real === index;
              let qa: string | undefined;
              if (real === 0 && multi) qa = "hero-prev";
              else if (real > 0) qa = `hero-dot-${real + 1}`;
              return (
                <div
                  key={p}
                  ref={(el) => {
                    slideRefs.current[p] = el;
                  }}
                  className={slideWrapper}
                  data-active={active ? "true" : "false"}
                  aria-hidden={active ? undefined : true}
                  inert={!active}
                  data-qa-controlled={qa}
                >
                  {node}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {multi ? (
        <>
          <button
            type="button"
            aria-label={PREV_LABEL}
            data-qa-interaction="hero-prev"
            className={cn(arrowBase, "left-[16px] min-[992px]:left-[40px]")}
            onClick={goPrev}
          >
            {PREV_LABEL}
          </button>
          <button
            type="button"
            aria-label={NEXT_LABEL}
            data-qa-interaction="hero-next"
            className={cn(arrowBase, "right-[16px] min-[992px]:right-[40px] before:rotate-180")}
            onClick={goNext}
          >
            {NEXT_LABEL}
          </button>
          <ul
            role="tablist"
            className={cn(
              "absolute right-0 left-0 z-[15] mx-[10%] my-0 list-none p-0 text-center",
              "top-[260px] h-[12px] leading-[12px]",
              "md:top-auto md:bottom-[70px] md:h-[16px] md:leading-[16px]",
              "min-[992px]:bottom-[85px] min-[992px]:h-[20px] min-[992px]:leading-[20px]",
            )}
          >
            {Array.from({ length: count }, (_, i) => {
              const selected = i === index;
              return (
                <li key={i} role="presentation" className="mx-[10px] inline-block align-top md:mx-[8px] min-[992px]:mx-[10px]">
                  <button
                    type="button"
                    role="tab"
                    aria-label={`${i + 1} of ${count}`}
                    aria-selected={selected}
                    data-qa-interaction={i > 0 ? `hero-dot-${i + 1}` : undefined}
                    className={cn(
                      "box-border block size-[12px] cursor-pointer rounded-[50%] border border-solid p-0 md:size-[16px] min-[992px]:size-[20px]",
                      selected ? "border-[rgb(255,0,0)] bg-[rgba(255,0,0,0.7)]" : "border-white bg-[rgba(84,86,90,0.5)]",
                    )}
                    onClick={() => goTo(i + 1)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </section>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/*
 * Slick replacement for the home hero (pattern: docs/knowledge/patterns/carousel-client-leaf.md).
 * Reference: Slick 1.8 `{infinite, slidesToShow:1, adaptiveHeight, dots, autoplay 5000}`,
 * defaults speed 500 / cssEase "ease" / touchThreshold 5 / pauseOnHover / pauseOnFocus.
 *
 * Track positions (same DOM as Slick's, so section text matches the reference):
 *   0        = clone of the last slide
 *   1 … N    = the real slides
 *   N+1 … 2N = clones of slides 1 … N (Slick appends a clone of every slide)
 * At rest pos = index + 1. Wrapping forward lands on N+1, wrapping back on 0; both then
 * jump without animation to the real slide.
 */

const SPEED = 500;
const SLOP = 5;
const TOUCH_THRESHOLD = 5;

interface HeroCarouselSliderProps {
  /** Rendered slide content (server-rendered link + picture + text panel), one per slide. */
  slides: ReactNode[];
  /** Accessible name per slide, used by its dot. */
  slideNames: string[];
  intervalMs: number;
  previousLabel: string;
  nextLabel: string;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  dx: number;
  width: number;
  active: boolean;
}

const SLIDE_BOX =
  "group/slide w-full shrink-0 h-[700px] min-[992px]:max-h-[70vh] min-[992px]:min-h-[370px] min-[768px]:max-[992px]:h-[500px] max-[768px]:h-auto";

const ARROW =
  "absolute top-1/2 block h-[100px] w-[17px] [transform:translateY(-50%)] cursor-pointer border-none bg-transparent p-0 text-[0px]/[0px] text-transparent max-[767px]:hidden before:block before:h-[100px] before:w-[17px] before:bg-[url(/images/hero/972ec318a10b83211fc1de98cb8d0c97.svg)] before:bg-no-repeat before:opacity-40 before:content-[''] hover:before:opacity-100 focus:before:opacity-100 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-solid";

export function HeroCarouselSlider({ slides, slideNames, intervalMs, previousLabel, nextLabel }: HeroCarouselSliderProps) {
  const count = slides.length;
  const looped = count > 1;

  const [pos, setPos] = useState(looped ? 1 : 0);
  const [index, setIndex] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  // Slick adds `slick-active` at init, which runs the title's MoveUp: start inactive, activate after paint.
  const [ready, setReady] = useState(false);
  // qa:carousel-reset: land on slide 1 with every transition skipped.
  const [instant, setInstant] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [height, setHeight] = useState<number | null>(null);

  const indexRef = useRef(0);
  const animRef = useRef<{ index: number } | null>(null);
  const fallbackRef = useRef<number | undefined>(undefined);
  const dragRef = useRef<Drag | null>(null);
  const suppressClickRef = useRef(false);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const finalize = useCallback(() => {
    const anim = animRef.current;
    if (!anim) return;
    animRef.current = null;
    window.clearTimeout(fallbackRef.current);
    setAnimating(false);
    setPos(anim.index + 1);
  }, []);

  const startAnimation = useCallback(
    (nextIndex: number, nextPos: number) => {
      animRef.current = { index: nextIndex };
      indexRef.current = nextIndex;
      setInstant(false);
      setDragX(null);
      setAnimating(true);
      setIndex(nextIndex);
      setPos(nextPos);
      window.clearTimeout(fallbackRef.current);
      fallbackRef.current = window.setTimeout(finalize, SPEED + 50);
    },
    [finalize],
  );

  /** Move to `target` (−1 … N): −1 and N are the wrap-around clones. */
  const slideTo = useCallback(
    (target: number) => {
      if (!looped || animRef.current) return;
      const nextIndex = ((target % count) + count) % count;
      if (target === indexRef.current) return;
      startAnimation(nextIndex, target + 1);
    },
    [count, looped, startAnimation],
  );

  // Activate the first slide after the initial paint (double rAF), like Slick's init.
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

  // QA hook: pause autoplay and park on slide 1 without animating.
  useEffect(() => {
    const onReset = () => {
      animRef.current = null;
      dragRef.current = null;
      window.clearTimeout(fallbackRef.current);
      indexRef.current = 0;
      setStopped(true);
      setInstant(true);
      setReady(true);
      setAnimating(false);
      setDragX(null);
      setIndex(0);
      setPos(looped ? 1 : 0);
    };
    window.addEventListener("qa:carousel-reset", onReset);
    return () => window.removeEventListener("qa:carousel-reset", onReset);
  }, [looped]);

  // Autoplay never runs under prefers-reduced-motion; pauses while the tab is hidden.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    const onVisibility = () => setHidden(document.hidden);
    sync();
    onVisibility();
    mq.addEventListener("change", sync);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      mq.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Autoplay: next slide `intervalMs` after the previous move finished (Slick restarts its timer in postSlide).
  useEffect(() => {
    if (!looped || stopped || reduced || hovered || focused || hidden || animating || dragX !== null) return;
    const timer = window.setTimeout(() => slideTo(indexRef.current + 1), intervalMs);
    return () => window.clearTimeout(timer);
  }, [looped, stopped, reduced, hovered, focused, hidden, animating, dragX, index, intervalMs, slideTo]);

  // adaptiveHeight: the viewport takes the current slide's height (only used below 768px,
  // where slide heights differ).
  useEffect(() => {
    const el = slideRefs.current[looped ? index + 1 : 0];
    if (!el) return;
    const measure = () => setHeight(el.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, looped]);

  useEffect(() => () => window.clearTimeout(fallbackRef.current), []);

  // --- drag / swipe (Slick: draggable + swipe, threshold = list width / touchThreshold) ---
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    suppressClickRef.current = false;
    if (!looped || animRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, width: e.currentTarget.clientWidth, active: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.active) {
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      drag.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    drag.dx = dx;
    setDragX(dx);
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    dragRef.current = null;
    if (!drag.active) return;
    suppressClickRef.current = true;
    const threshold = drag.width / TOUCH_THRESHOLD;
    if (drag.dx <= -threshold) slideTo(indexRef.current + 1);
    else if (drag.dx >= threshold) slideTo(indexRef.current - 1);
    else if (drag.dx !== 0) startAnimation(indexRef.current, indexRef.current + 1);
    else setDragX(null);
  };

  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  const offset = dragX === null ? `${-pos * 100}%` : `calc(${-pos * 100}% + ${dragX}px)`;
  const trackStyle: CSSProperties = { transform: `translate3d(${offset}, 0px, 0px)` };
  const viewportStyle = (height === null ? undefined : { "--hero-h": `${height}px` }) as CSSProperties | undefined;
  const moving = animating && dragX === null;

  // Slick's DOM order: clone of last, slides 1…N, clones of slides 1…N.
  const order = looped ? [count - 1, ...slides.map((_, i) => i), ...slides.map((_, i) => i)] : [0];

  return (
    <div
      className="group/hero mb-[30px] max-[768px]:mb-[15px]"
      data-instant={instant ? "true" : undefined}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <div
        className={cn(
          "relative block w-full touch-pan-y overflow-hidden [transform:translateZ(0)] select-none [-webkit-tap-highlight-color:transparent] max-[768px]:h-(--hero-h)",
          moving && "max-[768px]:transition-[height] max-[768px]:duration-500 max-[768px]:ease-[cubic-bezier(0.37,0,0.63,1)]",
        )}
        style={viewportStyle}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        <div
          className={cn("flex items-start", moving && "transition-[transform] duration-500 ease-[ease]")}
          style={trackStyle}
          aria-live={looped && !stopped && !reduced ? "off" : "polite"}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === "transform") finalize();
          }}
        >
          {order.map((slideIndex, p) => {
            const current = looped ? p === index + 1 : true;
            const isClone = looped && (p === 0 || p > count);
            return (
              <div
                key={p}
                ref={(el) => {
                  slideRefs.current[p] = el;
                }}
                role={isClone ? undefined : "group"}
                aria-roledescription={isClone ? undefined : "slide"}
                aria-label={isClone ? undefined : `${slideIndex + 1} / ${count}`}
                aria-hidden={current ? undefined : true}
                inert={!current}
                data-active={current && ready ? "true" : undefined}
                data-qa-controlled={
                  !looped ? undefined : p === 0 ? "hero-prev" : p === count + 1 ? "hero-next" : isClone ? undefined : `hero-dot-${slideIndex + 1}`
                }
                className={SLIDE_BOX}
              >
                {slides[slideIndex]}
              </div>
            );
          })}
        </div>
      </div>
      {looped ? (
        <>
          <div>
            <button
              type="button"
              data-qa-interaction="hero-prev"
              className={cn(ARROW, "left-[40px] max-[992px]:left-[16px]")}
              onClick={() => slideTo(indexRef.current - 1)}
            >
              {previousLabel}
            </button>
            <button
              type="button"
              data-qa-interaction="hero-next"
              className={cn(ARROW, "right-[40px] max-[992px]:right-[16px] before:[transform:rotate(180deg)]")}
              onClick={() => slideTo(indexRef.current + 1)}
            >
              {nextLabel}
            </button>
          </div>
          <div className="relative max-[768px]:static">
            <ul className="absolute inset-x-0 bottom-0 z-[15] mx-[10%] my-[55px] block h-[20px] list-none p-0 text-center text-[16px]/[20px] min-[768px]:max-[992px]:mt-[45px] min-[768px]:max-[992px]:mb-[40px] min-[768px]:max-[992px]:h-[16px] min-[768px]:max-[992px]:leading-[16px] max-[768px]:top-[260px] max-[768px]:bottom-auto max-[768px]:mt-0 max-[768px]:mb-[30px] max-[768px]:h-[12px] max-[768px]:leading-[12px]">
              {slides.map((_, i) => {
                const active = i === index;
                return (
                  <li
                    key={i}
                    className={cn(
                      "relative mx-[10px] inline-block size-[20px] rounded-[50%] border border-solid border-white bg-slate-a50 p-0 min-[768px]:max-[992px]:mx-[8px] min-[768px]:max-[992px]:size-[16px] max-[768px]:size-[12px]",
                      active && "border-signal-red bg-signal-red-a70",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={slideNames[i]}
                      aria-current={active ? "true" : undefined}
                      data-qa-interaction={`hero-dot-${i + 1}`}
                      className="absolute inset-[-1px] cursor-pointer rounded-[50%] border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white focus-visible:outline-solid"
                      onClick={() => slideTo(i)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}

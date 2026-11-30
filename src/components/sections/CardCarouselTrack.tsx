"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type TransitionEvent,
} from "react";
import { ArticleCard } from "@/components/sections/ArticleCard";
import { CarouselArrowLeft, CarouselArrowRight } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { ArticleCard as ArticleCardEntry } from "@/types/sections";

/**
 * Client leaf of the news card carousel (Slick 1.8 replacement, non-infinite).
 * Spec: docs/research/components/home/news-carousel.spec.md
 *
 * Layout is CSS only, so the server HTML is already the default state at every width:
 * - `--show` (slidesToShow) is set per breakpoint on the track, and
 *   `--slide-w: round(up, 100% / var(--show), 1px)` reproduces Slick's
 *   `Math.ceil(listWidth / slidesToShow)` (phone 312, ipad 308, pc 268).
 *   Cards are `var(--slide-w) - 2×margin` wide; the transform moves by whole `--slide-w`s.
 * - Dots: one per possible page at the widest count; the extras are hidden per breakpoint.
 * JS owns the index, the breakpoint (for behaviour only: scroll step, limits), drag/swipe and
 * the two dynamic inline values (`--pos` = clamped slide offset, `--drag` = live drag in px).
 */

const SLIDE_MS = 500;
const EDGE_FRICTION = 0.35;
const TOUCH_THRESHOLD = 5;

/** Slick `responsive` settings: <768 1/1, 768–1023 2/1, ≥1024 4/2. */
const BREAKPOINTS = [
  { show: 1, scroll: 1 },
  { show: 2, scroll: 1 },
  { show: 4, scroll: 2 },
] as const;
type Bp = 0 | 1 | 2;

/** Slick getDotCount (non-infinite) + 1. */
function dotCount(count: number, bp: Bp) {
  const { show, scroll } = BREAKPOINTS[bp];
  return count <= show ? 1 : 1 + Math.ceil((count - show) / scroll);
}

/** Hide a dot (or the whole control set) at the breakpoints where it does not exist. */
const hideAt: Record<Bp, string> = { 0: "max-md:hidden", 1: "md:max-lg:hidden", 2: "lg:hidden" };
const BPS: Bp[] = [0, 1, 2];

const arrowBase = cn(
  "absolute top-1/2 hidden size-10 -translate-y-1/2 cursor-pointer rounded-full border-0 bg-foreground p-0",
  "text-[0px]/[0px] text-transparent outline-none lg:block",
);

type Drag = { id: number; x: number; y: number; active: boolean; dx: number };

export function CardCarouselTrack({ cards }: { cards: ArticleCardEntry[] }) {
  const count = cards.length;
  const [index, setIndex] = useState(0);
  const [bp, setBp] = useState<Bp | null>(null);
  const [animating, setAnimating] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);

  const indexRef = useRef(0);
  const bpRef = useRef<Bp>(0);
  const animRef = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);

  const maxIndex = useCallback((b: Bp) => (dotCount(count, b) - 1) * BREAKPOINTS[b].scroll, [count]);

  // Breakpoint (behaviour only). On a change, clamp the index into the new range.
  useEffect(() => {
    const md = window.matchMedia("(min-width: 768px)");
    const lg = window.matchMedia("(min-width: 1024px)");
    const update = () => {
      const b: Bp = lg.matches ? 2 : md.matches ? 1 : 0;
      bpRef.current = b;
      setBp(b);
      const clamped = Math.min(indexRef.current, maxIndex(b));
      if (clamped !== indexRef.current) {
        indexRef.current = clamped;
        setIndex(clamped);
      }
    };
    update();
    md.addEventListener("change", update);
    lg.addEventListener("change", update);
    return () => {
      md.removeEventListener("change", update);
      lg.removeEventListener("change", update);
    };
  }, [maxIndex]);

  // Slick slideHandler: ignored while animating; out-of-range targets snap back.
  const goTo = useCallback(
    (target: number) => {
      if (animRef.current || drag.current?.active) return;
      const inRange = Math.min(Math.max(target, 0), maxIndex(bpRef.current)) === target;
      if (inRange && target === indexRef.current) return;
      animRef.current = true;
      setAnimating(true);
      if (inRange) {
        indexRef.current = target;
        setIndex(target);
      }
    },
    [maxIndex],
  );

  const finalize = useCallback(() => {
    if (!animRef.current) return;
    animRef.current = false;
    setAnimating(false);
  }, []);

  // Fallback when no transitionend fires (zero-distance snap-back, reduced motion, hidden tab).
  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(finalize, SLIDE_MS + 50);
    return () => window.clearTimeout(t);
  }, [animating, finalize]);

  // QA determinism: rest on slide 0 with no transition.
  useEffect(() => {
    const onReset = () => {
      drag.current = null;
      animRef.current = false;
      indexRef.current = 0;
      setAnimating(false);
      setDragX(null);
      setIndex(0);
    };
    window.addEventListener("qa:carousel-reset", onReset);
    return () => window.removeEventListener("qa:carousel-reset", onReset);
  }, []);

  const step = () => BREAKPOINTS[bpRef.current].scroll;
  const show = BREAKPOINTS[bp ?? 0].show;
  const prevDisabled = index === 0;
  const nextDisabled = bp != null && index >= count - BREAKPOINTS[bp].show;
  const activeDot = bp == null ? 0 : Math.floor(index / BREAKPOINTS[bp].scroll);
  // Slick getLeft (non-infinite): the last page is clamped so the final card sits flush right.
  const pos = Math.max(0, Math.min(index, count - show));

  // Drag / swipe (Slick: threshold listWidth / 5, edge friction .35, moves by slidesToScroll).
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (animRef.current || count <= show) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false, dx: 0 };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    let dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) <= 4 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.active = true;
      listRef.current?.setPointerCapture(e.pointerId);
    }
    d.dx = dx;
    const atStart = indexRef.current === 0 && dx > 0;
    const atEnd = dx < 0 && indexRef.current >= maxIndex(bpRef.current);
    if (atStart || atEnd) dx *= EDGE_FRICTION;
    setDragX(dx);
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.active) return;
    suppressClick.current = true;
    const dx = e.type === "pointercancel" ? 0 : d.dx;
    const threshold = (listRef.current?.clientWidth ?? 0) / TOUCH_THRESHOLD;
    setDragX(null);
    if (dx <= -threshold) goTo(indexRef.current + step());
    else if (dx >= threshold) goTo(indexRef.current - step());
    else {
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

  const onTrackTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.propertyName === "transform") finalize();
  };

  const trackStyle = {
    "--pos": pos,
    ...(dragX == null ? {} : { "--drag": `${dragX}px` }),
  } as CSSProperties;

  const dotTotal = Math.max(...BPS.map((b) => dotCount(count, b)));
  // Breakpoints where the carousel has a single page: Slick builds no dots or arrows there.
  const noControls = BPS.filter((b) => dotCount(count, b) === 1).map((b) => hideAt[b]);
  const labelTotal = dotCount(count, bp ?? 0);

  return (
    <div className="relative overflow-x-hidden pb-8 lg:px-12">
      <div className="relative lg:px-10">
        <div className="relative mb-2 flex touch-pan-y select-none lg:mb-4">
          <button
            type="button"
            aria-label="Previous"
            aria-disabled={prevDisabled}
            className={cn(
              arrowBase,
              "-left-10",
              prevDisabled ? "opacity-25" : "opacity-75 hover:opacity-100 focus:opacity-100 active:opacity-100",
              noControls,
            )}
            onClick={() => {
              if (!prevDisabled) goTo(indexRef.current - step());
            }}
          >
            <CarouselArrowLeft aria-hidden="true" className="inline fill-black align-middle" />
          </button>
          <div
            ref={listRef}
            className="relative m-0 min-w-0 flex-1 overflow-hidden px-[10%] [transform:translate3d(0,0,0)] lg:px-4"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onClickCapture={onClickCapture}
            onDragStart={(e) => e.preventDefault()}
          >
            <div
              className={cn(
                "relative flex items-stretch [--show:1] md:[--show:2] lg:[--show:4]",
                "[--slide-w:round(up,100%/var(--show),1px)]",
                "[transform:translate3d(calc(var(--pos)*var(--slide-w)*-1_+_var(--drag,0px)),0,0)]",
                animating && dragX == null && "transition-transform duration-500 ease-[ease]",
              )}
              style={trackStyle}
              onTransitionEnd={onTrackTransitionEnd}
            >
              {cards.map((card, i) => {
                const visible = bp == null || Math.floor((i - pos) / show) === 0;
                return (
                  <ArticleCard
                    key={card.id}
                    card={card}
                    current={i === index}
                    next={i === index + 1}
                    tabIndex={visible ? undefined : -1}
                    qaControlled={i > 0 && i < dotTotal ? `news-carousel-dot-${i + 1}` : undefined}
                  />
                );
              })}
            </div>
          </div>
          <button
            type="button"
            aria-label="Next"
            aria-disabled={nextDisabled}
            className={cn(
              arrowBase,
              "-right-10",
              nextDisabled ? "opacity-25" : "opacity-75 hover:opacity-100 focus:opacity-100 active:opacity-100",
              noControls,
            )}
            onClick={() => {
              if (!nextDisabled) goTo(indexRef.current + step());
            }}
          >
            <CarouselArrowRight aria-hidden="true" className="inline fill-black align-middle" />
          </button>
        </div>
        <div className={cn(noControls)}>
          <ul className="m-0 mb-4 block w-full list-none p-0 text-center text-[16px]/[24px]">
            {Array.from({ length: dotTotal }, (_, k) => {
              const selected = k === activeDot;
              return (
                <li
                  key={k}
                  className={cn(
                    "relative mx-2 inline-block w-5 cursor-pointer p-0",
                    BPS.filter((b) => k >= dotCount(count, b)).map((b) => hideAt[b]),
                  )}
                >
                  <button
                    type="button"
                    aria-label={`${k + 1} of ${labelTotal}`}
                    aria-current={selected ? "true" : undefined}
                    data-qa-interaction={k > 0 ? `news-carousel-dot-${k + 1}` : undefined}
                    className={cn(
                      "flex h-5 w-5 cursor-pointer items-center justify-center border-0 bg-transparent px-0 py-4",
                      "text-[0px]/[0px] text-transparent outline-none",
                      "before:absolute before:top-0 before:left-0 before:my-4 before:h-0.5 before:w-5 before:content-['']",
                      selected ? "before:bg-isz-brand-red" : "before:bg-isz-grey-lighter",
                    )}
                    onClick={() => goTo(k * step())}
                  >
                    {k + 1}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

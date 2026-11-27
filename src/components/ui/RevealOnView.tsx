"use client";

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";

/**
 * Generic scroll-reveal leaf. Mirrors the reference's `.ch-u-intersection-observer`:
 * IntersectionObserver { threshold: 0.75 }, first intersection sets
 * `data-triggered="true"` and it is never removed. Styling is entirely the
 * caller's (e.g. `data-[triggered=true]:…`).
 */
export function RevealOnView({ className, children, ...rest }: ComponentPropsWithoutRef<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || triggered) return;
    if (typeof IntersectionObserver === "undefined") {
      setTriggered(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setTriggered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.75 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [triggered]);

  return (
    <div ref={ref} className={className} data-triggered={triggered ? "true" : undefined} {...rest}>
      {children}
    </div>
  );
}

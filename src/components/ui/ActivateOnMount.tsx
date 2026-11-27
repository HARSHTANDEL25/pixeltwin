"use client";

import { useEffect, useState, type ComponentPropsWithoutRef } from "react";

/**
 * Generic "active after mount" leaf. Sets `data-active="true"` once the element
 * has been painted in its initial state (double requestAnimationFrame), so a CSS
 * transition from the default state runs, like a Slick slide gaining
 * `slick-active` at carousel init.
 */
export function ActivateOnMount({ className, children, ...rest }: ComponentPropsWithoutRef<"div">) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setActive(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);

  return (
    <div className={className} data-active={active ? "true" : undefined} {...rest}>
      {children}
    </div>
  );
}

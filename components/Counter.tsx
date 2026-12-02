"use client";

import { useEffect, useLayoutEffect, useState } from "react";

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

type Props = {
  value: number;
  suffix?: string;
  duration?: number; // ms
  delay?: number; // ms
  /** Hold at zero until the number is actually on screen. */
  start?: boolean;
};

export default function Counter({
  value,
  suffix = "",
  duration = 1600,
  delay = 0,
  start = true,
}: Props) {
  // The server HTML carries the real figure, so crawlers, link previews and
  // audit tools that never run the count-up still read it rather than "0".
  const [n, setN] = useState(value);

  // Drop to zero before the first client paint, so the count-up still starts
  // from nothing for visitors who will actually see it play.
  useLayoutEffect(() => {
    if (!prefersReducedMotion()) setN(0);
  }, []);

  useEffect(() => {
    if (!start) return;
    if (prefersReducedMotion()) {
      setN(value);
      return;
    }

    let raf = 0;
    let began: number | null = null;

    const timer = setTimeout(() => {
      const step = (t: number) => {
        if (began === null) began = t;
        const p = Math.min((t - began) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
        setN(Math.round(eased * value));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, duration, delay, start]);

  return (
    <>
      {n}
      {suffix}
    </>
  );
}

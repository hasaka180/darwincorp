"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { setLenis } from "@/lib/lenis";
import "lenis/dist/lenis.css";

// Global Lenis smooth scrolling. Lenis drives the real document scroll (no
// transformed wrapper), so it stays compatible with the sticky-stacking
// sections and position: fixed nav.
export default function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenisRef.current = lenis;
    setLenis(lenis);

    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      lenisRef.current = null;
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  // A page change cancels any smooth scroll still easing on the old page.
  // Otherwise Lenis keeps animating toward the old position after Next.js has
  // put the new page at the top: Get Started, clicked while the homepage was
  // still gliding, opened /start-a-project at its bottom. Stop + start drops
  // the animation (Lenis has no public reset) and leaves the scroll wherever
  // Next.js puts it. A layout effect, so it lands in the same commit as the
  // new page, before Lenis's next frame. Skipped while a modal holds the page
  // stopped, since start() would release that lock.
  useLayoutEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis || lenis.isStopped) return;
    lenis.stop();
    lenis.start();
  }, [pathname]);

  return null;
}

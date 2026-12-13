"use client";

import * as React from "react";
import { fixedGap, isOverscrolled } from "@/lib/viewport-gap";

/**
 * Следит за видимой областью экрана и записывает на <html> две переменные:
 * --fix-gap: насколько нижний край для fixed-элементов ниже видимого (px), --vvh: высота видимой области (px).
 * Нижняя панель и нижние окна используют их, поэтому на iPhone не уезжают за край экрана.
 */
export function ViewportFix() {
  const probe = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const vv = window.visualViewport;
      if (isOverscrolled(window.scrollY, window.innerHeight, root.scrollHeight)) return;
      const h = probe.current?.getBoundingClientRect().height ?? window.innerHeight;
      root.style.setProperty("--fix-gap", `${fixedGap(h, vv?.height, vv?.offsetTop)}px`);
      root.style.setProperty("--vvh", `${Math.round(vv?.height ?? window.innerHeight)}px`);
    };
    update();
    const t = window.setTimeout(update, 300);
    const t2 = window.setTimeout(update, 1500);
    const vv = window.visualViewport;
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", update);
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", update);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
    };
  }, []);
  return <div ref={probe} aria-hidden className="pointer-events-none fixed inset-0 -z-50 invisible print:hidden" />;
}

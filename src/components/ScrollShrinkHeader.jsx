import { useEffect, useRef } from "react";

export default function ScrollShrinkHeader({ children, className = "" }) {
  const headerRef = useRef(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return undefined;

    let rafId = null;

    const updateOnScroll = () => {
      rafId = null;
      const y = window.scrollY || 0;
      const progress = Math.min(Math.max(y / 160, 0), 1);

      const scale = 1 - progress * 0.06;
      const opacity = 1 - progress * 0.72;
      const translateY = -progress * 10;

      el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={headerRef}
      className={`origin-top-left will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}

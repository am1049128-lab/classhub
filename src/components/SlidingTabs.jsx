import { useEffect, useRef, useState } from "react";

export default function SlidingTabs({
  items = [],
  value,
  onChange,
  className = "",
}) {
  const trackRef = useRef(null);
  const tabRefs = useRef({});
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    const updatePosition = () => {
      const activeEl = tabRefs.current[value];
      if (activeEl) {
        setIndicator({
          left: activeEl.offsetLeft,
          width: activeEl.offsetWidth,
          ready: true,
        });
      }
    };

    updatePosition();

    const observer =
      typeof ResizeObserver !== "undefined" && trackRef.current
        ? new ResizeObserver(updatePosition)
        : null;

    if (observer && trackRef.current) {
      observer.observe(trackRef.current);
    }
    window.addEventListener("resize", updatePosition);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updatePosition);
    };
  }, [value, items]);

  const handleSelect = (itemValue) => {
    onChange?.(itemValue);
    const el = tabRefs.current[itemValue];
    if (el?.scrollIntoView) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  };

  return (
    <div className={`overflow-x-auto pb-1 sm:pb-0 no-scrollbar ${className}`}>
      <div
        ref={trackRef}
        className="relative inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
      >
        {/* Sliding Pill Background */}
        {indicator.ready && (
          <span
            aria-hidden="true"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left - 4}px)`,
            }}
            className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-[var(--btn-bg)] shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1.15,0.36,1)] will-change-transform"
          />
        )}

        {items.map((item) => {
          const isActive = item.value === value;
          return (
            <button
              key={item.value}
              ref={(el) => {
                if (el) tabRefs.current[item.value] = el;
              }}
              type="button"
              onClick={() => handleSelect(item.value)}
              className={`relative z-10 flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors duration-200 ${
                isActive
                  ? "text-[var(--btn-text)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <span>{item.label}</span>
              {item.dot && (
                <span
                  className="h-2 w-2 rounded-full bg-[var(--accent)]"
                  title={item.dotTitle || "Hari Ini"}
                />
              )}
              {typeof item.count === "number" && (
                <span
                  className={`font-mono-tech rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                    isActive
                      ? "opacity-80"
                      : "bg-[var(--card)] text-[var(--text)]"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";

const TRIGGER_THRESHOLD = 65;
const MAX_PULL = 105;

export default function PullToRefresh({ onRefresh }) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const startYRef = useRef(0);
  const startXRef = useRef(0);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const handleStart = (clientY, clientX) => {
      if (refreshingRef.current) return;
      if (window.scrollY > 4) return; // Hanya jalan kalau scroll di paling atas
      if (document.body.style.overflow === "hidden") return;

      startYRef.current = clientY;
      startXRef.current = clientX;
      pullingRef.current = true;
    };

    const handleMove = (clientY, clientX) => {
      if (!pullingRef.current || refreshingRef.current) return;
      if (window.scrollY > 4) {
        pullingRef.current = false;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const deltaY = clientY - startYRef.current;
      const deltaX = Math.abs(clientX - startXRef.current);

      // Tarik ke bawah secara vertikal
      if (deltaY > 8 && deltaY > deltaX) {
        const damped = Math.min((deltaY - 8) * 0.45, MAX_PULL);
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      } else if (deltaY <= 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    const handleEnd = () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;

      if (
        pullDistanceRef.current >= TRIGGER_THRESHOLD &&
        !refreshingRef.current
      ) {
        refreshingRef.current = true;
        setIsRefreshing(true);
        setPullDistance(56);

        Promise.resolve(onRefresh?.()).finally(() => {
          window.setTimeout(() => {
            refreshingRef.current = false;
            pullDistanceRef.current = 0;
            setIsRefreshing(false);
            setPullDistance(0);
          }, 700);
        });
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    // Sensor Layar HP (Touch)
    const onTouchStart = (e) =>
      handleStart(e.touches[0].clientY, e.touches[0].clientX);
    const onTouchMove = (e) =>
      handleMove(e.touches[0].clientY, e.touches[0].clientX);
    const onTouchEnd = () => handleEnd();

    // Sensor Mouse Desktop (Click & Drag)
    let isMouseDown = false;
    const onMouseDown = (e) => {
      if (e.button !== 0) return; // Klik kiri saja
      // Abaikan jika klik tombol, navbar, atau link
      if (e.target.closest("button, a, input, select, textarea, nav, header"))
        return;
      isMouseDown = true;
      handleStart(e.clientY, e.clientX);
    };
    const onMouseMove = (e) => {
      if (!isMouseDown) return;
      handleMove(e.clientY, e.clientX);
    };
    const onMouseUp = () => {
      if (!isMouseDown) return;
      isMouseDown = false;
      handleEnd();
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);

      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [onRefresh]);

  const isVisible = pullDistance > 5 || isRefreshing;
  const isReady = pullDistance >= TRIGGER_THRESHOLD;

  return (
    <div
      aria-hidden={!isVisible}
      style={{
        transform: `translate(-50%, ${isVisible ? Math.min(pullDistance * 0.75, 48) : -32}px) scale(${isVisible ? 1 : 0.85})`,
        opacity: isVisible ? 1 : 0,
      }}
      className="pointer-events-none fixed left-1/2 top-16 sm:top-20 z-[100] flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--card)]/95 px-4 py-2 shadow-2xl backdrop-blur-xl transition-all duration-150"
    >
      <img
        src="/logo-ftia.webp"
        alt="FTIA"
        style={{
          transform: isRefreshing
            ? undefined
            : `rotate(${Math.round(pullDistance * 4.2)}deg)`,
        }}
        className={`h-5 w-5 rounded-full object-cover ${isRefreshing ? "animate-spin" : ""}`}
      />
      <span className="font-mono-tech text-[11px] font-bold text-[var(--text)] whitespace-nowrap">
        {isRefreshing
          ? "Memperbarui data..."
          : isReady
            ? "Lepas untuk segarkan!"
            : "Tarik ke bawah untuk segarkan"}
      </span>
    </div>
  );
}

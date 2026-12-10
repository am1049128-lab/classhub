import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

export default function ResponsiveModal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}) {
  const [dragY, setDragY] = useState(0);
  const startY = useRef(0);
  const isDraggingRef = useRef(false);

  const handleClose = () => {
    setDragY(0);
    isDraggingRef.current = false;
    onClose?.();
  };

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setDragY(0);
        isDraggingRef.current = false;
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTouchStart = (e) => {
    if (e.touches && e.touches.length > 0) {
      startY.current = e.touches[0].clientY;
      isDraggingRef.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!isDraggingRef.current || !e.touches || e.touches.length === 0) return;
    const currentY = e.touches[0].clientY;
    const delta = currentY - startY.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    if (dragY > 100) {
      setDragY(0);
      onClose?.();
    } else {
      setDragY(0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overscroll-none p-0 transition-opacity duration-300 md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
    >
      <div
        className="absolute inset-0 touch-none overscroll-none bg-black/75 backdrop-blur-sm"
        onClick={handleClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 animate-modal-enter flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl rounded-b-none border-t border-zinc-200 bg-white text-[var(--text)] shadow-2xl transition-transform duration-200 dark:border-white/15 dark:bg-zinc-950 md:max-h-[85dvh] md:rounded-2xl md:border ${maxWidth}`}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Bar (khusus Mobile) */}
        <div
          className="md:hidden pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-12 h-1.5 rounded-full bg-zinc-400/50 dark:bg-zinc-700 mx-auto" />
        </div>

        {/* Header Opsional (juga mendukung swipe-down di mobile) */}
        {title ? (
          <div
            className="flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-white/10 px-5 py-3.5 sm:px-6 shrink-0 touch-none md:touch-auto"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <h2 className="text-base font-extrabold tracking-tight text-[var(--text)] sm:text-lg truncate">
              {title}
            </h2>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup modal"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal"
            className="absolute right-4 top-4 z-20 grid h-8 w-8 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* Konten Scrollable */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

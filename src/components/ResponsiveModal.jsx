import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

export default function ResponsiveModal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  mobileLayout = 'bottom',
}) {
  const isCenteredMobile = mobileLayout === 'center';
  const [dragY, setDragY] = useState(0);
  const dragYRef = useRef(0);
  const startY = useRef(0);
  const isDraggingRef = useRef(false);

  const handleClose = () => {
    dragYRef.current = 0;
    setDragY(0);
    isDraggingRef.current = false;
    onClose?.();
  };

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        dragYRef.current = 0;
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

  if (!isOpen || typeof document === 'undefined') return null;

  const handleTouchStart = (e) => {
    if (e.touches && e.touches.length > 0) {
      startY.current = e.touches[0].clientY;
      dragYRef.current = 0;
      isDraggingRef.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!isDraggingRef.current || !e.touches || e.touches.length === 0) return;
    const currentY = e.touches[0].clientY;
    const delta = currentY - startY.current;
    if (delta > 0) {
      dragYRef.current = delta;
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    const shouldClose = dragYRef.current > 100;
    dragYRef.current = 0;
    setDragY(0);
    if (shouldClose) {
      onClose?.();
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[110] flex justify-center overscroll-none transition-opacity duration-300 ${
        isCenteredMobile
          ? 'items-center p-4'
          : 'items-end p-0 md:items-center md:p-4'
      }`}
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
        className={`relative z-10 animate-modal-enter flex w-full flex-col overflow-hidden bg-white text-[var(--text)] shadow-2xl transition-transform duration-200 dark:border-white/15 dark:bg-zinc-950 ${
          isCenteredMobile
            ? 'max-h-[85dvh] rounded-2xl border border-zinc-200'
            : 'max-h-[90dvh] rounded-t-3xl rounded-b-none border-t border-zinc-200 md:max-h-[85dvh] md:rounded-2xl md:border'
        } ${maxWidth}`}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Bar (khusus mode Bottom Sheet Mobile) */}
        {!isCenteredMobile && (
          <div
            className="md:hidden pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div className="w-12 h-1.5 rounded-full bg-zinc-400/50 dark:bg-zinc-700 mx-auto" />
          </div>
        )}

        {/* Header Opsional (mendukung swipe-down di mode Bottom Sheet mobile) */}
        {title ? (
          <div
            className={`flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-white/10 px-5 py-3.5 sm:px-6 shrink-0 ${
              isCenteredMobile ? '' : 'touch-none md:touch-auto'
            }`}
            onTouchStart={isCenteredMobile ? undefined : handleTouchStart}
            onTouchMove={isCenteredMobile ? undefined : handleTouchMove}
            onTouchEnd={isCenteredMobile ? undefined : handleTouchEnd}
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
    </div>,
    document.body,
  );
}

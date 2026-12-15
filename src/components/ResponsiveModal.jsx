import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ResponsiveModal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  mobileLayout = 'bottom',
}) {
  const isCenteredMobile = mobileLayout === 'center';
  const sheetRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const dragYRef = useRef(0);
  const startY = useRef(0);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const resetSheetTransform = (animate = false) => {
    dragYRef.current = 0;
    isDraggingRef.current = false;
    const sheet = sheetRef.current;
    if (!sheet) return;
    sheet.style.transition = '';
    if (animate && sheet.style.transform) {
      requestAnimationFrame(() => {
        if (sheetRef.current) sheetRef.current.style.transform = '';
      });
    } else {
      sheet.style.transform = '';
    }
  };

  const handleClose = () => {
    resetSheetTransform();
    onCloseRef.current?.();
  };

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const rafFocus = requestAnimationFrame(() => {
      const container = sheetRef.current;
      if (!container) return;
      const focusables = Array.from(
        container.querySelectorAll(FOCUSABLE_SELECTOR),
      ).filter(
        (el) =>
          el instanceof HTMLElement &&
          !el.closest('[inert]') &&
          el.getClientRects().length > 0,
      );
      const preferred =
        focusables.find((el) => el.getAttribute('aria-label') !== 'Tutup modal') ||
        focusables[0] ||
        container;
      preferred.focus?.({ preventScroll: true });
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        resetSheetTransform();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== 'Tab' || !sheetRef.current) return;
      const focusables = Array.from(
        sheetRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
      ).filter(
        (el) =>
          el instanceof HTMLElement &&
          !el.closest('[inert]') &&
          el.getClientRects().length > 0,
      );

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (
        !sheetRef.current.contains(active) ||
        active === sheetRef.current
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(rafFocus);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleTouchStart = (e) => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) return;
    if (
      e.target instanceof Element &&
      e.target.closest('button, a, input, textarea, select')
    ) {
      return;
    }
    if (e.touches && e.touches.length > 0) {
      startY.current = e.touches[0].clientY;
      dragYRef.current = 0;
      isDraggingRef.current = true;
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'none';
      }
    }
  };

  const handleTouchMove = (e) => {
    if (!isDraggingRef.current || !e.touches || e.touches.length === 0) return;
    const currentY = e.touches[0].clientY;
    const delta = Math.max(0, currentY - startY.current);
    dragYRef.current = delta;
    if (sheetRef.current) {
      sheetRef.current.style.transform = delta > 0 ? `translateY(${delta}px)` : '';
    }
  };

  const handleTouchEnd = () => {
    if (!isDraggingRef.current) return;
    const shouldClose = dragYRef.current > 100;
    resetSheetTransform(!shouldClose);
    if (shouldClose) {
      onCloseRef.current?.();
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
        ref={sheetRef}
        tabIndex={-1}
        className={`relative z-10 animate-modal-enter flex w-full flex-col overflow-hidden bg-white text-[var(--text)] shadow-2xl transition-transform duration-200 dark:border-white/15 dark:bg-zinc-950 outline-none ${
          isCenteredMobile
            ? 'max-h-[85dvh] rounded-2xl border border-zinc-200'
            : 'max-h-[90dvh] rounded-t-3xl rounded-b-none border-t border-zinc-200 md:max-h-[85dvh] md:rounded-2xl md:border'
        } ${maxWidth}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Bar (khusus mode Bottom Sheet Mobile) */}
        {!isCenteredMobile && (
          <div
            className="md:hidden pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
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
            onTouchCancel={isCenteredMobile ? undefined : handleTouchEnd}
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
            className="absolute right-3.5 top-3.5 z-20 grid h-8 w-8 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* Konten Scrollable */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6 ${
            title ? '' : 'pt-12 sm:pt-12'
          }`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

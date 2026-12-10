import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;
let previousStyles = null;

function applyScrollLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const html = document.documentElement;
  const body = document.body;
  if (!html || !body) return;

  savedScrollY = window.scrollY || window.pageYOffset || 0;
  previousStyles = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyOverscroll: body.style.overscrollBehavior,
  };

  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  body.style.overflow = 'hidden';
  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overscrollBehavior = 'none';
}

function releaseScrollLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const html = document.documentElement;
  const body = document.body;
  if (!html || !body || !previousStyles) return;

  html.style.overflow = previousStyles.htmlOverflow;
  html.style.overscrollBehavior = previousStyles.htmlOverscroll;
  body.style.overflow = previousStyles.bodyOverflow;
  body.style.position = previousStyles.bodyPosition;
  body.style.top = previousStyles.bodyTop;
  body.style.left = previousStyles.bodyLeft;
  body.style.right = previousStyles.bodyRight;
  body.style.width = previousStyles.bodyWidth;
  body.style.overscrollBehavior = previousStyles.bodyOverscroll;

  const restoreY = savedScrollY;
  previousStyles = null;
  window.scrollTo(0, restoreY);
}

/**
 * Mengunci scroll halaman di belakang drawer/popup (aman untuk mobile iOS/Android & desktop)
 * sambil tetap menjaga posisi scroll sebelumnya ketika ditutup.
 */
export function useBodyScrollLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return undefined;

    if (activeLockCount === 0) {
      applyScrollLock();
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        releaseScrollLock();
      }
    };
  }, [isLocked]);
}

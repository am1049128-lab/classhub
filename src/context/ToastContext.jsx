import { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { CheckCircle2, Info, XCircle, AlertTriangle, X } from 'lucide-react';
import { useTheme } from './ThemeContext';

const ToastContext = createContext(null);

const TOAST_VARIANTS = {
  success: {
    Icon: CheckCircle2,
    darkBorder: 'border-emerald-500/35',
    lightBorder: 'border-emerald-500/35',
    glowDark: 'bg-emerald-500/20',
    glowLight: 'bg-emerald-500/15',
    iconDark: 'text-emerald-400',
    iconLight: 'text-emerald-600',
    progressDark: 'bg-emerald-400',
    progressLight: 'bg-emerald-600',
  },
  info: {
    Icon: Info,
    darkBorder: 'border-orange-500/35',
    lightBorder: 'border-orange-500/35',
    glowDark: 'bg-orange-500/20',
    glowLight: 'bg-orange-500/15',
    iconDark: 'text-orange-400',
    iconLight: 'text-orange-600',
    progressDark: 'bg-orange-400',
    progressLight: 'bg-orange-600',
  },
  error: {
    Icon: XCircle,
    darkBorder: 'border-rose-500/35',
    lightBorder: 'border-rose-500/35',
    glowDark: 'bg-rose-500/20',
    glowLight: 'bg-rose-500/15',
    iconDark: 'text-rose-400',
    iconLight: 'text-rose-600',
    progressDark: 'bg-rose-400',
    progressLight: 'bg-rose-600',
  },
  warning: {
    Icon: AlertTriangle,
    darkBorder: 'border-amber-500/35',
    lightBorder: 'border-amber-500/35',
    glowDark: 'bg-amber-500/20',
    glowLight: 'bg-amber-500/15',
    iconDark: 'text-amber-400',
    iconLight: 'text-amber-600',
    progressDark: 'bg-amber-400',
    progressLight: 'bg-amber-600',
  },
};

function ToastItem({ item, onDismiss }) {
  const { isDark } = useTheme();
  const { id, type = 'success', title, description, duration = 3500 } = item;
  const variant = TOAST_VARIANTS[type] || TOAST_VARIANTS.success;
  const { Icon } = variant;

  const [isPaused, setIsPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startTimeRef = useRef(0);
  const timerRef = useRef(null);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    startTimeRef.current = performance.now();
    timerRef.current = setTimeout(() => {
      onDismiss(id);
    }, Math.max(0, remainingRef.current));
  }, [id, onDismiss]);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const elapsed = performance.now() - startTimeRef.current;
    remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    setIsPaused(false);
    startTimer();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`group pointer-events-auto relative overflow-hidden w-full sm:w-auto sm:min-w-[320px] rounded-2xl sm:rounded-full px-4 py-3 backdrop-blur-2xl border flex items-center gap-3 animate-toast-in ${
        isDark
          ? `bg-zinc-900/95 shadow-2xl ${variant.darkBorder}`
          : 'bg-white/95 border-zinc-200/90 shadow-xl'
      }`}
    >
      {/* Animated Icon + Radial Ambient Glow */}
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full blur-md ${
            isDark ? variant.glowDark : variant.glowLight
          }`}
        />
        <Icon
          className={`relative h-5 w-5 animate-toast-icon ${
            isDark ? variant.iconDark : variant.iconLight
          }`}
          aria-hidden="true"
        />
      </div>

      {/* Text Content */}
      <div className="min-w-0 flex-1 pr-1">
        <p
          className={`text-xs font-bold leading-snug sm:text-sm ${
            isDark ? 'text-white' : 'text-zinc-900'
          }`}
        >
          {title}
        </p>
        {description && (
          <p
            className={`mt-0.5 text-[11px] leading-snug ${
              isDark ? 'text-zinc-400' : 'text-zinc-600'
            }`}
          >
            {description}
          </p>
        )}
      </div>

      {/* Manual Close */}
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Tutup notifikasi"
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors ${
          isDark
            ? 'text-zinc-400 hover:bg-white/10 hover:text-white'
            : 'text-zinc-500 hover:bg-zinc-900/5 hover:text-zinc-900'
        }`}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Shrinking Progress Bar */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] ${
          isDark ? 'bg-white/10' : 'bg-zinc-200/80'
        }`}
      >
        <div
          className={`h-full ${
            isDark ? variant.progressDark : variant.progressLight
          } group-hover:[animation-play-state:paused]`}
          style={{
            animation: `toast-progress ${duration}ms linear forwards`,
            animationPlayState: isPaused ? 'paused' : 'running',
          }}
        />
      </div>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((type, title, description, duration = 3500) => {
    if (!title) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, description, duration }]);
  }, []);

  const toast = useMemo(
    () => ({
      success: (title, description, duration) =>
        pushToast('success', title, description, duration),
      info: (title, description, duration) =>
        pushToast('info', title, description, duration),
      error: (title, description, duration) =>
        pushToast('error', title, description, duration),
      warning: (title, description, duration) =>
        pushToast('warning', title, description, duration),
      dismiss,
    }),
    [pushToast, dismiss],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-label="Notifikasi"
        className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2.5 w-full max-w-[92vw] sm:max-w-md pointer-events-none"
      >
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam <ToastProvider>');
  }
  return ctx;
}

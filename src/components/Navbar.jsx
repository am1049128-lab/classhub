import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Home,
  GraduationCap,
  Calendar,
  ClipboardList,
  Heart,
  Shield,
  ChevronDown,
  Sun,
  Moon,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { initialProdi } from '../data/dummy';

function AllProdiIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ComputerIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="4" y="5" width="16" height="11" rx="2" strokeLinecap="round" strokeLinejoin="round" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 19h20" />
    </svg>
  );
}

function InfoSysIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M7 16v-4m5 4V8m5 8v-6" />
    </svg>
  );
}

function ActuarialIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8m0 0h-5m5 0v5" />
    </svg>
  );
}

function DefaultProdiIcon() {
  return (
    <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
  );
}

const PRODI_ICON_MAP = {
  'ilmu komputer': ComputerIcon,
  'sistem informasi': InfoSysIcon,
  'sistem teknologi informasi': InfoSysIcon,
  aktuaria: ActuarialIcon,
};

function getProdiIcon(name) {
  const key = String(name || '').trim().toLowerCase();
  if (PRODI_ICON_MAP[key]) return PRODI_ICON_MAP[key];
  if (key.includes('komputer') || key.includes('informatika')) return ComputerIcon;
  if (key.includes('sistem') || key.includes('teknologi informasi')) return InfoSysIcon;
  if (key.includes('aktuaria')) return ActuarialIcon;
  return DefaultProdiIcon;
}

const NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
  { id: 'prodi', label: 'Prodi & Anggota', shortLabel: 'Prodi', Icon: GraduationCap },
  { id: 'jadwal', label: 'Jadwal', shortLabel: 'Jadwal', Icon: Calendar },
  { id: 'tugas', label: 'Tugas', shortLabel: 'Tugas', Icon: ClipboardList },
  { id: 'menfest', label: 'Menfest', shortLabel: 'Menfest', Icon: Heart },
];

function useLiquidGlassPill(containerRef, activeNavId, extraKey) {
  const itemRefs = useRef({});
  const [pillRect, setPillRect] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measure = useCallback(() => {
    const container = containerRef.current;
    const target = activeNavId ? itemRefs.current[activeNavId] : null;
    if (!container || !target || container.offsetWidth === 0 || target.offsetWidth === 0) {
      setPillRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const scaleX = container.offsetWidth ? cRect.width / container.offsetWidth : 1;
    const scaleY = container.offsetHeight ? cRect.height / container.offsetHeight : 1;
    const x = Math.round(((tRect.left - cRect.left) / scaleX) * 10) / 10;
    const y = Math.round(((tRect.top - cRect.top) / scaleY) * 10) / 10;
    const width = Math.round((tRect.width / scaleX) * 10) / 10;
    const height = Math.round((tRect.height / scaleY) * 10) / 10;

    setPillRect((prev) => {
      if (
        prev.visible &&
        Math.abs(prev.x - x) < 0.4 &&
        Math.abs(prev.y - y) < 0.4 &&
        Math.abs(prev.width - width) < 0.4 &&
        Math.abs(prev.height - height) < 0.4
      ) {
        return prev;
      }
      return { x, y, width, height, visible: true };
    });
  }, [containerRef, activeNavId]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(measure);
    const container = containerRef.current;
    const target = activeNavId ? itemRefs.current[activeNavId] : null;

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      observer = new ResizeObserver(() => measure());
      observer.observe(container);
      if (target) observer.observe(target);
    }

    const handleTransitionEnd = () => measure();
    container?.addEventListener('transitionend', handleTransitionEnd);
    window.addEventListener('resize', measure);

    return () => {
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
      container?.removeEventListener('transitionend', handleTransitionEnd);
      window.removeEventListener('resize', measure);
    };
  }, [measure, containerRef, activeNavId, extraKey]);

  const setItemRef = useCallback(
    (id) => (el) => {
      itemRefs.current[id] = el;
    },
    [],
  );

  return { pillRect, setItemRef };
}

function handleGlassPointerMove(event) {
  const el = event.currentTarget;
  const clientX = event.clientX;
  const clientY = event.clientY;
  if (el._lgRaf) cancelAnimationFrame(el._lgRaf);
  el._lgRaf = window.requestAnimationFrame(() => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--lg-mx', `${x.toFixed(1)}%`);
    el.style.setProperty('--lg-my', `${y.toFixed(1)}%`);
    el._lgRaf = null;
  });
}

function handleGlassPointerLeave(event) {
  const el = event.currentTarget;
  if (el._lgRaf) {
    cancelAnimationFrame(el._lgRaf);
    el._lgRaf = null;
  }
  el.style.setProperty('--lg-mx', '50%');
  el.style.setProperty('--lg-my', '50%');
}

export default function Navbar({
  activePage,
  setActivePage,
  selectedProdi,
  setSelectedProdi,
  prodiList = initialProdi,
}) {
  const { isDark, toggleTheme } = useTheme();
  const [prodiDropdownOpen, setProdiDropdownOpen] = useState(false);
  const [mobileProdiOpen, setMobileProdiOpen] = useState(false);

  // Scroll & hover detection states untuk Dual Island
  const [isScrolled, setIsScrolled] = useState(false);
  const [showMobileDock, setShowMobileDock] = useState(true);
  const [isDesktopHovered, setIsDesktopHovered] = useState(false);

  const desktopDropdownRef = useRef(null);
  const desktopNavRef = useRef(null);
  const mobileDropdownRef = useRef(null);
  const lastScrollYRef = useRef(0);

  const activeNavId =
    activePage === 'anggota'
      ? 'prodi'
      : NAV_ITEMS.some((item) => item.id === activePage)
        ? activePage
        : null;

  const isDesktopCompact = isScrolled && !isDesktopHovered && !prodiDropdownOpen;

  const { pillRect: desktopPill, setItemRef: setDesktopItemRef } = useLiquidGlassPill(
    desktopNavRef,
    activeNavId,
    isDesktopCompact,
  );
  const { pillRect: mobilePill, setItemRef: setMobileItemRef } = useLiquidGlassPill(
    mobileDropdownRef,
    activeNavId,
    showMobileDock,
  );

  // Deteksi posisi dan arah scroll
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      setIsScrolled(currentY > 60);

      if (currentY < 20) {
        setShowMobileDock(true);
      } else if (currentY > lastScrollYRef.current + 4) {
        setShowMobileDock(false);
        setMobileProdiOpen(false);
      } else if (currentY < lastScrollYRef.current - 4) {
        setShowMobileDock(true);
      }

      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    function handleClickOutside(event) {
      if (desktopDropdownRef.current && !desktopDropdownRef.current.contains(event.target)) {
        setProdiDropdownOpen(false);
      }
      if (mobileDropdownRef.current && !mobileDropdownRef.current.contains(event.target)) {
        setMobileProdiOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setProdiDropdownOpen(false);
        setMobileProdiOpen(false);
      }
    }

    if (prodiDropdownOpen || mobileProdiOpen) {
      document.addEventListener('pointerdown', handleClickOutside);
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [prodiDropdownOpen, mobileProdiOpen]);

  const handleNavClick = (pageId, prodiName = null) => {
    setActivePage(pageId);
    if (prodiName && setSelectedProdi) {
      setSelectedProdi(prodiName);
    }
    setProdiDropdownOpen(false);
    setMobileProdiOpen(false);
  };

  const activeProdiSource = Array.isArray(prodiList) && prodiList.length > 0 ? prodiList : initialProdi;
  const prodiOptions = [
    { id: 'Semua', label: 'Seluruh Prodi', badge: 'Semua', Icon: AllProdiIcon },
    ...activeProdiSource
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .map((name) => ({
        id: name,
        label: name.toLowerCase().startsWith('prodi ') ? name : `Prodi ${name}`,
        badge: 'Lihat',
        Icon: getProdiIcon(name),
      })),
  ];

  const renderProdiDropdownList = (isProdiActive) => (
    <>
      <div className="font-mono-tech border-b border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
        Pilih Program Studi
      </div>
      <div className="space-y-1 py-1.5 max-h-64 overflow-y-auto">
        {prodiOptions.map((opt) => {
          const isSelected =
            opt.id === 'Semua'
              ? selectedProdi === 'Semua' && isProdiActive
              : selectedProdi?.toLowerCase() === opt.id.toLowerCase() && isProdiActive;

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleNavClick('prodi', opt.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${isSelected
                ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                : 'text-[var(--text)] hover:bg-[var(--surface)]'
                }`}
            >
              <span className="flex items-center gap-2">
                <opt.Icon />
                <span>{opt.label}</span>
              </span>
              <span className="font-mono-tech text-[10px] opacity-70">{opt.badge}</span>
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <>
      {/* Spacer agar konten halaman tidak tertutup navbar fixed di atas */}
      <div className="h-16 md:h-20" aria-hidden="true" />

      {/* ========================================================= */}
      {/* 1. DESKTOP DYNAMIC ISLAND (Layar md ke atas)              */}
      {/* ========================================================= */}
      <header
        onMouseEnter={() => setIsDesktopHovered(true)}
        onMouseLeave={(e) => {
          setIsDesktopHovered(false);
          handleGlassPointerLeave(e);
        }}
        onMouseMove={handleGlassPointerMove}
        className={`hidden md:flex fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] items-center rounded-full border liquid-glass-shell ${isDark
          ? 'liquid-glass-dark text-white'
          : 'liquid-glass-light text-zinc-900'
          } ${isDesktopCompact ? 'px-2.5 py-1.5 gap-1.5' : 'px-3 py-2 gap-2 lg:px-4 lg:gap-3'}`}
      >
        <div aria-hidden="true" className="liquid-glass-sheen" />

        {/* Kiri: Brand Logo FTIA + Teks ClassHub */}
        <button
          type="button"
          onClick={() => handleNavClick('beranda')}
          className="relative z-10 group flex shrink-0 items-center gap-2 text-left"
          title="Class Hub FTIA"
        >
          <div
            className={`aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/20 transition-all duration-300 ${isDesktopCompact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
          >
            <img
              src="/logo-ftia.webp"
              alt="Logo FTIA"
              className="h-full w-full aspect-square rounded-full object-cover"
              width={32}
              height={32}
            />
          </div>

          <div
            className={`flex items-center gap-1.5 overflow-hidden transition-all duration-300 ease-out ${isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100 pr-1'
              }`}
          >
            <span className="whitespace-nowrap text-sm font-extrabold tracking-tight leading-none">
              CLASSHUB<span className="text-[var(--accent)]">.</span>
            </span>
            <span
              className={`font-mono-tech hidden lg:inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${isDark
                ? 'border-white/15 bg-white/10 text-zinc-200'
                : 'border-zinc-900/10 bg-white/70 text-zinc-700'
                }`}
            >
              FTIA
            </span>
          </div>
        </button>

        {/* Pemisah halus */}
        <span
          className={`relative z-10 h-4 w-px shrink-0 ${isDark ? 'bg-white/15' : 'bg-zinc-900/10'}`}
          aria-hidden="true"
        />

        {/* Tengah: Nav Links dengan Kapsul Liquid Glass Meluncur */}
        <nav
          ref={desktopNavRef}
          className="relative z-10 flex items-center gap-1"
          aria-label="Navigasi Utama"
        >
          <span
            aria-hidden="true"
            className={`liquid-glass-pill ${isDark ? 'liquid-glass-pill-dark' : 'liquid-glass-pill-light'
              } ${desktopPill.visible ? 'opacity-100' : 'opacity-0 scale-90'}`}
            style={{
              left: 0,
              top: 0,
              width: `${desktopPill.width}px`,
              height: `${desktopPill.height}px`,
              transform: `translate3d(${desktopPill.x}px, ${desktopPill.y}px, 0)`,
            }}
          />

          {NAV_ITEMS.map((item) => {
            const isActive =
              activePage === item.id || (item.id === 'prodi' && activePage === 'anggota');
            const Icon = item.Icon;

            if (item.id === 'prodi') {
              return (
                <div key={item.id} className="relative z-10" ref={desktopDropdownRef}>
                  <button
                    ref={setDesktopItemRef(item.id)}
                    type="button"
                    aria-expanded={prodiDropdownOpen}
                    aria-haspopup="menu"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProdiDropdownOpen((prev) => !prev);
                    }}
                    title={item.label}
                    className={`spring-press flex shrink-0 select-none items-center rounded-full text-xs font-semibold transition-colors duration-200 ${isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
                      } ${isActive
                        ? isDark
                          ? 'text-white font-bold'
                          : 'text-zinc-950 font-bold'
                        : isDark
                          ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                          : 'text-zinc-700 hover:bg-white/50 hover:text-zinc-950'
                      }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${isActive ? 'text-[var(--accent)]' : ''
                        }`}
                    />
                    <span
                      className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[130px] opacity-100'
                        }`}
                    >
                      {item.label}
                    </span>
                    {!isDesktopCompact && (
                      <ChevronDown
                        className={`h-3 w-3 shrink-0 transition-transform duration-200 ${prodiDropdownOpen ? 'rotate-180' : ''
                          }`}
                      />
                    )}
                  </button>

                  {prodiDropdownOpen && (
                    <div
                      className={`liquid-glass-dropdown absolute left-0 top-full z-[100] mt-3 w-64 rounded-2xl border p-2 ${
                        isDark
                          ? 'liquid-glass-dropdown-dark text-white'
                          : 'liquid-glass-dropdown-light text-zinc-900'
                      }`}
                    >
                      {renderProdiDropdownList(isActive)}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                ref={setDesktopItemRef(item.id)}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={`relative z-10 spring-press flex shrink-0 items-center rounded-full text-xs font-semibold transition-colors duration-200 ${isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
                  } ${isActive
                    ? isDark
                      ? 'text-white font-bold'
                      : 'text-zinc-950 font-bold'
                    : isDark
                      ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                      : 'text-zinc-700 hover:bg-white/50 hover:text-zinc-950'
                  }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${isActive ? 'text-[var(--accent)]' : ''
                    }`}
                />
                <span
                  className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[90px] opacity-100'
                    }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Pemisah halus */}
        <span
          className={`relative z-10 h-4 w-px shrink-0 ${isDark ? 'bg-white/15' : 'bg-zinc-900/10'}`}
          aria-hidden="true"
        />

        {/* Kanan: Toggle Tema + Tombol Admin */}
        <div className="relative z-10 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            title={isDark ? 'Ganti ke Warm Paper (Light)' : 'Ganti ke Charcoal (Dark)'}
            className={`spring-press flex items-center rounded-full border text-xs font-semibold transition-all duration-200 ${isDesktopCompact ? 'p-2' : 'gap-1.5 px-2.5 py-1.5'
              } ${isDark
                ? 'border-white/15 bg-white/10 text-zinc-200 hover:bg-white/15'
                : 'border-zinc-900/10 bg-white/60 text-zinc-700 hover:bg-white/90'
              }`}
          >
            {isDark ? (
              <Moon className="h-3.5 w-3.5 text-orange-400 shrink-0" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-orange-500 shrink-0" />
            )}
            <span
              className={`font-mono-tech hidden lg:inline overflow-hidden whitespace-nowrap text-[11px] transition-all duration-300 ${isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[48px] opacity-100'
                }`}
            >
              {isDark ? 'Dark' : 'Paper'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            title="Buka FTIA Workspace / Admin Portal"
            className={`spring-press flex items-center rounded-full text-xs font-bold transition-all duration-200 ${isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
              } ${activePage === 'admin'
                ? 'bg-[var(--accent-badge-bg)] text-white'
                : isDark
                  ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800'
              }`}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[56px] opacity-100'
                }`}
            >
              Admin
            </span>
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2. MOBILE TOP BAR (Layar HP < md)                         */}
      {/* ========================================================= */}
      <header
        className={`md:hidden fixed top-3 left-3 right-3 sm:left-4 sm:right-4 z-40 flex items-center justify-between gap-2 px-3 sm:px-4 py-2 rounded-full border liquid-glass-shell ${isDark
          ? 'liquid-glass-dark text-white'
          : 'liquid-glass-light text-zinc-900'
          }`}
      >
        <div aria-hidden="true" className="liquid-glass-sheen" />

        <button
          type="button"
          onClick={() => handleNavClick('beranda')}
          className="relative z-10 flex min-w-0 items-center gap-2 text-left"
          title="Class Hub FTIA"
        >
          <div className="h-7 w-7 aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/20">
            <img
              src="/logo-ftia.webp"
              alt="Logo FTIA"
              className="h-full w-full aspect-square rounded-full object-cover"
              width={28}
              height={28}
            />
          </div>
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs sm:text-sm font-extrabold tracking-tight leading-none">
              CLASSHUB<span className="text-[var(--accent)]">.</span>
            </span>
            <span
              className={`font-mono-tech shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${isDark
                ? 'border-white/15 bg-white/10 text-zinc-200'
                : 'border-zinc-900/10 bg-white/70 text-zinc-700'
                }`}
            >
              FTIA
            </span>
          </div>
        </button>

        <div className="relative z-10 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            className={`spring-press flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${isDark
              ? 'border-white/15 bg-white/10 text-orange-400'
              : 'border-zinc-900/10 bg-white/65 text-orange-700'
              }`}
          >
            {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            aria-label="Buka Admin Portal"
            className={`spring-press flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] font-bold transition-opacity ${activePage === 'admin'
              ? 'bg-[var(--accent-badge-bg)] text-white'
              : isDark
                ? 'bg-white text-zinc-950'
                : 'bg-zinc-900 text-white'
              }`}
          >
            <Shield className="h-3 w-3" />
            <span>Admin</span>
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 3. MOBILE BOTTOM FLOATING DOCK (Layar HP < md)            */}
      {/* ========================================================= */}
      <nav
        aria-label="Navigasi Mobile"
        aria-hidden={!showMobileDock}
        inert={!showMobileDock}
        className={`md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1rem)] transition-all duration-300 ease-out ${
          showMobileDock
            ? 'translate-y-0 opacity-100 scale-100'
            : 'translate-y-20 opacity-0 scale-95 pointer-events-none'
        }`}
      >
        <div
          ref={mobileDropdownRef}
          className={`relative flex items-center gap-0.5 sm:gap-2 px-1.5 sm:px-3 py-1.5 rounded-full border liquid-glass-shell ${
            isDark
              ? 'liquid-glass-dark text-white'
              : 'liquid-glass-light text-zinc-900'
          }`}
        >
          <div aria-hidden="true" className="liquid-glass-sheen" />

          <span
            aria-hidden="true"
            className={`liquid-glass-pill ${isDark ? 'liquid-glass-pill-dark' : 'liquid-glass-pill-light'
              } ${mobilePill.visible ? 'opacity-100' : 'opacity-0 scale-90'}`}
            style={{
              left: 0,
              top: 0,
              width: `${mobilePill.width}px`,
              height: `${mobilePill.height}px`,
              transform: `translate3d(${mobilePill.x}px, ${mobilePill.y}px, 0)`,
            }}
          />

          {mobileProdiOpen && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-[min(17rem,calc(100vw-2rem))] z-50">
              <div
                className={`liquid-glass-dropdown-up w-full rounded-2xl border p-2 ${
                  isDark
                    ? 'liquid-glass-dropdown-dark text-white'
                    : 'liquid-glass-dropdown-light text-zinc-900'
                }`}
              >
                {renderProdiDropdownList(activePage === 'prodi' || activePage === 'anggota')}
              </div>
            </div>
          )}
          {NAV_ITEMS.map((item) => {
            const isActive =
              activePage === item.id || (item.id === 'prodi' && activePage === 'anggota');
            const Icon = item.Icon;

            if (item.id === 'prodi') {
              return (
                <button
                  key={item.id}
                  ref={setMobileItemRef(item.id)}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileProdiOpen((prev) => !prev);
                  }}
                  aria-label={item.label}
                  aria-expanded={mobileProdiOpen}
                  className={`relative z-10 spring-press flex min-w-[48px] sm:min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-2 sm:px-2.5 pt-2 pb-2.5 transition-colors duration-200 ${
                    isActive
                      ? isDark
                        ? 'text-orange-400'
                        : 'text-orange-700'
                      : isDark
                        ? 'text-zinc-300 hover:text-white'
                        : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-[10px] font-semibold leading-none">
                    {item.shortLabel}
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]"
                    />
                  )}
                </button>
              );
            }

            return (
              <button
                key={item.id}
                ref={setMobileItemRef(item.id)}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-label={item.label}
                className={`relative z-10 spring-press flex min-w-[48px] sm:min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-full px-2 sm:px-2.5 pt-2 pb-2.5 transition-colors duration-200 ${
                  isActive
                    ? isDark
                      ? 'text-orange-400'
                      : 'text-orange-700'
                    : isDark
                      ? 'text-zinc-300 hover:text-white'
                      : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[10px] font-semibold leading-none">
                  {item.shortLabel}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

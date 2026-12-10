import { useState, useEffect, useRef } from 'react';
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
  aktuaria: ActuarialIcon,
};

const NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
  { id: 'prodi', label: 'Prodi & Anggota', shortLabel: 'Prodi', Icon: GraduationCap },
  { id: 'jadwal', label: 'Jadwal', shortLabel: 'Jadwal', Icon: Calendar },
  { id: 'tugas', label: 'Tugas', shortLabel: 'Tugas', Icon: ClipboardList },
  { id: 'menfest', label: 'Menfest', shortLabel: 'Menfest', Icon: Heart },
];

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
  const mobileDropdownRef = useRef(null);
  const lastScrollYRef = useRef(0);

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
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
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

  const isDesktopCompact = isScrolled && !isDesktopHovered && !prodiDropdownOpen;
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
        Icon: PRODI_ICON_MAP[name.toLowerCase()] || DefaultProdiIcon,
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
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                isSelected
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
        onMouseLeave={() => setIsDesktopHovered(false)}
        className={`hidden md:flex fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] items-center backdrop-blur-xl shadow-2xl rounded-full transition-all duration-300 ease-out border ${
          isDark
            ? 'bg-zinc-950/80 border-white/10 text-white'
            : 'bg-white/85 border-zinc-200/70 text-zinc-900'
        } ${isDesktopCompact ? 'px-2.5 py-1.5 gap-1.5' : 'px-3 py-2 gap-2 lg:px-4 lg:gap-3'}`}
      >
        {/* Kiri: Brand Logo FTIA + Teks ClassHub */}
        <button
          type="button"
          onClick={() => handleNavClick('beranda')}
          className="group flex shrink-0 items-center gap-2 text-left"
          title="Class Hub FTIA"
        >
          <div
            className={`aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/10 transition-all duration-300 ${
              isDesktopCompact ? 'h-7 w-7' : 'h-8 w-8'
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
            className={`flex items-center gap-1.5 overflow-hidden transition-all duration-300 ease-out ${
              isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100 pr-1'
            }`}
          >
            <span className="whitespace-nowrap text-sm font-extrabold tracking-tight leading-none">
              CLASSHUB<span className="text-[var(--accent)]">.</span>
            </span>
            <span
              className={`font-mono-tech hidden lg:inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                isDark
                  ? 'border-white/15 bg-white/10 text-zinc-300'
                  : 'border-zinc-200 bg-zinc-100 text-zinc-600'
              }`}
            >
              FTIA
            </span>
          </div>
        </button>

        {/* Pemisah halus */}
        <span
          className={`h-4 w-px shrink-0 ${isDark ? 'bg-white/10' : 'bg-zinc-200'}`}
          aria-hidden="true"
        />

        {/* Tengah: Nav Links */}
        <nav className="flex items-center gap-1" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activePage === item.id || (item.id === 'prodi' && activePage === 'anggota');
            const Icon = item.Icon;

            if (item.id === 'prodi') {
              return (
                <div key={item.id} className="relative" ref={desktopDropdownRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProdiDropdownOpen((prev) => !prev);
                    }}
                    title={item.label}
                    className={`spring-press flex shrink-0 select-none items-center rounded-full text-xs font-semibold transition-all duration-200 ${
                      isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
                    } ${
                      isActive
                        ? isDark
                          ? 'bg-white/15 text-orange-400 font-bold'
                          : 'bg-zinc-900 text-white font-bold'
                        : isDark
                          ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span
                      className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                        isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[130px] opacity-100'
                      }`}
                    >
                      {item.label}
                    </span>
                    {!isDesktopCompact && (
                      <ChevronDown
                        className={`h-3 w-3 shrink-0 transition-transform duration-200 ${
                          prodiDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </button>

                  {prodiDropdownOpen && (
                    <div className="animate-dropdown-enter absolute left-0 top-full z-[100] mt-3 w-64 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-[var(--text)] shadow-2xl">
                      {renderProdiDropdownList(isActive)}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={`spring-press flex shrink-0 items-center rounded-full text-xs font-semibold transition-all duration-200 ${
                  isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
                } ${
                  isActive
                    ? isDark
                      ? 'bg-white/15 text-orange-400 font-bold'
                      : 'bg-zinc-900 text-white font-bold'
                    : isDark
                      ? 'text-zinc-300 hover:bg-white/10 hover:text-white'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span
                  className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                    isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[90px] opacity-100'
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
          className={`h-4 w-px shrink-0 ${isDark ? 'bg-white/10' : 'bg-zinc-200'}`}
          aria-hidden="true"
        />

        {/* Kanan: Toggle Tema + Tombol Admin */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            title={isDark ? 'Ganti ke Warm Paper (Light)' : 'Ganti ke Charcoal (Dark)'}
            className={`spring-press flex items-center rounded-full border text-xs font-semibold transition-all duration-200 ${
              isDesktopCompact ? 'p-2' : 'gap-1.5 px-2.5 py-1.5'
            } ${
              isDark
                ? 'border-white/15 bg-white/10 text-zinc-200 hover:bg-white/15'
                : 'border-zinc-200 bg-zinc-100 text-zinc-700 hover:bg-zinc-200/70'
            }`}
          >
            {isDark ? (
              <Moon className="h-3.5 w-3.5 text-orange-400 shrink-0" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-orange-500 shrink-0" />
            )}
            <span
              className={`font-mono-tech hidden lg:inline overflow-hidden whitespace-nowrap text-[11px] transition-all duration-300 ${
                isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[48px] opacity-100'
              }`}
            >
              {isDark ? 'Dark' : 'Paper'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            title="Buka FTIA Workspace / Admin Portal"
            className={`spring-press flex items-center rounded-full text-xs font-bold transition-all duration-200 ${
              isDesktopCompact ? 'p-2' : 'gap-1.5 px-3 py-1.5'
            } ${
              activePage === 'admin'
                ? 'bg-[var(--accent)] text-white'
                : isDark
                  ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800'
            }`}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                isDesktopCompact ? 'max-w-0 opacity-0' : 'max-w-[56px] opacity-100'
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
        className={`md:hidden fixed top-3 left-4 right-4 z-40 flex items-center justify-between px-4 py-2 rounded-full backdrop-blur-xl border shadow-lg transition-colors duration-200 ${
          isDark
            ? 'bg-zinc-950/75 border-white/10 text-white'
            : 'bg-white/85 border-zinc-200/70 text-zinc-900'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('beranda')}
          className="flex shrink-0 items-center gap-2 text-left"
          title="Class Hub FTIA"
        >
          <div className="h-7 w-7 aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/10">
            <img
              src="/logo-ftia.webp"
              alt="Logo FTIA"
              className="h-full w-full aspect-square rounded-full object-cover"
              width={28}
              height={28}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold tracking-tight leading-none">
              CLASSHUB<span className="text-[var(--accent)]">.</span>
            </span>
            <span
              className={`font-mono-tech rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
                isDark
                  ? 'border-white/15 bg-white/10 text-zinc-300'
                  : 'border-zinc-200 bg-zinc-100 text-zinc-600'
              }`}
            >
              FTIA
            </span>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            className={`spring-press flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
              isDark
                ? 'border-white/15 bg-white/10 text-orange-400'
                : 'border-zinc-200 bg-zinc-100 text-orange-500'
            }`}
          >
            {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            aria-label="Buka Admin Portal"
            className={`spring-press flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition-opacity ${
              activePage === 'admin'
                ? 'bg-[var(--accent)] text-white'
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
        className={`md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ease-in-out ${
          showMobileDock
            ? 'translate-y-0 opacity-100 scale-100'
            : 'translate-y-20 opacity-0 scale-95 pointer-events-none'
        }`}
      >
        <div
          ref={mobileDropdownRef}
          className={`relative flex items-center gap-1 sm:gap-2 px-3 py-2 rounded-full backdrop-blur-2xl border shadow-[0_10px_30px_rgba(0,0,0,0.5)] ${
            isDark
              ? 'bg-zinc-950/90 border-white/15 text-white'
              : 'bg-white/95 border-zinc-200/80 text-zinc-900'
          }`}
        >
          {mobileProdiOpen && (
            <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-[min(17rem,calc(100vw-2rem))] z-50 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-[var(--text)] shadow-2xl transition-all duration-200 origin-bottom">
              {renderProdiDropdownList(activePage === 'prodi' || activePage === 'anggota')}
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
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileProdiOpen((prev) => !prev);
                  }}
                  aria-label={item.label}
                  aria-expanded={mobileProdiOpen}
                  className={`spring-press relative flex min-w-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-2.5 py-1.5 transition-all duration-200 ${
                    isActive
                      ? isDark
                        ? 'bg-white/10 text-orange-400'
                        : 'bg-orange-500/10 text-orange-600'
                      : isDark
                        ? 'text-zinc-400 hover:text-white'
                        : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="text-[10px] font-semibold leading-none">
                    {item.shortLabel}
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="mt-0.5 h-1 w-1 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]"
                    />
                  )}
                </button>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-label={item.label}
                className={`spring-press relative flex min-w-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-2.5 py-1.5 transition-all duration-200 ${
                  isActive
                    ? isDark
                      ? 'bg-white/10 text-orange-400'
                      : 'bg-orange-500/10 text-orange-600'
                    : isDark
                      ? 'text-zinc-400 hover:text-white'
                      : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[10px] font-semibold leading-none">
                  {item.shortLabel}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 h-1 w-1 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]"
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

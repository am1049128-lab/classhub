import { useState, useEffect, useRef } from 'react';
import logoFtia from '../assets/logoftia.jpeg';
import { useTheme } from '../context/ThemeContext';

/* SVG Icons */
function HomeIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function TaskIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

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

export default function Navbar({
  activePage,
  setActivePage,
  selectedProdi,
  setSelectedProdi,
}) {
  const { isDark, toggleTheme } = useTheme();
  const [prodiDropdownOpen, setProdiDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProdiDropdownOpen(false);
      }
    }
    if (prodiDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [prodiDropdownOpen]);

  const handleNavClick = (pageId, prodiName = null) => {
    setActivePage(pageId);
    if (prodiName && setSelectedProdi) {
      setSelectedProdi(prodiName);
    }
    setProdiDropdownOpen(false);
  };

  const navItems = [
    { id: 'beranda', label: 'Beranda', Icon: HomeIcon },
    { id: 'prodi', label: 'Prodi & Anggota', Icon: UsersIcon },
    { id: 'jadwal', label: 'Jadwal', Icon: CalendarIcon },
    { id: 'tugas', label: 'Tugas', Icon: TaskIcon },
    { id: 'menfest', label: 'Menfest', Icon: HeartIcon },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--border)] bg-[var(--card)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Kiri: Brand Editorial Wordmark + Titik Aksen */}
        <button
          type="button"
          onClick={() => handleNavClick('beranda')}
          className="group flex shrink-0 items-center gap-2.5 text-left"
          title="Class Hub FTIA"
        >
          <div className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)]">
            <img
              src={logoFtia}
              alt="Logo FTIA"
              className="h-full w-full object-cover"
              width={36}
              height={36}
            />
          </div>
          <div className="hidden sm:flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[var(--text)] leading-none">
                CLASSHUB<span className="text-[var(--accent)]">.</span>
              </span>
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                FTIA
              </span>
            </div>
            <span className="mt-0.5 text-[10px] font-medium text-[var(--muted)] leading-none">
              Univ. Mitra Bangsa
            </span>
          </div>
        </button>

        {/* Tengah: Nav Links Bersih */}
        <nav className="flex items-center gap-1 sm:gap-1.5">
          {navItems.map((item) => {
            const isActive = activePage === item.id || (item.id === 'prodi' && activePage === 'anggota');

            if (item.id === 'prodi') {
              return (
                <div key={item.id} className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProdiDropdownOpen((prev) => !prev);
                    }}
                    className={`spring-press flex shrink-0 select-none items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 ${isActive
                        ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                        : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]'
                      }`}
                  >
                    <item.Icon />
                    <span className="hidden md:inline">{item.label}</span>
                    <span className="md:hidden">Prodi</span>
                    <span className={`text-[10px] transition-transform duration-200 ${prodiDropdownOpen ? 'rotate-180' : ''}`}>
                      ▾
                    </span>
                  </button>

                  {/* Dropdown Menu 4 Pilihan */}
                  {prodiDropdownOpen && (
                    <div className="animate-dropdown-enter absolute left-0 top-full z-[100] mt-2 w-64 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-[var(--text)]">
                      <div className="font-mono-tech border-b border-[var(--border)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                        Pilih Program Studi
                      </div>
                      <div className="space-y-1 py-1.5">
                        {/* 1. Seluruh Prodi */}
                        <button
                          type="button"
                          onClick={() => handleNavClick('prodi', 'Semua')}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${selectedProdi === 'Semua' && isActive
                              ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                              : 'text-[var(--text)] hover:bg-[var(--surface)]'
                            }`}
                        >
                          <span className="flex items-center gap-2">
                            <AllProdiIcon />
                            <span>Seluruh Prodi</span>
                          </span>
                          <span className="font-mono-tech text-[10px] opacity-70">Semua</span>
                        </button>

                        {/* 2. Prodi Ilmu Komputer */}
                        <button
                          type="button"
                          onClick={() => handleNavClick('prodi', 'Ilmu Komputer')}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${selectedProdi?.toLowerCase() === 'ilmu komputer' && isActive
                              ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                              : 'text-[var(--text)] hover:bg-[var(--surface)]'
                            }`}
                        >
                          <span className="flex items-center gap-2">
                            <ComputerIcon />
                            <span>Prodi Ilmu Komputer</span>
                          </span>
                          <span className="font-mono-tech text-[10px] opacity-70">Lihat</span>
                        </button>

                        {/* 3. Prodi Sistem Informasi */}
                        <button
                          type="button"
                          onClick={() => handleNavClick('prodi', 'Sistem Informasi')}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${selectedProdi?.toLowerCase() === 'sistem informasi' && isActive
                              ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                              : 'text-[var(--text)] hover:bg-[var(--surface)]'
                            }`}
                        >
                          <span className="flex items-center gap-2">
                            <InfoSysIcon />
                            <span>Prodi Sistem Informasi</span>
                          </span>
                          <span className="font-mono-tech text-[10px] opacity-70">Lihat</span>
                        </button>

                        {/* 4. Prodi Aktuaria */}
                        <button
                          type="button"
                          onClick={() => handleNavClick('prodi', 'Aktuaria')}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${selectedProdi?.toLowerCase() === 'aktuaria' && isActive
                              ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                              : 'text-[var(--text)] hover:bg-[var(--surface)]'
                            }`}
                        >
                          <span className="flex items-center gap-2">
                            <ActuarialIcon />
                            <span>Prodi Aktuaria</span>
                          </span>
                          <span className="font-mono-tech text-[10px] opacity-70">Lihat</span>
                        </button>
                      </div>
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
                className={`spring-press flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 ${isActive
                    ? 'bg-[var(--btn-bg)] text-[var(--btn-text)] font-bold'
                    : 'text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]'
                  }`}
              >
                <item.Icon />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Kanan: Toggle Tema Pill (Titik Aksen) + Tombol Mini Admin */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            title={isDark ? 'Ganti ke Warm Paper (Light)' : 'Ganti ke Charcoal (Dark)'}
            className="spring-press flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="hidden md:inline font-mono-tech text-[11px]">
              {isDark ? 'Dark' : 'Paper'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivePage('admin')}
            className={`spring-press flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-opacity sm:px-3.5 ${activePage === 'admin'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--btn-bg)] text-[var(--btn-text)] hover:opacity-90'
              }`}
            title="Buka FTIA Workspace / Admin Portal"
          >
            <ShieldIcon />
            <span className="hidden md:inline">Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
}

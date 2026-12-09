
export default function Footer({ setActivePage }) {
  const quickLinks = [
    { id: "beranda", label: "Beranda" },
    { id: "prodi", label: "Prodi & Anggota" },
    { id: "jadwal", label: "Jadwal Kuliah" },
    { id: "tugas", label: "Tugas" },
    { id: "menfest", label: "Menfest" },
  ];

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-[var(--card)] text-[var(--text)]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          {/* Kiri: Logo + Deskripsi 1 Baris */}
          <div className="max-w-md space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-ftia.webp"
                alt="Logo FTIA"
                className="h-9 w-9 aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/10 object-cover"
                width={36}
                height={36}
              />
              <div>
                <h3 className="text-base font-extrabold tracking-tight text-[var(--text)]">
                  CLASSHUB<span className="text-[var(--accent)]">.</span>{" "}
                  <span className="font-mono-tech text-xs font-semibold text-[var(--muted)]">
                    FTIA
                  </span>
                </h3>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--muted)]">
                  Universitas Mitra Bangsa
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              Portal akademik independen mahasiswa Fakultas Teknologi Informasi
              dan Aktuaria jadwal, tugas, anggota, dan ruang aspirasi dalam satu
              halaman yang bersih.
            </p>
          </div>

          {/* Kanan: Tautan Navigasi Ringkas + Ke atas */}
          <div className="flex flex-col items-start gap-4 md:items-end">
            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {quickLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    setActivePage?.(link.id);
                    scrollToTop();
                  }}
                  className="text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                >
                  {link.label}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={scrollToTop}
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
            >
              Ke atas ↑
            </button>
          </div>
        </div>

        {/* Hairline Copyright */}
        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[var(--border)] pt-5 text-xs text-[var(--muted)] sm:flex-row sm:items-center">
          <p className="font-mono-tech text-[11px]">
            © 2026 ClassHub FTIA UMIBA · Dibuat untuk warga fakultas.
          </p>
          <span className="sticker-note text-base">
            bersatu, berprestasi, bersinar!
          </span>
        </div>
      </div>
    </footer>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { initialProdi } from '../data/dummy';
import { useTheme } from '../context/ThemeContext';
import { getTugasList } from '../lib/supabase';

const isValidDeadline = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T23:59:59`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
};

export default function Tugas({ prodiList = initialProdi, tugasList: initialTugas, tugasLoading, onUpdateTugas }) {
  const { isDark } = useTheme();

  const [tugasList, setTugasList] = useState(Array.isArray(initialTugas) && initialTugas.length > 0 ? initialTugas : []);
  const [loading, setLoading] = useState(false);
  const [isCloud, setIsCloud] = useState(false);
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [filterProdi, setFilterProdi] = useState('Semua');

  // Fetch tugas dari Supabase / localStorage
  const fetchTugas = useCallback(async () => {
    setLoading(true);
    try {
      const { data, isSupabase } = await getTugasList();
      if (Array.isArray(data)) {
        setTugasList(data);
        onUpdateTugas?.(data);
      }
      setIsCloud(isSupabase);
    } catch (err) {
      console.warn('Gagal fetch tugas:', err);
    } finally {
      setLoading(false);
    }
  }, [onUpdateTugas]);

  useEffect(() => {
    if (Array.isArray(initialTugas) && initialTugas.length > 0) {
      setTugasList(initialTugas);
    } else {
      fetchTugas();
    }
  }, [initialTugas, fetchTugas]);

  const filteredTugas = tugasList.filter(t => {
    const matchStatus = filterStatus === 'Semua' || t.status === filterStatus;
    const matchProdi = filterProdi === 'Semua' || t.prodi === filterProdi || t.prodi === 'Semua';
    return matchStatus && matchProdi;
  });

  const countBelum = tugasList.filter(t => t.status === 'Belum').length;
  const countProses = tugasList.filter(t => t.status === 'Proses').length;
  const countSelesai = tugasList.filter(t => t.status === 'Selesai').length;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              TASK MANAGER
            </span>
            <span className="font-mono-tech text-xs text-[var(--muted)]">· Deadline & Penugasan Kuliah</span>
            {isCloud && (
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                ☁️ Cloud
              </span>
            )}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-4xl">
            Daftar Tugas Kuliah<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
            Kelola tugas perkuliahan, praktikum, dan deadline per program studi Fakultas Teknologi Informasi dan Aktuaria.
          </p>
        </div>
      </div>

      {/* Top 3 Summary Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {/* Belum Selesai */}
        <div
          onClick={() => setFilterStatus(filterStatus === 'Belum' ? 'Semua' : 'Belum')}
          className={`cursor-pointer rounded-2xl border p-4 text-center transition-colors sm:p-5 ${
            filterStatus === 'Belum'
              ? 'border-[var(--accent)] bg-[var(--surface)]'
              : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
          }`}
        >
          <p className="font-mono-tech text-2xl font-bold text-[var(--accent)] sm:text-4xl">{countBelum}</p>
          <p className="mt-1 text-xs font-bold text-[var(--text)] sm:text-sm">📌 Belum</p>
          <span className="mt-1 block text-[10px] text-[var(--muted)]">Harus dikerjakan</span>
        </div>

        {/* Sedang Proses */}
        <div
          onClick={() => setFilterStatus(filterStatus === 'Proses' ? 'Semua' : 'Proses')}
          className={`spring-press cursor-pointer rounded-2xl border p-4 text-center transition-colors sm:p-5 ${
            filterStatus === 'Proses'
              ? 'border-[var(--accent)] bg-[var(--surface)]'
              : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
          }`}
        >
          <p className="font-mono-tech text-2xl font-bold text-[var(--text)] sm:text-4xl">{countProses}</p>
          <p className="mt-1 text-xs font-bold text-[var(--text)] sm:text-sm">⏳ Proses</p>
          <span className="mt-1 block text-[10px] text-[var(--muted)]">Sedang berlangsung</span>
        </div>

        {/* Sudah Selesai */}
        <div
          onClick={() => setFilterStatus(filterStatus === 'Selesai' ? 'Semua' : 'Selesai')}
          className={`spring-press cursor-pointer rounded-2xl border p-4 text-center transition-colors sm:p-5 ${
            filterStatus === 'Selesai'
              ? 'border-[var(--accent)] bg-[var(--surface)]'
              : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
          }`}
        >
          <p className="font-mono-tech text-2xl font-bold text-[var(--muted)] sm:text-4xl">{countSelesai}</p>
          <p className="mt-1 text-xs font-bold text-[var(--text)] sm:text-sm">✅ Selesai</p>
          <span className="mt-1 block text-[10px] text-[var(--muted)]">Telah dikumpulkan</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="editorial-card p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          {/* Status Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {['Semua', 'Belum', 'Proses', 'Selesai'].map(st => {
              const isActive = filterStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`spring-press shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>

          {/* Prodi Select */}
          <div className="flex w-full items-center gap-2 text-xs sm:w-auto">
            <span className="font-mono-tech shrink-0 text-[11px] font-semibold text-[var(--muted)]">Filter Prodi:</span>
            <select
              value={filterProdi}
              onChange={e => setFilterProdi(e.target.value)}
              className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] outline-none transition-colors focus:border-[var(--muted)] sm:w-auto"
            >
              <option value="Semua">Semua Program Studi</option>
              {prodiList.map(p => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {(loading || tugasLoading) && (
        <div className="editorial-card space-y-3 py-16 text-center text-[var(--muted)]">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
          <p className="text-xs font-semibold text-[var(--text)]">Memuat daftar tugas...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && !tugasLoading && filteredTugas.length === 0 && (
        <div className="editorial-card p-12 text-center text-[var(--muted)]">
          <span className="mb-3 block text-5xl">🎉</span>
          <p className="text-base font-bold text-[var(--text)]">Tidak ada tugas dengan kriteria ini!</p>
          <p className="mt-1 text-xs">
            Semua tugas sudah diselesaikan atau belum ada penugasan baru pada kategori ini.
          </p>
        </div>
      )}

      {/* Task Cards Grid */}
      {!loading && !tugasLoading && filteredTugas.length > 0 && (
        <div key={`${filterStatus}-${filterProdi}`} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTugas.map((t, index) => {
            const deadlineValue = String(t.deadline || '');
            const isValidDate = isValidDeadline(deadlineValue)
              || (deadlineValue.includes('T') && Number.isFinite(new Date(deadlineValue).getTime()));
            const deadlineDate = isValidDate
              ? new Date(deadlineValue + (deadlineValue.includes('T') ? '' : 'T23:59:59'))
              : null;
            const timestamp = deadlineDate?.getTime();
            const diffDays = isValidDate ? Math.ceil((timestamp - Date.now()) / 86400000) : null;
            const isExpired = isValidDate && diffDays < 0 && t.status !== 'Selesai';
            const isUrgent = isValidDate && !isExpired && diffDays <= 1 && t.status !== 'Selesai';

            return (
              <div
                key={t.id}
                style={{ '--stagger-index': Math.min(index, 8) }}
                className={`animate-card-stagger flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isUrgent
                    ? 'border-[var(--accent)] bg-[var(--surface)]'
                    : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="font-mono-tech max-w-[160px] truncate rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                      {t.prodi || 'Semua Prodi'}
                    </span>
                    <span
                      className={`font-mono-tech rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        t.status === 'Selesai'
                          ? 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]'
                          : t.status === 'Proses'
                            ? 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                            : 'border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]'
                      }`}
                    >
                      {t.status || 'Belum'}
                    </span>
                  </div>

                  <p className="font-mono-tech mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {t.mapel}
                  </p>
                  <h3 className="text-base font-extrabold leading-snug text-[var(--text)]">
                    {t.judul}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--muted)]">
                    {t.deskripsi}
                  </p>

                  {t.guru && (
                    <p className="mt-2 text-[11px] text-[var(--muted)]">👨‍🏫 {t.guru}</p>
                  )}
                </div>

                {/* Deadline & Status Footer */}
                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span>⏰</span>
                    <span
                      className={`font-mono-tech text-[11px] font-semibold ${
                        isExpired || isUrgent
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      {isValidDate
                        ? deadlineDate.toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Format tanggal tidak valid'}
                      {isValidDate && (
                        <span>
                          {isExpired
                            ? ' (Lewat)'
                            : isUrgent
                              ? ' (Besok!)'
                              : ` (${Math.max(0, diffDays)} hari lagi)`}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

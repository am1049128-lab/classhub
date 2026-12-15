import { useState, useEffect, useRef } from 'react';
import { initialProdi } from '../data/dummy';
import { getJadwalList } from '../lib/supabase';
import { matchesJadwalProdi, getJadwalClassBadge } from '../utils/jadwalFilter';

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getWibClockInfo(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const pick = (type) => parts.find((part) => part.type === type)?.value || '';
    const weekdayRaw = pick('weekday').trim().toLowerCase();
    const matchedDay = DAY_NAMES_ID.find((d) => d.toLowerCase() === weekdayRaw);
    const hour = Number(pick('hour'));
    const minute = Number(pick('minute'));
    if (matchedDay && Number.isFinite(hour) && Number.isFinite(minute)) {
      return { dayName: matchedDay, minutes: hour * 60 + minute };
    }
  } catch {
    // Fallback ke waktu lokal bila Intl timeZone tidak tersedia.
  }
  return {
    dayName: DAY_NAMES_ID[date.getDay()] || 'Senin',
    minutes: date.getHours() * 60 + date.getMinutes(),
  };
}

function parseJamRange(jam) {
  if (typeof jam !== 'string') return null;
  const normalized = jam.replace(/[–—−]/g, '-').replace(/\s+/g, '');
  const tokens = normalized.match(/\d{1,2}[.:]\d{2}/g);
  if (!tokens || tokens.length < 2) return null;

  const toMinutes = (token) => {
    const [hours, minutes] = token.split(/[.:]/).map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  };

  const start = toMinutes(tokens[0]);
  const end = toMinutes(tokens[1]);
  if (start === null || end === null) return null;
  return { start, end: end <= start ? end + 1440 : end };
}

function isClassActiveNow(hari, jam) {
  const { dayName, minutes } = getWibClockInfo();
  if (dayName !== hari) return false;
  const range = parseJamRange(jam);
  if (!range) return false;
  if (range.end > 1440) {
    return minutes >= range.start || minutes < range.end - 1440;
  }
  return minutes >= range.start && minutes < range.end;
}

function normalizeHariValue(value) {
  const clean = String(value || '').trim().toLowerCase();
  const map = {
    senin: 'Senin',
    monday: 'Senin',
    selasa: 'Selasa',
    tuesday: 'Selasa',
    rabu: 'Rabu',
    wednesday: 'Rabu',
    kamis: 'Kamis',
    thursday: 'Kamis',
    jumat: 'Jumat',
    friday: 'Jumat',
    sabtu: 'Sabtu',
    saturday: 'Sabtu',
    minggu: 'Minggu',
    ahad: 'Minggu',
    sunday: 'Minggu',
  };
  return map[clean] || String(value || '').trim();
}

export default function Jadwal({ prodiList = initialProdi, jadwalList, onUpdateJadwal }) {
  const todayName = getWibClockInfo().dayName;
  const hariToday = HARI.includes(todayName) ? todayName : 'Senin';
  const [activeHari, setActiveHari] = useState(hariToday);
  const [filterProdi, setFilterProdi] = useState('Semua');
  const [fetchedJadwal, setFetchedJadwal] = useState(null);
  const [loading, setLoading] = useState(
    () => !(Array.isArray(jadwalList) && jadwalList.length > 0),
  );
  const [fetchError, setFetchError] = useState('');
  const [isCloud, setIsCloud] = useState(false);
  const [, setClockTick] = useState(0);
  const hasFetchedRef = useRef(false);

  const jadwalFlat =
    typeof onUpdateJadwal === 'function'
      ? Array.isArray(jadwalList)
        ? jadwalList
        : []
      : Array.isArray(fetchedJadwal)
        ? fetchedJadwal
        : Array.isArray(jadwalList)
          ? jadwalList
          : [];

  useEffect(() => {
    const timer = setInterval(() => setClockTick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const reloadJadwal = () => {
    setLoading(true);
    setFetchError('');
    getJadwalList()
      .then(({ data, isSupabase }) => {
        if (Array.isArray(data)) {
          setFetchedJadwal(data);
          onUpdateJadwal?.(data);
        }
        setIsCloud(isSupabase);
      })
      .catch((err) => {
        console.warn('Gagal fetch jadwal:', err);
        setFetchError(err?.message || 'Gagal memuat jadwal dari server.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    if (hasFetchedRef.current) return undefined;
    hasFetchedRef.current = true;
    let isMounted = true;

    getJadwalList()
      .then(({ data, isSupabase }) => {
        if (!isMounted) return;
        if (Array.isArray(data)) {
          setFetchedJadwal(data);
          onUpdateJadwal?.(data);
        }
        setIsCloud(isSupabase);
      })
      .catch((err) => {
        console.warn('Gagal fetch jadwal:', err);
        if (isMounted) setFetchError(err?.message || 'Gagal memuat jadwal dari server.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [onUpdateJadwal]);

  const activeFilterProdi =
    filterProdi === 'Semua' ||
    prodiList.some(p => String(p).trim().toLowerCase() === filterProdi.trim().toLowerCase())
      ? filterProdi
      : 'Semua';

  const listJadwal = jadwalFlat
    .filter(item => normalizeHariValue(item.hari) === activeHari && matchesJadwalProdi(item.prodi, activeFilterProdi))
    .sort((a, b) => {
      const aStart = parseJamRange(a.jam)?.start ?? Number.POSITIVE_INFINITY;
      const bStart = parseJamRange(b.jam)?.start ?? Number.POSITIVE_INFINITY;
      return aStart - bStart;
    });

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              AKADEMIK & PERKULIAHAN
            </span>
            <span className="font-mono-tech text-xs text-[var(--muted)]">· Semester Ganjil 2026/2027</span>
            {isCloud && (
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                ☁️ Cloud
              </span>
            )}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-4xl">
            Jadwal Kuliah<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
            Jadwal perkuliahan mingguan per program studi, ruangan kelas, dan laboratorium Fakultas Teknologi Informasi dan Aktuaria.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="editorial-card p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Day Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            {HARI.map(hari => {
              const isActive = activeHari === hari;
              const isToday = hari === todayName;
              return (
                <button
                  key={hari}
                  type="button"
                  onClick={() => setActiveHari(hari)}
                  className={`spring-press flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <span>{hari}</span>
                  {isToday && (
                    <span
                      className="h-2 w-2 rounded-full bg-[var(--accent)]"
                      title="Hari Ini"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Prodi Filter Dropdown */}
          <div className="flex w-full items-center gap-2 text-xs lg:w-auto">
            <label htmlFor="jadwal-prodi-filter" className="font-mono-tech shrink-0 text-[11px] font-semibold text-[var(--muted)]">
              Filter Prodi:
            </label>
            <select
              id="jadwal-prodi-filter"
              value={activeFilterProdi}
              onChange={e => setFilterProdi(e.target.value)}
              className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] outline-none transition-colors focus:border-[var(--muted)] lg:w-auto"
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

      {/* Main Content Layout */}
      {fetchError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={reloadJadwal}
            className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-700"
          >
            Coba lagi
          </button>
        </div>
      )}
      {loading ? (
        <div className="editorial-card space-y-3 py-16 text-center text-[var(--muted)]">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
          <p className="text-xs font-semibold text-[var(--text)]">Memuat jadwal kuliah...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Sesi Perkuliahan */}
          <section className="editorial-card space-y-4 p-5 sm:p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
              <div>
                <h2 className="text-base font-extrabold text-[var(--text)] sm:text-lg">
                  📚 Mata Kuliah Hari {activeHari}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Daftar sesi perkuliahan aktif untuk hari {activeHari}
                </p>
              </div>
              <span className="font-mono-tech shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[var(--text)]">
                {listJadwal.length} Sesi
              </span>
            </div>

            {listJadwal.length === 0 ? (
              <div className="py-14 text-center text-[var(--muted)]">
                <span className="mb-2 block text-4xl">🏖️</span>
                <p className="font-bold text-[var(--text)]">Tidak ada jadwal kuliah</p>
                <p className="mt-1 text-xs">
                  Tidak ada perkuliahan pada hari {activeHari} untuk kriteria ini.
                </p>
              </div>
            ) : (
              <div key={`${activeHari}-${filterProdi}`} className="space-y-3">
                {listJadwal.map((item, index) => {
                  const isOngoing = isClassActiveNow(item.hari, item.jam);
                  const badge = getJadwalClassBadge(item);
                  return (
                    <article
                      key={item.id}
                      style={{ '--stagger-index': Math.min(index, 8) }}
                      className={`animate-card-stagger group relative flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center ${
                        isOngoing
                          ? 'border-[var(--accent)] bg-[var(--surface)]'
                          : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {/* Left: Room Box + Details */}
                      <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                        <div className="flex h-[52px] min-w-[76px] shrink-0 flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 text-center">
                          <span className="font-mono-tech text-[9px] font-bold uppercase tracking-wider text-[var(--muted)]">
                            RUANG
                          </span>
                          <span className="font-mono-tech max-w-[140px] truncate text-xs font-bold text-[var(--text)]">
                            {item.ruangan || 'LAB'}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-mono-tech rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                            {isOngoing && (
                              <span className="font-mono-tech inline-flex items-center gap-1 rounded-full bg-[var(--accent-badge-bg)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                                BERLANGSUNG
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-bold text-[var(--text)] sm:text-base">
                            {item.mapel}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                            {item.guru && (
                              <span>👨‍🏫 {item.guru}</span>
                            )}
                            {item.ruangan && (
                              <span>· 📍 {item.ruangan}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Time Capsule */}
                      <div className="shrink-0 self-start sm:self-center">
                        <span
                          className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                            isOngoing
                              ? 'border-[var(--accent)] bg-[var(--card)] text-[var(--accent)]'
                              : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)]'
                          }`}
                        >
                          <span>⏰</span>
                          <span>{item.jam}</span>
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Catatan Akademik & Info */}
          <aside className="space-y-4">
            <div className="editorial-card space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-base">
                    💡
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text)]">Catatan Akademik</h3>
                    <p className="text-[11px] text-[var(--muted)]">Ketentuan Kehadiran</p>
                  </div>
                </div>
                <span className="sticker-note text-base">ingat ya!</span>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--text)]">
                <p>
                  • <strong>Ketepatan Waktu:</strong> Mahasiswa diwajibkan hadir di ruang kuliah atau lab minimal 10 menit sebelum sesi dimulai.
                </p>
                <p>
                  • <strong>Batas Presensi:</strong> Presensi kehadiran minimal <strong>75%</strong> merupakan syarat mutlak untuk dapat mengikuti Ujian Akhir Semester (UAS).
                </p>
                <p>
                  • <strong>Praktikum Lab:</strong> Sesi praktikum di Laboratorium Komputer wajib mengenakan pakaian rapi, bersepatu, dan membawa KTM.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center">
                <p className="text-[11px] text-[var(--muted)]">
                  Perlu penyesuaian jadwal? Hubungi Ketua Kelas atau admin jurusan.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

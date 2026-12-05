import { useState, useEffect } from 'react';
import { classInfo as defaultClassInfo, galeri as defaultGaleri, defaultStruktur, initialProdi } from '../data/dummy';
import logoFtia from '../assets/logoftia.jpeg';
import { safeGet, safeSet } from '../utils/storage';
import {
  getWIBTodayParts,
  getWIBTodayKey,
  parseBirthdayMonthDay,
  isBirthdayToday,
  formatBirthdayIndo,
} from '../utils/birthday';
import JadwalHariIniLive from '../components/JadwalHariIniLive';
import { getPengumumanList } from '../lib/supabase';

const ANNOUNCEMENT_PAGE_SIZE = 3;

function getActivityTimestamp(item, activityType) {
  const candidates =
    activityType === 'menfest'
      ? [item.created_at]
      : [item.created_at, item.createdAt, item.updated_at];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const time = typeof candidate === 'number' ? candidate : new Date(candidate).getTime();
    if (Number.isFinite(time)) return time;
  }

  return Date.now();
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function AnimatedCounter({ value, duration = 1200 }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const target = Math.max(0, Number(value) || 0);
    const start = performance.now();
    let frameId;
    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));
      if (progress < 1) frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  return <>{displayValue.toLocaleString('id-ID')}</>;
}

function CountdownCard({ tugas }) {
  const [timeLeft, setTimeLeft] = useState({});
  useEffect(() => {
    const update = () => {
      const value = String(tugas.deadline || '');
      const deadline = new Date(value + (value.includes('T') ? '' : 'T23:59:59'));
      const timestamp = deadline.getTime();
      if (!Number.isFinite(timestamp)) return setTimeLeft({ invalid: true });
      const diff = timestamp - Date.now();
      if (diff <= 0) return setTimeLeft({ expired: true });
      const totalMinutes = Math.floor(diff / 60000);
      setTimeLeft({
        hari: Math.floor(totalMinutes / 1440),
        jam: Math.floor((totalMinutes % 1440) / 60),
        menit: totalMinutes % 60,
      });
    };
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [tugas.deadline]);

  const isUrgent = !timeLeft.invalid && !timeLeft.expired && timeLeft.hari <= 1;

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        isUrgent
          ? 'border-[var(--accent)] bg-[var(--surface)]'
          : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
      }`}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {tugas.mapel}
          </span>
          <p className="mt-0.5 truncate text-sm font-bold text-[var(--text)]">{tugas.judul}</p>
          <span className="font-mono-tech mt-1 inline-block rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
            {tugas.prodi || 'Semua Prodi'}
          </span>
        </div>
        <span
          className={`font-mono-tech shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
            isUrgent
              ? 'border-[var(--accent)] bg-[var(--card)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
          }`}
        >
          {tugas.diffDays === 0 ? 'Hari ini!' : tugas.diffDays === 1 ? 'Besok!' : `${tugas.diffDays} hari lagi`}
        </span>
      </div>

      {timeLeft.invalid ? (
        <p className="font-mono-tech text-xs font-semibold text-[var(--accent)]">Format deadline tidak valid</p>
      ) : timeLeft.expired ? (
        <p className="font-mono-tech text-xs font-semibold text-[var(--accent)]">Deadline terlewat</p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          {[
            ['Hari', timeLeft.hari],
            ['Jam', timeLeft.jam],
            ['Menit', timeLeft.menit],
          ].map(([label, val]) => (
            <div
              key={label}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 text-center"
            >
              <p className="font-mono-tech text-base font-bold text-[var(--text)]">{val}</p>
              <p className="font-mono-tech text-[9px] font-medium uppercase tracking-wider text-[var(--muted)]">
                {label}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AnnouncementItem({ activity }) {
  const isPengumuman = activity.activityType === 'pengumuman';
  const isTask = activity.activityType === 'tugas';
  const deadlineValue = String(activity.deadline || '');
  const deadline = new Date(deadlineValue + (deadlineValue.includes('T') ? '' : 'T00:00:00'));
  const activityText = isPengumuman
    ? `${activity.judul}${activity.kategori && activity.kategori !== 'Umum' ? ` (${activity.kategori})` : ''}`
    : isTask
      ? `Tugas Baru: ${activity.judul} (${activity.mapel}) — Deadline ${Number.isFinite(deadline.getTime()) ? deadline.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'tidak tersedia'}`
      : `Menfest Baru dari ${activity.sender || 'Anonim'} untuk ${activity.to_who || 'Semua Orang'}`;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--muted)]">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-base">{isPengumuman ? '📣' : isTask ? '📝' : '💌'}</span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              {isPengumuman ? 'PENGUMUMAN' : isTask ? 'TUGAS' : 'MENFEST'}
            </span>
          </div>
          <h3 className="text-sm font-bold leading-snug text-[var(--text)]">{activityText}</h3>
          {isPengumuman && activity.isi && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">{activity.isi}</p>
          )}
          <p className="font-mono-tech mt-2 text-[10px] font-medium text-[var(--muted)]">
            {new Date(activity.activityTimestamp).toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            {isPengumuman && activity.penulis ? ` · ${activity.penulis}` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}

const MENFEST_COLOR_HEX = {
  violet: '#7C3AED',
  'electric-blue': '#2563EB',
  cyan: '#0891B2',
  emerald: '#059669',
  lime: '#65A30D',
  amber: '#D97706',
  orange: '#D94E28',
  rose: '#E11D48',
  magenta: '#DB2777',
  lavender: '#4F46E5',
  purple: '#9333EA',
  blue: '#2563EB',
};

function getTopMenfest(menfestList, sinceTime) {
  if (!Array.isArray(menfestList)) return null;
  const popular = menfestList
    .map(menfest => ({ ...menfest, likes: Number(menfest.likes) || 0, createdAtTime: new Date(menfest.created_at).getTime() }))
    .filter(menfest => menfest.likes > 0 && Number.isFinite(menfest.createdAtTime) && menfest.createdAtTime >= sinceTime)
    .sort((a, b) => b.likes - a.likes || b.createdAtTime - a.createdAtTime);
  return popular[0] || null;
}

function MenfestOfTheWeekCard({ menfest, onOpen }) {
  const accent = MENFEST_COLOR_HEX[menfest.color] || '#D94E28';

  return (
    <div
      className="flex flex-1 flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
      style={{ borderLeft: `4px solid ${accent}` }}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
            👑 Menfest of the Week
          </span>
          <span className="font-mono-tech text-[10px] text-[var(--muted)]">
            {new Date(menfest.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-0.5 font-bold text-[var(--text)]">
            Kepada: {menfest.to_who || 'Semua Orang'}
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-0.5 font-medium text-[var(--muted)]">
            Dari: {menfest.sender || 'Anonim'}
          </span>
        </div>

        <blockquote
          className="border-l-2 pl-3 text-sm font-medium leading-relaxed text-[var(--text)]"
          style={{ borderLeftColor: accent }}
        >
          &ldquo;{menfest.message}&rdquo;
        </blockquote>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
          ❤️ {menfest.likes} suka
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="editorial-btn-primary px-4 py-2 text-xs"
        >
          Buka Menfest →
        </button>
      </div>
    </div>
  );
}

function BirthdayWidget({ siswaList = [] }) {
  const today = getWIBTodayParts();
  const todayStr = getWIBTodayKey();

  const birthdays = siswaList
    .map(s => ({ member: s, parsed: parseBirthdayMonthDay(s?.birthday) }))
    .filter(entry => entry.parsed && entry.parsed.month === today.month)
    .sort((a, b) => {
      const keyA = `${String(a.parsed.month).padStart(2, '0')}-${String(a.parsed.day).padStart(2, '0')}`;
      const keyB = `${String(b.parsed.month).padStart(2, '0')}-${String(b.parsed.day).padStart(2, '0')}`;
      const todayA = keyA === todayStr ? 0 : 1;
      const todayB = keyB === todayStr ? 0 : 1;
      return todayA - todayB || keyA.localeCompare(keyB);
    });

  const todayCount = birthdays.filter(entry => {
    const key = `${String(entry.parsed.month).padStart(2, '0')}-${String(entry.parsed.day).padStart(2, '0')}`;
    return key === todayStr;
  }).length;

  return (
    <div className="space-y-2.5">
      {todayCount > 0 && (
        <p className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-center text-xs font-bold text-[var(--accent)]">
          🎉 {todayCount} anggota berulang tahun hari ini!
        </p>
      )}
      {birthdays.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--muted)]">Tidak ada ulang tahun di bulan ini 🎉</p>
      ) : birthdays.map(({ member: s }) => {
        const isToday = isBirthdayToday(s.birthday);
        return (
          <div
            key={s.id}
            className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
              isToday
                ? 'border-[var(--accent)] bg-[var(--surface)]'
                : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]'
            }`}
          >
            <img
              src={s.photo}
              alt={s.name}
              className={`h-10 w-10 shrink-0 rounded-xl border object-cover bg-[var(--surface)] ${
                isToday ? 'border-[var(--accent)]' : 'border-[var(--border)]'
              }`}
              width={40}
              height={40}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[var(--text)]">{s.name}</p>
              <p className="truncate text-[11px] text-[var(--muted)]">{s.prodi}</p>
            </div>
            <div className="shrink-0 text-right">
              {isToday ? (
                <span className="font-mono-tech inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  🎂 HARI INI
                </span>
              ) : (
                <span className="font-mono-tech text-[10px] font-semibold text-[var(--muted)]">
                  {formatBirthdayIndo(s.birthday)}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Beranda({
  setActivePage,
  selectedProdi = 'Semua',
  setSelectedProdi,
  anggotaList = [],
  prodiList = initialProdi,
  classInfo = defaultClassInfo,
  tugasList = [],
  tugasLoading = false,
  menfestList = [],
  jadwalList = []
}) {
  const [galeri, setGaleri] = useState(defaultGaleri);
  const [struktur, setStruktur] = useState(defaultStruktur);
  const [showPengumumanModal, setShowPengumumanModal] = useState(false);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [pengumumanList, setPengumumanList] = useState([]);
  const [previewMemberIdx, setPreviewMemberIdx] = useState(0);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoTime = sevenDaysAgo.getTime();
  const sourceTugas = Array.isArray(tugasList) ? tugasList : [];

  useEffect(() => {
    if (!showPengumumanModal) return undefined;
    const handleEscape = (event) => {
      if (event.key === 'Escape') setShowPengumumanModal(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showPengumumanModal]);

  useEffect(() => {
    const loadGaleri = () => {
      const saved = safeGet('classhub_galeri_data');
      if (!Array.isArray(saved)) {
        safeSet('classhub_galeri_data', defaultGaleri);
        setGaleri(defaultGaleri);
        return;
      }
      setGaleri(saved);
    };

    loadGaleri();
    window.addEventListener('storage', loadGaleri);
    window.addEventListener('classhub:galeri-updated', loadGaleri);
    return () => {
      window.removeEventListener('storage', loadGaleri);
      window.removeEventListener('classhub:galeri-updated', loadGaleri);
    };
  }, []);

  useEffect(() => {
    const loadStruktur = () => {
      const saved = safeGet('classhub_struktur_data', null);
      if (!Array.isArray(saved)) {
        safeSet('classhub_struktur_data', defaultStruktur);
        setStruktur(defaultStruktur);
        return;
      }
      const savedById = new Map(saved.map(item => [item?.id, item]));
      setStruktur(defaultStruktur.map(defaultItem => ({
        ...defaultItem,
        ...(savedById.get(defaultItem.id) || {}),
        id: defaultItem.id,
        level: defaultItem.level,
      })));
    };

    loadStruktur();
    window.addEventListener('storage', loadStruktur);
    window.addEventListener('classhub:struktur-updated', loadStruktur);
    return () => {
      window.removeEventListener('storage', loadStruktur);
      window.removeEventListener('classhub:struktur-updated', loadStruktur);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadPengumuman = () => {
      getPengumumanList()
        .then(result => {
          if (isMounted) setPengumumanList(Array.isArray(result?.data) ? result.data : []);
        })
        .catch(error => {
          console.warn('Pengumuman gagal dimuat di Beranda:', error);
        });
    };

    loadPengumuman();
    window.addEventListener('storage', loadPengumuman);
    window.addEventListener('classhub:pengumuman-updated', loadPengumuman);
    return () => {
      isMounted = false;
      window.removeEventListener('storage', loadPengumuman);
      window.removeEventListener('classhub:pengumuman-updated', loadPengumuman);
    };
  }, []);

  const liveActivities = [
    ...pengumumanList
      .map(pengumuman => ({
        ...pengumuman,
        activityType: 'pengumuman',
        activityTimestamp: getActivityTimestamp(pengumuman, 'pengumuman'),
      }))
      .filter(pengumuman => pengumuman.activityTimestamp >= sevenDaysAgoTime),
    ...sourceTugas
      .map((tugas) => ({
        ...tugas,
        activityType: 'tugas',
        activityTimestamp: getActivityTimestamp(tugas, 'tugas'),
      }))
      .filter((tugas) => Number.isFinite(tugas.activityTimestamp) && tugas.activityTimestamp >= sevenDaysAgoTime),
    ...menfestList
      .map((menfest) => ({
        ...menfest,
        activityType: 'menfest',
        activityTimestamp: getActivityTimestamp(menfest, 'menfest'),
      }))
      .filter((menfest) => Number.isFinite(menfest.activityTimestamp) && menfest.activityTimestamp >= sevenDaysAgoTime),
  ].sort((a, b) => b.activityTimestamp - a.activityTimestamp);

  const visibleActivities = showPengumumanModal
    ? liveActivities
    : liveActivities.slice(0, ANNOUNCEMENT_PAGE_SIZE);
  const remainingActivities = liveActivities.length - visibleActivities.length;

  const activeTugas = sourceTugas.filter((t) => t.status !== 'Selesai' && t.status !== 'selesai');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const urgentTasks = activeTugas
    .map((t) => {
      const value = String(t.deadline || '');
      const deadline = new Date(value + (value.includes('T') ? '' : 'T23:59:59'));
      const deadlineTime = deadline.getTime();
      if (!Number.isFinite(deadlineTime)) return null;
      const deadlineDateOnly = new Date(deadline);
      deadlineDateOnly.setHours(0, 0, 0, 0);
      const diffDays = Math.round((deadlineDateOnly.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return { ...t, deadlineTime, diffDays };
    })
    .filter((t) => t && t.diffDays >= 0 && t.diffDays <= 2)
    .sort((a, b) => a.deadlineTime - b.deadlineTime);

  const displayedUrgentTasks = urgentTasks.slice(0, 3);
  const topMenfest = getTopMenfest(menfestList, sevenDaysAgoTime);
  const remainingCount = urgentTasks.length - 3;

  const thisMonthWib = getWIBTodayParts().month;
  const birthdayCount = anggotaList.filter((s) => {
    const parsed = parseBirthdayMonthDay(s?.birthday);
    return Boolean(parsed) && parsed.month === thisMonthWib;
  }).length;

  const handleShuffleMember = () => {
    if (anggotaList.length === 0) return;
    const randomIdx = Math.floor(Math.random() * anggotaList.length);
    setPreviewMemberIdx(randomIdx);
    setSelectedStudentDetail(anggotaList[randomIdx]);
  };

  const previewMember = anggotaList.length > 0 ? anggotaList[previewMemberIdx % anggotaList.length] : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 space-y-12">
      {/* 1. HERO SECTION EDITORIAL (design.md Section 5.2) */}
      <section className="space-y-6">
        <div className="space-y-4">
          {/* Eyebrow Pill with Accent Dot */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              UNIVERSITAS MITRA BANGSA · FTIA
            </span>
          </div>

          {/* Headline ExtraBold + Subtitle */}
          <div className="space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight leading-[1.08] text-[var(--text)] sm:text-5xl">
              {getTimeGreeting()}, Warga FTIA<span className="text-[var(--accent)]">.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              {classInfo.name} — {classInfo.motto}. Semua jadwal kuliah, tugas, direktori mahasiswa per prodi, dan menfest dalam satu tempat yang bersih dan jujur.
            </p>
          </div>

          {/* CTA Group + Sticker Note */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setSelectedProdi?.('Semua');
                setActivePage('prodi');
              }}
              className="editorial-btn-primary px-6 py-3 text-sm"
            >
              Jelajahi Prodi & Anggota →
            </button>
            <button
              type="button"
              onClick={() => setActivePage('jadwal')}
              className="editorial-btn-secondary px-5 py-3 text-sm"
            >
              Cek Jadwal Kuliah
            </button>
            <span className="sticker-note text-xl pl-1">
              ← lengkap, real-time!
            </span>
          </div>

          {/* Inline Monospace Metadata */}
          <p className="font-mono-tech text-xs text-[var(--muted)]">
            TA {classInfo.academicYear} · {prodiList.length} Program Studi · {anggotaList.length} Mahasiswa · {activeTugas.length} Tugas Aktif
          </p>
        </div>

        {/* Dual Preview Frames [A] & [B] */}
        <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
          {/* Frame [A]: Identitas Fakultas */}
          <div className="editorial-card editorial-card-hover flex flex-col justify-between p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-mono-tech text-[11px] font-bold text-[var(--accent)]">[A] IDENTITAS KAMPUS</span>
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                Semester Ganjil Aktif
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                <img
                  src={logoFtia}
                  alt="Logo FTIA"
                  className="h-full w-full object-cover"
                  width={56}
                  height={56}
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-bold text-[var(--text)] sm:text-base">
                  Fakultas Teknologi Informasi & Aktuaria
                </h2>
                <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                  Ilmu Komputer · Sistem Informasi · Aktuaria
                </p>
              </div>
            </div>
          </div>

          {/* Frame [B]: Simulasi Interaktif Profil Acak */}
          <div className="editorial-card editorial-card-hover flex flex-col justify-between p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-mono-tech text-[11px] font-bold text-[var(--accent)]">[B] PROFIL ACAK MAHASISWA</span>
              <button
                type="button"
                onClick={() => {
                  if (anggotaList.length > 0) {
                    setPreviewMemberIdx((prev) => (prev + 1) % anggotaList.length);
                  }
                }}
                className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
              >
                Acak ↻
              </button>
            </div>
            {previewMember ? (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedStudentDetail(previewMember)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <img
                    src={previewMember.photo}
                    alt={previewMember.name}
                    className="h-14 w-14 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] object-cover"
                    width={56}
                    height={56}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-[var(--text)]">{previewMember.name}</h3>
                    <p className="truncate text-xs text-[var(--muted)]">
                      {previewMember.prodi} · &ldquo;{previewMember.nickname || previewMember.name.split(' ')[0]}&rdquo;
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentDetail(previewMember)}
                  className="font-mono-tech shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--muted)]"
                >
                  Detail →
                </button>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">Belum ada data mahasiswa.</p>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 01: LIVE JADWAL KULIAH HARI INI */}
      <section className="space-y-4 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">01</span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Jadwal Kuliah Hari Ini
            </h2>
          </div>
          <span className="sticker-note text-lg">update otomatis sesuai jam WIB!</span>
        </div>

        <JadwalHariIniLive
          jadwalList={jadwalList}
          selectedProdi={selectedProdi}
          setSelectedProdi={setSelectedProdi}
          setActivePage={setActivePage}
        />
      </section>

      {/* SECTION 02: RINGKASAN ANGKA & PINTASAN CEPAT */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">02</span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Ringkasan & Pintasan Fakultas
            </h2>
          </div>
          <span className="font-mono-tech text-xs text-[var(--muted)]">Statistik langsung</span>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            {
              num: '01',
              label: 'Total Mahasiswa',
              value: anggotaList.length,
              highlight: false,
              action: () => {
                setSelectedProdi?.('Semua');
                setActivePage('prodi');
              },
            },
            {
              num: '02',
              label: 'Program Studi',
              value: prodiList.length,
              highlight: false,
              action: () => {
                setSelectedProdi?.('Semua');
                setActivePage('prodi');
              },
            },
            {
              num: '03',
              label: 'Tugas Belum Selesai',
              value: activeTugas.length,
              highlight: activeTugas.length > 0,
              action: () => setActivePage('tugas'),
            },
            {
              num: '04',
              label: 'Ulang Tahun Bulan Ini',
              value: birthdayCount,
              highlight: false,
              action: () => setActivePage('prodi'),
            },
          ].map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={stat.action}
              className="group spring-press editorial-card editorial-card-hover flex min-h-[112px] flex-col justify-between p-4 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[11px] font-bold text-[var(--accent)]">
                  {stat.num}
                </span>
                <span className="font-mono-tech text-xs text-[var(--muted)] transition-transform duration-150 group-hover:translate-x-0.5">→</span>
              </div>
              <div>
                <div
                  className={`font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl ${
                    stat.highlight ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                  }`}
                >
                  <AnimatedCounter value={stat.value} />
                </div>
                <div className="mt-1 truncate text-xs font-medium text-[var(--muted)]">
                  {stat.label}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Pill Cloud Pintasan Cepat */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              setSelectedProdi?.('Semua');
              setActivePage('prodi');
            }}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            👥 Direktori Prodi & Anggota
          </button>
          <button
            type="button"
            onClick={() => setActivePage('jadwal')}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            📅 Cek Jadwal Kuliah
          </button>
          <button
            type="button"
            onClick={() => setActivePage('tugas')}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            📝 Daftar Tugas ({activeTugas.length})
          </button>
          <button
            type="button"
            onClick={() => setActivePage('menfest')}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            💌 Kirim Menfest
          </button>
          <button
            type="button"
            onClick={() => setActivePage('prodi')}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            🎂 Ulang Tahun Bulan Ini ({birthdayCount})
          </button>
        </div>
      </section>

      {/* SECTION 03: PILIHAN CEPAT MAHASISWA FTIA */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">03</span>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
                Pilihan Cepat: Mahasiswa FTIA
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
              Kenali teman sekelas di berbagai program studi secara langsung.
            </p>
          </div>
          <button
            type="button"
            onClick={handleShuffleMember}
            className="editorial-btn-secondary flex items-center gap-1.5 px-4 py-2 text-xs"
            title="Pilih profil anggota secara acak"
          >
            <span>🔀</span> Acak Profil
          </button>
        </div>

        <div className="editorial-card p-5">
          {anggotaList.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted)]">Belum ada anggota terdaftar.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {anggotaList.slice(0, 6).map((mhs) => (
                <div
                  key={mhs.id || mhs.name}
                  className="group flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors hover:border-[var(--muted)]"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedStudentDetail(mhs)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <img
                      src={mhs.photo}
                      alt={mhs.name}
                      className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--card)] object-cover"
                      width={48}
                      height={48}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold leading-snug text-[var(--text)]">
                        {mhs.name}
                      </p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {mhs.prodi} · &ldquo;{mhs.nickname || mhs.name.split(' ')[0]}&rdquo;
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentDetail(mhs)}
                    className="spring-press shrink-0 rounded-full p-2 text-sm text-[var(--muted)] transition-colors hover:bg-[var(--card)] hover:text-[var(--text)]"
                    title="Lihat detail quote & info"
                    aria-label="Detail Mahasiswa"
                  >
                    →
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 border-t border-[var(--border)] pt-4 text-center">
            <button
              type="button"
              onClick={() => setActivePage('prodi')}
              className="font-mono-tech text-xs font-bold text-[var(--accent)] hover:underline underline-offset-4"
            >
              Lihat Semua {anggotaList.length} Mahasiswa di Direktori →
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 04: PAPAN PENGUMUMAN & ULANG TAHUN */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">04</span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Papan Pengumuman & Ulang Tahun
            </h2>
          </div>
          <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold text-[var(--muted)]">
            7 Hari Terakhir
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Kolom Kiri: Pengumuman Kampus (2 span) */}
          <div className="editorial-card space-y-4 p-5 sm:p-6 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[var(--text)]">Papan Pengumuman Fakultas</h3>
              <span className="sticker-note text-base">kabar terbaru!</span>
            </div>

            {liveActivities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-[var(--muted)]">
                <span className="mb-2 block text-2xl">☕</span>
                <p className="text-sm font-semibold">Belum ada pengumuman atau aktivitas baru dalam 7 hari terakhir.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleActivities.map(activity => (
                  <AnnouncementItem key={`${activity.activityType}-${activity.id}`} activity={activity} />
                ))}
                {showPengumumanModal ? (
                  <button
                    type="button"
                    onClick={() => setShowPengumumanModal(false)}
                    className="editorial-btn-secondary w-full py-2.5 text-xs"
                  >
                    ↑ Sembunyikan (menampilkan {liveActivities.length} pengumuman)
                  </button>
                ) : (
                  remainingActivities > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowPengumumanModal(true)}
                      className="editorial-btn-secondary w-full py-2.5 text-xs"
                    >
                      Lihat Selengkapnya ({liveActivities.length} Pengumuman) →
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Ulang Tahun Bulan Ini */}
          <div key="birthday" className="editorial-card space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text)]">🎂 Ulang Tahun Bulan Ini</h3>
            </div>
            <BirthdayWidget siswaList={anggotaList} />
          </div>
        </div>
      </section>

      {/* SECTION 05: DEADLINE TERDEKAT & MENFEST OF THE WEEK */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex items-baseline gap-3">
          <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">05</span>
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
            Deadline Tugas & Pesan Terpopuler
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
          {/* Kolom Kiri: Deadline Tugas */}
          <div className="lg:col-span-2">
            <div key="deadline" className="editorial-card space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--text)]">⏰ Deadline Terdekat</h3>
                <button
                  type="button"
                  onClick={() => setActivePage('tugas')}
                  className="font-mono-tech text-xs font-bold text-[var(--accent)] hover:underline"
                >
                  Lihat Semua →
                </button>
              </div>

              {tugasLoading ? (
                <p className="py-4 text-center text-xs text-[var(--muted)]">Memuat deadline tugas...</p>
              ) : urgentTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] py-6 text-center text-xs text-[var(--muted)]">
                  Tidak ada deadline mendesak saat ini! 🎉
                </p>
              ) : (
                <div className="space-y-3">
                  {displayedUrgentTasks.map((t) => <CountdownCard key={t.id} tugas={t} />)}
                  {urgentTasks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setActivePage('tugas')}
                      className="editorial-btn-secondary w-full py-2.5 text-xs"
                    >
                      Lihat {remainingCount} tugas mendesak lainnya →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Kolom Kanan: Pesan Terpopuler */}
          <div className="flex flex-col gap-6">
            {topMenfest ? (
              <div key="menfest-of-the-week" className="editorial-card flex flex-1 flex-col p-5 sm:p-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text)]">💌 Pesan Terpopuler</h3>
                  <button
                    type="button"
                    onClick={() => setActivePage('menfest')}
                    className="font-mono-tech whitespace-nowrap text-xs font-bold text-[var(--accent)] hover:underline"
                  >
                    Buka Menfest →
                  </button>
                </div>
                <MenfestOfTheWeekCard menfest={topMenfest} onOpen={() => setActivePage('menfest')} />
              </div>
            ) : (
              <div className="editorial-card flex flex-1 flex-col p-5 sm:p-6">
                <h3 className="mb-3 text-base font-bold text-[var(--text)]">💌 Pesan Terpopuler</h3>
                <p className="m-auto text-xs text-[var(--muted)]">Belum ada pesan populer minggu ini.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 06: STRUKTUR PENGURUS KELAS */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">06</span>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
                Struktur Pengurus Kelas
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
              Ketua Kelas dan Wakil Ketua Kelas
            </p>
          </div>
          <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)]">
            {struktur.length} Pengurus
          </span>
        </div>

        <div className="editorial-card p-5 sm:p-6">
          <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            {struktur.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--muted)]"
              >
                <img
                  src={item.photo}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] object-cover"
                  width={56}
                  height={56}
                />
                <div className="min-w-0 flex-1">
                  <span className="font-mono-tech inline-block rounded-full bg-[var(--btn-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--btn-text)]">
                    {item.role}
                  </span>
                  <p className="mt-1.5 truncate text-sm font-bold leading-tight text-[var(--text)]">
                    {item.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 07: ARSIP & GALERI DOKUMENTASI */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">07</span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Galeri & Arsip Dokumentasi
            </h2>
          </div>
          <span className="sticker-note text-lg">kenangan bersama!</span>
        </div>

        {/* Shared Google Drive Card */}
        <div className="editorial-card flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-2">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              ☁️ Folder Bersama Aktif
            </span>
            <h3 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-3xl">
              Galeri Kenangan Kelas <span className="font-medium text-[var(--muted)]">(Semester 1 — Lulus)</span>
            </h3>
            <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              Wadah penyimpanan bersama seluruh dokumentasi kegiatan, makrab, praktikum, dan momen kebersamaan kita dari awal masuk kuliah hingga wisuda nanti.
            </p>
          </div>
          <a
            href="https://drive.google.com/drive/folders/1OEuVn9rTkwkznpdgTegRijwDPI5wq-et?usp=drive_link"
            target="_blank"
            rel="noopener noreferrer"
            className="editorial-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-6 py-3 text-sm"
          >
            Buka Google Drive Dokumentasi <span aria-hidden="true">↗</span>
          </a>
        </div>

        {/* Grid Dokumentasi Foto */}
        <div className="editorial-card p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[var(--text)]">📸 Dokumentasi Kegiatan Terkini</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {galeri.slice(0, 6).map((g) => (
              <div
                key={g.id}
                className="group relative aspect-video overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <img
                  src={g.url}
                  alt={g.caption}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-x-0 bottom-0 border-t border-[var(--border)] bg-[var(--card)]/95 p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <p className="truncate text-xs font-bold text-[var(--text)]">{g.caption}</p>
                  {g.date && <p className="font-mono-tech text-[10px] text-[var(--muted)]">{g.date}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Modal Detail Mahasiswa */}
      {selectedStudentDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedStudentDetail(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-modal-enter editorial-card relative w-full max-w-sm space-y-4 p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedStudentDetail(null)}
              className="absolute right-4 top-4 rounded-full p-2 text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              ✕
            </button>

            <div className="mx-auto h-24 w-24 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <img
                src={selectedStudentDetail.photo}
                alt={selectedStudentDetail.name}
                className="h-full w-full object-cover"
                width={96}
                height={96}
              />
            </div>

            <div>
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--text)]">
                {selectedStudentDetail.prodi}
              </span>
              <h3 className="mt-2 text-lg font-extrabold leading-tight text-[var(--text)]">
                {selectedStudentDetail.name}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                &ldquo;{selectedStudentDetail.nickname || selectedStudentDetail.name.split(' ')[0]}&rdquo;
                {selectedStudentDetail.nim && ` · NIM: ${selectedStudentDetail.nim}`}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
              <span className="font-mono-tech mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Quote & Motto
              </span>
              <p className="text-sm italic leading-relaxed text-[var(--text)]">
                &ldquo;{selectedStudentDetail.quote || 'Fokus pada proses, hasil akan mengikuti alurnya.'}&rdquo;
              </p>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setSelectedStudentDetail(null)}
                className="editorial-btn-primary px-6 py-2 text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

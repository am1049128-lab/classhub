import { useState, useEffect, useMemo } from 'react';
import {
  Users,
  TrendingUp,
  Calendar,
  ClipboardList,
  MessageSquareHeart,
  Image as ImageIcon,
  Bell,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import AnimatedCounter from './AnimatedCounter';
import { isTugasAktif } from '../utils/tugasStatus';
import { isSupabaseConfigured } from '../lib/supabase';

const DAYS_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const DAYS_FULL = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function getWibTodayMeta() {
  const now = new Date();
  const wibDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = wibDate.getUTCFullYear();
  const month = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wibDate.getUTCDate()).padStart(2, '0');
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return {
    dateKey: `${year}-${month}-${day}`,
    dayName: dayNames[wibDate.getUTCDay()] || 'Senin',
    todayMs: Date.UTC(year, wibDate.getUTCMonth(), wibDate.getUTCDate()),
  };
}

function classifyProdi(prodi) {
  const val = String(prodi || '').toLowerCase();
  if (val.includes('ilmu komputer') || val.includes('ilkom')) return 'ilkom';
  if (
    val.includes('sistem teknologi informasi') ||
    val.includes('sistem informasi') ||
    val.includes('sti') ||
    val.includes('sisfo')
  ) {
    return 'sti';
  }
  if (val.includes('aktuaria')) return 'aktuaria';
  return 'other';
}

function parseDateOnlyMs(value) {
  if (!value) return null;
  const str = String(value).trim().slice(0, 10);
  const parts = str.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function buildSmoothPath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

const PRODI_GAUGE_PALETTE = [
  { color: '#38BDF8', dot: 'bg-sky-400' },
  { color: '#F97316', dot: 'bg-orange-500' },
  { color: '#10B981', dot: 'bg-emerald-500' },
  { color: '#A855F7', dot: 'bg-purple-500' },
  { color: '#EC4899', dot: 'bg-pink-500' },
  { color: '#EAB308', dot: 'bg-yellow-500' },
];

function SemiCircularProdiGauge({ breakdown = [], total }) {
  const safeTotal = Math.max(1, total);
  const radius = 82;
  const cx = 110;
  const cy = 104;
  const semiCircumference = Math.PI * radius;

  const segments = breakdown.map((item, idx) => ({
    ...item,
    ...PRODI_GAUGE_PALETTE[idx % PRODI_GAUGE_PALETTE.length],
  }));

  let offsetAcc = 0;
  const arcs = segments.map((seg) => {
    const length = (seg.count / safeTotal) * semiCircumference;
    const dashArray = `${length} ${semiCircumference * 2}`;
    const dashOffset = -offsetAcc;
    offsetAcc += length;
    return {
      ...seg,
      dashArray,
      dashOffset,
      pct: total > 0 ? Math.round((seg.count / total) * 100) : 0,
    };
  });

  const hasData = total > 0;

  return (
    <div className="editorial-card flex flex-col justify-between p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-[var(--text)]">Sebaran Prodi</p>
          <p className="text-[11px] text-[var(--muted)]">Proporsi mahasiswa aktif</p>
        </div>
        <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
          {total} Mhs
        </span>
      </div>

      <div className="relative mx-auto my-2 flex w-full max-w-[220px] flex-col items-center">
        <svg viewBox="0 0 220 120" className="w-full overflow-visible" role="img" aria-label="Sebaran Prodi">
          {/* Background Semi-Circle Track */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="currentColor"
            className="text-zinc-200 dark:text-white/10"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Proportional Arcs */}
          {hasData &&
            arcs.map(
              (arc) =>
                arc.count > 0 && (
                  <path
                    key={arc.key}
                    d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth="16"
                    strokeDasharray={arc.dashArray}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="butt"
                    className="transition-all duration-700 ease-out"
                  />
                ),
            )}
        </svg>
        <div className="-mt-11 text-center">
          <p className="font-mono-tech text-2xl font-extrabold tracking-tight text-[var(--text)]">
            <AnimatedCounter value={total} />
          </p>
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--muted)]">
            Total Mahasiswa
          </p>
        </div>
      </div>

      <div className="mt-2 space-y-1.5">
        {arcs.map((seg) => (
          <div key={seg.key} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.dot}`} />
              <span className="truncate text-[var(--muted)]">{seg.label}</span>
            </div>
            <span className="font-mono-tech shrink-0 font-bold text-[var(--text)]">
              {seg.count} <span className="text-[10px] font-medium text-[var(--muted)]">({seg.pct}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminOverview({
  anggotaList = [],
  prodiList = [],
  tugasList = [],
  jadwalList = [],
  menfestList = [],
  galeriList = [],
  pengumumanList = [],
  weeklyVisitors = [],
  onNavigate,
}) {
  const [todayMeta, setTodayMeta] = useState(() => getWibTodayMeta());
  const [chartTab, setChartTab] = useState('visitors');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const cloudActive = isSupabaseConfigured();

  useEffect(() => {
    const timer = setInterval(() => setTodayMeta(getWibTodayMeta()), 60000);
    return () => clearInterval(timer);
  }, []);

  const prodiBreakdown = useMemo(() => {
    const countsByKey = new Map();
    const labelsByKey = new Map();

    (Array.isArray(prodiList) ? prodiList : []).forEach((name) => {
      const clean = String(name || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      labelsByKey.set(key, clean);
      countsByKey.set(key, 0);
    });

    anggotaList.forEach((m) => {
      const raw = String(m?.prodi || '').trim() || 'Lainnya';
      const key = raw.toLowerCase();
      if (!labelsByKey.has(key)) labelsByKey.set(key, raw);
      countsByKey.set(key, (countsByKey.get(key) || 0) + 1);
    });

    if (labelsByKey.size === 0) {
      return [
        { key: 'ilkom', label: 'Ilmu Komputer', count: 0 },
        { key: 'sti', label: 'Sistem Teknologi Informasi', count: 0 },
        { key: 'aktuaria', label: 'Aktuaria', count: 0 },
      ];
    }

    return Array.from(labelsByKey.entries()).map(([key, label]) => ({
      key,
      label,
      count: countsByKey.get(key) || 0,
    }));
  }, [anggotaList, prodiList]);

  const newestMembers = useMemo(() => {
    return [...anggotaList]
      .sort((a, b) => {
        const aMs = a?.created_at ? new Date(a.created_at).getTime() : 0;
        const bMs = b?.created_at ? new Date(b.created_at).getTime() : 0;
        return (Number.isFinite(bMs) ? bMs : 0) - (Number.isFinite(aMs) ? aMs : 0);
      })
      .slice(0, 5);
  }, [anggotaList]);

  const tugasAktifList = useMemo(() => tugasList.filter(isTugasAktif), [tugasList]);

  const upcomingTugas = useMemo(() => {
    return tugasAktifList
      .map((t) => {
        const ms = parseDateOnlyMs(t.deadline);
        const diffDays = ms !== null ? Math.round((ms - todayMeta.todayMs) / 86400000) : null;
        return { ...t, diffDays };
      })
      .sort((a, b) => {
        if (a.diffDays === null) return 1;
        if (b.diffDays === null) return -1;
        return a.diffDays - b.diffDays;
      });
  }, [tugasAktifList, todayMeta.todayMs]);

  const nearDeadlineCount = useMemo(
    () => upcomingTugas.filter((t) => t.diffDays !== null && t.diffDays >= 0 && t.diffDays <= 2).length,
    [upcomingTugas],
  );

  const kuliahHariIniCount = useMemo(() => {
    const todayLower = todayMeta.dayName.toLowerCase();
    return jadwalList.filter((j) => String(j.hari || '').trim().toLowerCase() === todayLower).length;
  }, [jadwalList, todayMeta.dayName]);

  const safeVisitors = useMemo(() => {
    if (Array.isArray(weeklyVisitors) && weeklyVisitors.length > 0) return weeklyVisitors;
    return DAYS_SHORT.map((label, i) => ({
      visit_date: `day-${i}`,
      label,
      dateLabel: label,
      count: 0,
    }));
  }, [weeklyVisitors]);

  const pengunjungHariIni = safeVisitors[safeVisitors.length - 1]?.count ?? 0;

  const weeklyLoadData = useMemo(() => {
    return DAYS_FULL.map((fullDay, idx) => {
      const short = DAYS_SHORT[idx];
      const kuliahCount = jadwalList.filter(
        (j) => String(j.hari || '').trim().toLowerCase() === fullDay.toLowerCase(),
      ).length;
      const tugasCount = tugasAktifList.filter((t) => {
        const ms = parseDateOnlyMs(t.deadline);
        if (ms === null) return false;
        const jsDay = new Date(ms).getUTCDay(); // 0=Sun..6=Sat
        const mappedIdx = jsDay === 0 ? 6 : jsDay - 1;
        return mappedIdx === idx;
      }).length;
      return {
        label: short,
        fullDay,
        kuliah: kuliahCount,
        tugas: tugasCount,
        total: kuliahCount + tugasCount,
      };
    });
  }, [jadwalList, tugasAktifList]);

  // SVG Chart dimensions (viewBox="0 0 560 210")
  const chartW = 560;
  const chartH = 210;
  const padL = 34;
  const padR = 20;
  const padT = 24;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const visitorChartPoints = useMemo(() => {
    const maxVal = Math.max(5, ...safeVisitors.map((d) => Number(d.count) || 0));
    const len = Math.max(1, safeVisitors.length - 1);
    return safeVisitors.map((d, i) => {
      const val = Number(d.count) || 0;
      const x = padL + (i / len) * plotW;
      const y = padT + plotH - (val / maxVal) * plotH;
      return { ...d, val, x, y };
    });
  }, [safeVisitors, plotW, plotH]);

  const linePath = useMemo(() => buildSmoothPath(visitorChartPoints), [visitorChartPoints]);
  const areaPath = useMemo(() => {
    if (visitorChartPoints.length === 0) return '';
    const first = visitorChartPoints[0];
    const last = visitorChartPoints[visitorChartPoints.length - 1];
    const baseline = padT + plotH;
    return `${linePath} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
  }, [linePath, visitorChartPoints, plotH]);

  const activeVisitorPoint =
    hoveredIdx !== null && chartTab === 'visitors' ? visitorChartPoints[hoveredIdx] : null;
  const activeLoadBar =
    hoveredIdx !== null && chartTab === 'load' ? weeklyLoadData[hoveredIdx] : null;

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* BARIS 1: BENTO UTAMA */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-12">
        {/* 1. Kartu Highlight Utama (Dark Glass + Glow Oranye) */}
        <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-orange-500/25 bg-zinc-950/90 p-5 text-white shadow-xl lg:col-span-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-orange-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full bg-amber-500/10 blur-3xl"
          />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                <Users className="h-3 w-3" aria-hidden="true" />
                Direktori FTIA
              </span>
              <p className="mt-3 text-xs font-medium text-zinc-400">
                Total Mahasiswa Terdaftar
              </p>
              <p className="font-mono-tech mt-1 text-4xl font-extrabold tracking-tight text-white">
                <AnimatedCounter value={anggotaList.length} />
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {prodiBreakdown.slice(0, 4).map((item) => (
                <span
                  key={item.key}
                  className="font-mono-tech rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-zinc-200"
                >
                  {item.label}: {item.count}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('anggota')}
              className="spring-press inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Anggota</span>
            </button>
          </div>
        </section>

        {/* 2. Grid KPI 2x2 */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-4">
          {/* Tugas Aktif */}
          <button
            type="button"
            onClick={() => onNavigate('tugas')}
            className="editorial-card editorial-card-hover flex flex-col justify-between p-4 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
              </span>
              {nearDeadlineCount > 0 && (
                <span className="badge-shimmer font-mono-tech rounded-full border border-orange-500/30 bg-orange-500/15 px-2 py-0.5 text-[9px] font-bold text-orange-500 dark:text-orange-300">
                  {nearDeadlineCount} Dekat
                </span>
              )}
            </div>
            <div className="mt-3">
              <p className="font-mono-tech text-2xl font-extrabold tracking-tight text-[var(--text)]">
                <AnimatedCounter value={tugasAktifList.length} />
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                Tugas Aktif
              </p>
            </div>
          </button>

          {/* Menfest Pending */}
          <button
            type="button"
            onClick={() => onNavigate('menfest')}
            className="editorial-card editorial-card-hover flex flex-col justify-between p-4 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-rose-500 dark:text-rose-400">
                <MessageSquareHeart className="h-4 w-4" aria-hidden="true" />
              </span>
              {menfestList.length > 0 && (
                <span className="relative flex h-2.5 w-2.5" aria-label="Perlu moderasi">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                </span>
              )}
            </div>
            <div className="mt-3">
              <p className="font-mono-tech text-2xl font-extrabold tracking-tight text-[var(--text)]">
                <AnimatedCounter value={menfestList.length} />
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                Menfest Aktif (7 Hari)
              </p>
            </div>
          </button>

          {/* Kuliah Hari Ini */}
          <button
            type="button"
            onClick={() => onNavigate('jadwal')}
            className="editorial-card editorial-card-hover flex flex-col justify-between p-4 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sky-500 dark:text-sky-400">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[9px] font-bold text-[var(--muted)]">
                {todayMeta.dayName}
              </span>
            </div>
            <div className="mt-3">
              <p className="font-mono-tech text-2xl font-extrabold tracking-tight text-[var(--text)]">
                <AnimatedCounter value={kuliahHariIniCount} />
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                Kuliah Hari Ini
              </p>
            </div>
          </button>

          {/* Pengunjung Hari Ini */}
          <div className="editorial-card flex flex-col justify-between p-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-emerald-500 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-mono-tech rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                Hari ini
              </span>
            </div>
            <div className="mt-3">
              <p className="font-mono-tech text-2xl font-extrabold tracking-tight text-[var(--text)]">
                <AnimatedCounter value={pengunjungHariIni} />
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                Pengunjung Hari Ini
              </p>
            </div>
          </div>
        </div>

        {/* 3. Sebaran Prodi Gauge */}
        <div className="lg:col-span-4">
          <SemiCircularProdiGauge
            breakdown={prodiBreakdown}
            total={anggotaList.length}
          />
        </div>
      </div>

      {/* BARIS 2: ANALITIK GRAFIK & PUSAT KOMANDO */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-12">
        {/* 1. Grafik Tren Interaktif */}
        <section className="editorial-card flex flex-col justify-between p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--text)] sm:text-base">
                {chartTab === 'visitors' ? 'Tren Pengunjung 7 Hari' : 'Beban Mingguan Kuliah & Tugas'}
              </h2>
              <p className="text-[11px] text-[var(--muted)]">
                {chartTab === 'visitors'
                  ? 'Ketuk/arahkan ke titik untuk detail kunjungan harian'
                  : 'Distribusi sesi kuliah & deadline tugas (Senin – Minggu)'}
              </p>
            </div>

            <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setChartTab('visitors');
                  setHoveredIdx(null);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                  chartTab === 'visitors'
                    ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                Pengunjung
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartTab('load');
                  setHoveredIdx(null);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                  chartTab === 'load'
                    ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                Beban Mingguan
              </button>
            </div>
          </div>

          <div className="relative w-full">
            {chartTab === 'visitors' ? (
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label="Grafik Pengunjung 7 Hari Terakhir"
              >
                <defs>
                  <linearGradient id="visitorAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Guide Lines */}
                {[0, 0.5, 1].map((ratio) => {
                  const y = padT + plotH * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-zinc-300/60 dark:text-white/10"
                      strokeDasharray="4 4"
                    />
                  );
                })}

                {/* Area & Smooth Line */}
                {areaPath && <path d={areaPath} fill="url(#visitorAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {/* Interactive Data Points */}
                {visitorChartPoints.map((pt, idx) => {
                  const isActive = hoveredIdx === idx;
                  return (
                    <g
                      key={pt.visit_date}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
                    >
                      <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 4}
                        fill={isActive ? '#FFFFFF' : '#F97316'}
                        stroke="#F97316"
                        strokeWidth={isActive ? 3 : 2}
                      />
                      <text
                        x={pt.x}
                        y={chartH - 10}
                        textAnchor="middle"
                        className="fill-current text-[11px] font-semibold text-[var(--muted)]"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label="Grafik Beban Mingguan"
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = padT + plotH * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-zinc-300/60 dark:text-white/10"
                      strokeDasharray="4 4"
                    />
                  );
                })}

                {(() => {
                  const maxLoad = Math.max(4, ...weeklyLoadData.map((d) => d.kuliah + d.tugas));
                  const slotW = plotW / weeklyLoadData.length;
                  const barW = Math.min(20, slotW * 0.34);

                  return weeklyLoadData.map((d, idx) => {
                    const centerX = padL + slotW * idx + slotW / 2;
                    const kuliahH = (d.kuliah / maxLoad) * plotH;
                    const tugasH = (d.tugas / maxLoad) * plotH;
                    const baseline = padT + plotH;
                    const isActive = hoveredIdx === idx;

                    return (
                      <g
                        key={d.label}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
                      >
                        <rect
                          x={centerX - slotW / 2}
                          y={padT}
                          width={slotW}
                          height={plotH}
                          fill={isActive ? 'rgba(249,115,22,0.08)' : 'transparent'}
                          rx="8"
                        />
                        <rect
                          x={centerX - barW - 2}
                          y={baseline - kuliahH}
                          width={barW}
                          height={Math.max(2, kuliahH)}
                          rx="4"
                          fill="#F97316"
                        />
                        <rect
                          x={centerX + 2}
                          y={baseline - tugasH}
                          width={barW}
                          height={Math.max(2, tugasH)}
                          rx="4"
                          fill="#38BDF8"
                        />
                        <text
                          x={centerX}
                          y={chartH - 10}
                          textAnchor="middle"
                          className="fill-current text-[11px] font-semibold text-[var(--muted)]"
                        >
                          {d.label}
                        </text>
                      </g>
                    );
                  });
                })()}
              </svg>
            )}

            {/* Floating Tooltip Bar */}
            {(activeVisitorPoint || activeLoadBar) && (
              <div className="pointer-events-none absolute right-2 top-1 rounded-xl border border-white/15 bg-zinc-950/90 px-3 py-1.5 text-[11px] text-white shadow-xl backdrop-blur-md">
                {activeVisitorPoint ? (
                  <span>
                    <strong className="text-orange-400">{activeVisitorPoint.dateLabel}</strong>:{' '}
                    <span className="font-mono-tech font-bold">{activeVisitorPoint.val}</span> pengunjung
                  </span>
                ) : (
                  <span>
                    <strong className="text-orange-400">{activeLoadBar.fullDay}</strong>:{' '}
                    {activeLoadBar.kuliah} Kuliah · {activeLoadBar.tugas} Tugas
                  </span>
                )}
              </div>
            )}
          </div>

          {chartTab === 'load' && (
            <div className="mt-2 flex items-center gap-4 text-[11px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" /> Kuliah
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Deadline Tugas
              </span>
            </div>
          )}
        </section>

        {/* 2. Pusat Komando / Aksi Cepat */}
        <section className="editorial-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--text)] sm:text-base">
                  Pusat Komando
                </h2>
                <p className="text-[11px] text-[var(--muted)]">
                  Akses cepat manajemen konten kelas
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  cloudActive
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    cloudActive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {cloudActive ? 'Realtime Aktif' : 'Mode Lokal'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('tugas')}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition-colors hover:border-orange-500/40"
              >
                <div className="flex items-center justify-between">
                  <ClipboardList className="h-4 w-4 text-orange-500" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-[var(--text)]">+ Buat Tugas</p>
                  <p className="text-[10px] text-[var(--muted)]">Kelola deadline</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('menfest')}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition-colors hover:border-rose-500/40"
              >
                <div className="flex items-center justify-between">
                  <MessageSquareHeart className="h-4 w-4 text-rose-500" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-[var(--text)]">Moderasi Menfest</p>
                  <p className="text-[10px] text-[var(--muted)]">{menfestList.length} pesan</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('jadwal')}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition-colors hover:border-sky-500/40"
              >
                <div className="flex items-center justify-between">
                  <Calendar className="h-4 w-4 text-sky-500" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-[var(--text)]">Kelola Jadwal</p>
                  <p className="text-[10px] text-[var(--muted)]">{jadwalList.length} sesi total</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('galeri')}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left transition-colors hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between">
                  <ImageIcon className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-[var(--text)]">Upload Galeri</p>
                  <p className="text-[10px] text-[var(--muted)]">{galeriList.length} foto</p>
                </div>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pengumuman')}
            className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--muted)]"
          >
            <span className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <Bell className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              Pengumuman Aktif
            </span>
            <span className="font-mono-tech font-bold text-[var(--accent)]">
              {pengumumanList.length} Terbit →
            </span>
          </button>
        </section>
      </div>

      {/* BARIS 3: LIVE FEED AKTIVITAS */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-2">
        {/* 1. Anggota Terbaru */}
        <section className="editorial-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[var(--text)] sm:text-base">
              Anggota Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('anggota')}
              className="font-mono-tech text-xs font-bold text-[var(--accent)] hover:underline"
            >
              Lihat semua →
            </button>
          </div>

          {anggotaList.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--muted)]">
              Belum ada data anggota.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {newestMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={member.photo}
                      alt={member.name}
                      width={36}
                      height={36}
                      loading="lazy"
                      className="h-9 w-9 shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] object-cover"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(member.name || 'user')}`;
                      }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--text)]">
                        {member.name}
                      </p>
                      <p className="font-mono-tech truncate text-[10px] text-[var(--muted)]">
                        {member.nim ? `NIM ${member.nim}` : 'Tanpa NIM'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tech shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    {member.prodi}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Tugas & Antrean Menfest */}
        <section className="editorial-card flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[var(--text)] sm:text-base">
                Tugas &amp; Antrean Menfest
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tugas')}
                className="font-mono-tech text-xs font-bold text-[var(--accent)] hover:underline"
              >
                Kelola tugas →
              </button>
            </div>

            {upcomingTugas.length === 0 ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 text-center text-xs text-[var(--muted)]">
                Semua tugas selesai 🎉
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingTugas.slice(0, 3).map((t) => {
                  const isUrgent = t.diffDays !== null && t.diffDays <= 1;
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--text)]">
                          {t.judul}
                        </p>
                        <p className="truncate text-[10px] text-[var(--muted)]">
                          {t.mapel} · {t.prodi || 'Semua'}
                        </p>
                      </div>
                      <span
                        className={`font-mono-tech shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          isUrgent
                            ? 'badge-shimmer border-orange-500/40 bg-orange-500/15 text-orange-500 dark:text-orange-300'
                            : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)]'
                        }`}
                      >
                        {t.diffDays === 0
                          ? 'Hari Ini'
                          : t.diffDays === 1
                            ? 'H-1'
                            : t.deadline}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Antrean Menfest Terbaru
              </span>
              <button
                type="button"
                onClick={() => onNavigate('menfest')}
                className="font-mono-tech text-[11px] font-bold text-[var(--accent)] hover:underline"
              >
                Moderasi →
              </button>
            </div>
            {menfestList.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">Tidak ada pesan menfest.</p>
            ) : (
              <div className="space-y-1.5">
                {menfestList.slice(0, 2).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                  >
                    <p className="min-w-0 truncate text-xs text-[var(--text)]">
                      <span className="font-bold text-[var(--accent)]">
                        To {m.to_who || 'Semua'}:
                      </span>{' '}
                      {m.message}
                    </p>
                    <span className="font-mono-tech shrink-0 text-[10px] text-[var(--muted)]">
                      {m.sender || 'Anonim'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

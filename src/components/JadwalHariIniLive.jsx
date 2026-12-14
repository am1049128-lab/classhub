import { useEffect, useMemo, useState } from 'react';
import { jadwalPelajaran as dummyJadwal } from '../data/dummy';
import { safeGet } from '../utils/storage';
import { isSupabaseConfigured } from '../lib/supabase';
import { matchesJadwalProdi, getJadwalClassBadge } from '../utils/jadwalFilter';

const WIB_TIMEZONE = 'Asia/Jakarta';
const HARI_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const JADWAL_STORAGE_KEYS = ['classhub_jadwal_v2', 'classhub_jadwal'];

const HARI_ALIASES = {
  senin: 'Senin',
  selasa: 'Selasa',
  rabu: 'Rabu',
  kamis: 'Kamis',
  jumat: 'Jumat',
  sabtu: 'Sabtu',
  minggu: 'Minggu',
  monday: 'Senin',
  tuesday: 'Selasa',
  wednesday: 'Rabu',
  thursday: 'Kamis',
  friday: 'Jumat',
  saturday: 'Sabtu',
  sunday: 'Minggu',
};

// Formatter di-hoist agar tidak dibuat ulang setiap detik oleh komponen live.
const WIB_CLOCK_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIMEZONE,
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function normalizeHari(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase().replace(/[^a-z]/g, '');
  return HARI_ALIASES[key] || null;
}

function flattenDummyJadwal() {
  return Object.entries(dummyJadwal).flatMap(([hari, list]) =>
    (Array.isArray(list) ? list : []).map((item, index) => ({
      ...item,
      hari,
      id: item?.id ?? `dummy-${hari}-${index}`,
    })),
  );
}

/**
 * Membaca jadwal yang benar-benar tersimpan di localStorage.
 * Mendukung format flat array (skema baru) maupun objek per-hari (data lama).
 * Mengembalikan `null` bila tidak ada data tersimpan — pemanggil yang memutuskan
 * apakah perlu memakai dummy.js sebagai fallback.
 */
function readStoredJadwal() {
  // Menandai bahwa key jadwal ada tetapi isinya kosong (mis. admin menghapus
  // semua jadwal), sehingga fallback dummy.js tidak dipaksakan.
  let foundEmpty = false;

  for (const key of JADWAL_STORAGE_KEYS) {
    const saved = safeGet(key, null);

    if (Array.isArray(saved)) {
      if (saved.length > 0) {
        return saved.filter((item) => item && typeof item === 'object');
      }
      foundEmpty = true;
      continue;
    }

    if (saved && typeof saved === 'object') {
      const flat = [];
      Object.entries(saved).forEach(([hari, list]) => {
        if (!Array.isArray(list)) return;
        list.forEach((item, index) => {
          if (item && typeof item === 'object') {
            flat.push({ ...item, hari, id: item.id ?? `${hari}-${index}` });
          }
        });
      });
      if (flat.length > 0) return flat;
      foundEmpty = true;
    }
  }

  return foundEmpty ? [] : null;
}

/**
 * Mengambil komponen waktu WIB (Asia/Jakarta) dari sebuah Date,
 * sehingga status kelas tidak bergantung pada timezone perangkat pengguna.
 */
function getWibNow(date) {
  const parts = WIB_CLOCK_FORMATTER.formatToParts(date).reduce((acc, part) => {
    if (part.type !== 'literal') acc[part.type] = part.value;
    return acc;
  }, {});

  const hour = Number(parts.hour) || 0;
  const minute = Number(parts.minute) || 0;
  const second = Number(parts.second) || 0;
  const pad = (value) => String(value).padStart(2, '0');

  return {
    dayName: normalizeHari(parts.weekday),
    secondsOfDay: hour * 3600 + minute * 60 + second,
    clock: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
    dateLabel: WIB_DATE_FORMATTER.format(date),
  };
}

/**
 * Parser jam fleksibel: "13:00-15:00", "08.00–09.40", "10.00 - 11.30", dsb.
 * Mengembalikan detik awal/akhir + label jam yang sudah dinormalisasi.
 */
function parseJam(jam) {
  if (typeof jam !== 'string') return null;

  const normalized = jam.replace(/[–—−]/g, '-').replace(/\s+/g, '');
  const tokens = normalized.match(/\d{1,2}[.:]\d{2}/g);
  if (!tokens || tokens.length < 2) return null;

  const toSeconds = (token) => {
    const [hours, minutes] = token.split(/[.:]/).map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    if (hours > 23 || minutes > 59) return null;
    return hours * 3600 + minutes * 60;
  };

  const start = toSeconds(tokens[0]);
  const end = toSeconds(tokens[1]);
  if (start === null || end === null) return null;

  const toLabel = (token) => {
    const [hours, minutes] = token.split(/[.:]/);
    return `${String(Number(hours)).padStart(2, '0')}:${minutes}`;
  };

  return {
    start,
    // Kelas yang melewati tengah malam tetap dihitung berurutan.
    end: end <= start ? end + 86400 : end,
    startLabel: toLabel(tokens[0]),
    endLabel: toLabel(tokens[1]),
  };
}

function formatDuration(totalSeconds) {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 1) return 'kurang dari 1 menit';
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} jam ${rest} menit` : `${hours} jam`;
}

function buildDayClasses(list, dayName, activeProdi) {
  return (Array.isArray(list) ? list : [])
    .filter((item) => normalizeHari(item?.hari) === dayName)
    .filter((item) => matchesJadwalProdi(item?.prodi, activeProdi))
    .map((item, index) => ({
      ...item,
      _key: `${item?.id ?? 'jadwal'}-${index}`,
      _range: parseJam(item?.jam),
    }))
    .sort((a, b) => {
      const aStart = a._range ? a._range.start : Number.POSITIVE_INFINITY;
      const bStart = b._range ? b._range.start : Number.POSITIVE_INFINITY;
      if (aStart === bStart) return 0;
      return aStart - bStart;
    });
}

/**
 * Menentukan status satu sesi kuliah terhadap detik WIB saat ini:
 * - done      : jam selesai sudah terlewati
 * - ongoing   : sedang berlangsung (termasuk sesi yang melewati tengah malam)
 * - upcoming  : belum dimulai, lengkap dengan sisa detik menuju mulai
 * - unknown   : format jam tidak dapat dibaca
 */
function resolveClassState(item, nowSeconds) {
  const range = item._range;
  if (!range) return { ...item, state: 'unknown', progress: 0 };

  const { start, end } = range;
  const crossesMidnight = end > 86400;
  const endToday = crossesMidnight ? end - 86400 : end;

  // Sesi yang dimulai malam ini dan berakhir dini hari.
  if (crossesMidnight) {
    if (nowSeconds >= start) {
      const progress = Math.min(100, ((nowSeconds - start) / (end - start)) * 100);
      return { ...item, state: 'ongoing', progress, remaining: end - nowSeconds };
    }
    // Sisa sesi dari malam sebelumnya.
    if (nowSeconds < endToday) {
      const effectiveNow = nowSeconds + 86400;
      const progress = Math.min(100, ((effectiveNow - start) / (end - start)) * 100);
      return { ...item, state: 'ongoing', progress, remaining: end - effectiveNow };
    }
    // Di antara akhir sesi dini hari dan jam mulai malam ini.
    return { ...item, state: 'upcoming', progress: 0, untilStart: start - nowSeconds };
  }

  if (nowSeconds >= end) return { ...item, state: 'done', progress: 100 };

  if (nowSeconds >= start) {
    const progress = Math.min(100, ((nowSeconds - start) / (end - start)) * 100);
    return { ...item, state: 'ongoing', progress, remaining: end - nowSeconds };
  }

  return { ...item, state: 'upcoming', progress: 0, untilStart: start - nowSeconds };
}

function statusText(item) {
  if (item.state === 'ongoing') return 'Sedang berlangsung';
  if (item.state === 'done') return 'Selesai';
  if (item.state === 'unknown') return 'Jam menyusul';
  if (item.untilStart <= 60) return 'Segera dimulai';
  return `Mulai ${formatDuration(item.untilStart)} lagi`;
}

function ClassRow({ item, isNext }) {
  const stateStyles = {
    ongoing: {
      card: 'border-[var(--accent)] bg-[var(--surface)]',
      time: 'text-[var(--accent)]',
      dot: 'bg-[var(--accent)]',
      pill: 'border-[var(--accent)] bg-[var(--card)] text-[var(--accent)]',
    },
    upcoming: {
      card: 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]',
      time: 'text-[var(--text)]',
      dot: 'bg-[var(--text)]',
      pill: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
    },
    done: {
      card: 'border-[var(--border)] bg-[var(--surface)]',
      time: 'text-[var(--muted)]',
      dot: 'bg-[var(--muted)]',
      pill: 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)]',
    },
    unknown: {
      card: 'border-[var(--border)] bg-[var(--surface)]',
      time: 'text-[var(--accent)]',
      dot: 'bg-[var(--accent)]',
      pill: 'border-[var(--border)] bg-[var(--card)] text-[var(--accent)]',
    },
  };

  const style = stateStyles[item.state] || stateStyles.unknown;
  const prodiLabel = item.prodi && item.prodi !== 'Semua' ? item.prodi : 'Semua Prodi';
  const badge = getJadwalClassBadge(item);

  return (
    <li
      className={`relative flex gap-3.5 rounded-2xl border p-4 transition-colors ${style.card} ${
        item.state === 'done' ? 'opacity-65' : ''
      }`}
    >
      {/* Blok waktu */}
      <div className="flex w-14 shrink-0 flex-col items-center pt-0.5">
        <span className={`font-mono-tech text-xs font-bold tabular-nums ${style.time}`}>
          {item._range ? item._range.startLabel : '--:--'}
        </span>
        <span
          className={`my-1 h-6 w-px ${
            item.state === 'ongoing' ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
          }`}
        />
        <span className="font-mono-tech text-[10px] font-medium tabular-nums text-[var(--muted)]">
          {item._range ? item._range.endLabel : '--:--'}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span
                className={`font-mono-tech inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>
            <h3 className="line-clamp-2 text-sm font-bold text-[var(--text)] leading-snug">
              {item.mapel || 'Mata kuliah'}
            </h3>
            <p className="mt-0.5 truncate text-xs font-medium text-[var(--muted)]">
              {[item.ruangan, prodiLabel].filter(Boolean).join(' · ')}
            </p>
            {item.guru && (
              <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">👨‍🏫 {item.guru}</p>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            {isNext && (
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--text)]">
                Berikutnya
              </span>
            )}
            <span
              className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${style.pill}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${style.dot} ${
                  item.state === 'ongoing' ? 'animate-pulse' : ''
                }`}
              />
              {statusText(item)}
            </span>
          </div>
        </div>

        {item.state === 'ongoing' && (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
              <div
                className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-1000 ease-linear"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, item.progress / 100))})`,
                }}
              />
            </div>
            <div className="font-mono-tech mt-1.5 flex items-center justify-between text-[10px] font-semibold text-[var(--accent)]">
              <span>Berlangsung sekarang</span>
              <span>
                {Math.round(item.progress)}% · sisa {formatDuration(item.remaining)}
              </span>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function WibClock() {
  const [clock, setClock] = useState(() => getWibNow(new Date()).clock);

  useEffect(() => {
    const sync = () => setClock(getWibNow(new Date()).clock);
    const timer = setInterval(sync, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <p
      className="font-mono-tech text-3xl font-bold tabular-nums tracking-tight text-[var(--text)] sm:text-4xl"
      aria-live="off"
    >
      {clock}
    </p>
  );
}

export default function JadwalHariIniLive({
  jadwalList = [],
  selectedProdi = 'Semua',
  setSelectedProdi,
  setActivePage,
}) {
  const [now, setNow] = useState(() => new Date());
  // `null` = belum ada event sinkron; objek = hasil pembacaan storage terakhir.
  // Data kosong tetap dihormati agar penghapusan jadwal oleh admin tercermin.
  const [storageSnapshot, setStorageSnapshot] = useState(null);

  // Perbarui status kelas tiap 30 detik (jam detik dirender terpisah di WibClock).
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Sinkronisasi dengan perubahan jadwal dari Admin / tab lain;
  // snapshot hanya berlaku untuk referensi `jadwalList` saat event diterima.
  useEffect(() => {
    const syncFromStorage = () =>
      setStorageSnapshot({ data: readStoredJadwal(), forProp: jadwalList });
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };

    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('classhub:jadwal-updated', syncFromStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('classhub:jadwal-updated', syncFromStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [jadwalList]);

  // Prioritas sumber data:
  // 1. snapshot terbaru untuk prop saat ini dari event admin / tab lain,
  // 2. state `jadwalList` dari App (sumber utama Supabase),
  // 3. cache localStorage bila `jadwalList` kosong/belum siap,
  // 4. dummy.js hanya bila Supabase belum dikonfigurasi.
  const jadwalSource = useMemo(() => {
    if (storageSnapshot && storageSnapshot.forProp === jadwalList && Array.isArray(storageSnapshot.data)) {
      return storageSnapshot.data;
    }

    if (Array.isArray(jadwalList) && jadwalList.length > 0) return jadwalList;

    const stored = readStoredJadwal();
    if (Array.isArray(stored)) return stored;

    if (Array.isArray(jadwalList)) {
      return isSupabaseConfigured() ? jadwalList : flattenDummyJadwal();
    }
    return flattenDummyJadwal();
  }, [jadwalList, storageSnapshot]);

  const activeProdi =
    typeof selectedProdi === 'string' && selectedProdi.trim() ? selectedProdi.trim() : 'Semua';
  const filterActive = activeProdi !== 'Semua';

  const wib = getWibNow(now);
  const todayName = wib.dayName || HARI_ORDER[(now.getDay() + 6) % 7];

  const todayClasses = useMemo(
    () => buildDayClasses(jadwalSource, todayName, activeProdi),
    [jadwalSource, todayName, activeProdi],
  );

  const hasClassesTodayAnyProdi = useMemo(
    () => buildDayClasses(jadwalSource, todayName, 'Semua').length > 0,
    [jadwalSource, todayName],
  );

  const nextStudyDay = useMemo(() => {
    const startIndex = HARI_ORDER.indexOf(todayName);
    if (startIndex === -1) return null;

    for (let offset = 1; offset <= 7; offset += 1) {
      const name = HARI_ORDER[(startIndex + offset) % 7];
      const items = buildDayClasses(jadwalSource, name, activeProdi);
      if (items.length > 0) return { name, items, offset };
    }
    return null;
  }, [jadwalSource, todayName, activeProdi]);

  const enrichedClasses = todayClasses.map((item) =>
    resolveClassState(item, wib.secondsOfDay),
  );

  const doneCount = enrichedClasses.filter((item) => item.state === 'done').length;
  const ongoingClass = enrichedClasses.find((item) => item.state === 'ongoing');
  const nextClass = enrichedClasses.find((item) => item.state === 'upcoming');
  const nextClassKey = (ongoingClass ? null : nextClass?._key) ?? null;

  const nextDayLabel = nextStudyDay
    ? nextStudyDay.offset === 1
      ? 'Besok'
      : `${nextStudyDay.name}`
    : '';

  return (
    <section
      className="editorial-card overflow-hidden"
      aria-labelledby="jadwal-live-title"
    >
      {/* Header live clock (Editorial Solid Surface) */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[var(--text)]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                Live WIB
              </span>
              <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[10px] font-semibold text-[var(--muted)]">
                {filterActive ? `🎓 ${activeProdi}` : 'Semua Prodi'}
              </span>
              <span className="sticker-note text-base">sampai per menit!</span>
            </div>

            <h2
              id="jadwal-live-title"
              className="mt-2.5 text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl"
            >
              Jadwal Kuliah Hari Ini
            </h2>
            <p className="mt-0.5 text-xs font-medium capitalize text-[var(--muted)] sm:text-sm">
              {wib.dateLabel}
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <WibClock />
            <p className="font-mono-tech mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--muted)]">
              Waktu Indonesia Barat
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {filterActive && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]">
            <span>
              Menampilkan jadwal untuk <strong>{activeProdi}</strong> (+ mata kuliah semua prodi)
            </span>
            {setSelectedProdi && (
              <button
                type="button"
                onClick={() => setSelectedProdi('Semua')}
                className="rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
              >
                Tampilkan Semua Prodi
              </button>
            )}
          </div>
        )}

        {enrichedClasses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center">
            <span className="text-3xl">{todayName === 'Minggu' ? '🌴' : '☕'}</span>
            <p className="mt-2 text-sm font-bold text-[var(--text)]">
              {todayName === 'Minggu'
                ? 'Hari Minggu — waktu istirahat!'
                : 'Tidak ada kuliah hari ini'}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {filterActive && hasClassesTodayAnyProdi
                ? `Tidak ada jadwal untuk ${activeProdi} hari ini, tetapi ada kelas untuk prodi lain.`
                : filterActive
                  ? `Belum ada jadwal ${activeProdi} untuk hari ini.`
                  : 'Manfaatkan waktu luang untuk belajar mandiri atau mengerjakan tugas.'}
            </p>

            {filterActive && hasClassesTodayAnyProdi && setSelectedProdi && (
              <button
                type="button"
                onClick={() => setSelectedProdi('Semua')}
                className="mt-3 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
              >
                Lihat jadwal semua prodi
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono-tech text-[11px] font-semibold text-[var(--muted)]">
                {enrichedClasses.length} sesi · {doneCount} selesai
                {nextClass && nextClass._range
                  ? ` · berikutnya ${nextClass._range.startLabel}`
                  : ongoingClass
                    ? ' · sedang berlangsung'
                    : ''}
              </p>
              {setActivePage && (
                <button
                  type="button"
                  onClick={() => setActivePage('jadwal')}
                  className="text-xs font-bold text-[var(--accent)] transition-opacity hover:opacity-80"
                >
                  Jadwal lengkap →
                </button>
              )}
            </div>

            <ol className="space-y-2.5">
              {enrichedClasses.map((item) => (
                <ClassRow
                  key={item._key}
                  item={item}
                  isNext={item._key === nextClassKey}
                />
              ))}
            </ol>
          </>
        )}

        {/* Preview hari kuliah berikutnya saat hari ini kosong */}
        {enrichedClasses.length === 0 && nextStudyDay && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Jadwal berikutnya
              </p>
              <span className="font-mono-tech text-[10px] font-semibold text-[var(--muted)]">
                {nextDayLabel}
                {nextStudyDay.offset === 1 ? '' : ` · ${nextStudyDay.offset} hari lagi`}
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5 divide-y divide-[var(--border)]">
              {nextStudyDay.items.slice(0, 3).map((item) => (
                <li
                  key={item._key}
                  className="flex items-center justify-between gap-3 pt-1.5 first:pt-0 text-xs text-[var(--text)]"
                >
                  <span className="min-w-0 truncate font-semibold">{item.mapel}</span>
                  <span className="font-mono-tech shrink-0 text-[11px] font-semibold text-[var(--muted)]">
                    {item._range
                      ? `${item._range.startLabel}–${item._range.endLabel}`
                      : item.jam || '—'}
                  </span>
                </li>
              ))}
            </ul>
            {nextStudyDay.items.length > 3 && (
              <p className="font-mono-tech mt-2 text-[10px] text-[var(--muted)]">
                +{nextStudyDay.items.length - 3} mata kuliah lainnya
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

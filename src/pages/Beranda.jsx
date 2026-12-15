import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { createPortal } from "react-dom";
import {
  classInfo as defaultClassInfo,
  galeri as defaultGaleri,
  defaultStruktur,
  initialProdi,
} from "../data/dummy";
import { safeGet } from "../utils/storage";
import {
  getWIBTodayParts,
  getWIBTodayKey,
  parseBirthdayMonthDay,
  isBirthdayToday,
  formatBirthdayIndo,
} from "../utils/birthday";
import JadwalHariIniLive from "../components/JadwalHariIniLive";
import AnimatedCounter from "../components/AnimatedCounter";
import ResponsiveModal from "../components/ResponsiveModal";
import { SkeletonJadwalList } from "../components/SkeletonLoader";
import {
  getPengumumanList,
  getGaleriList,
  getStrukturList,
  getSupabaseClient,
  isSupabaseConfigured,
} from "../lib/supabase";
import { isTugasAktif, parseTugasDeadline } from "../utils/tugasStatus";
import {
  SEVEN_DAYS_MS,
  formatMenfestDateOnly,
  parseMenfestTimestamp,
} from "../utils/menfestDate";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";

const TentangPengembang = lazy(() => import("../components/TentangPengembang"));

const ANNOUNCEMENT_PAGE_SIZE = 3;

function getActivityTimestamp(item, activityType) {
  if (activityType === "menfest") {
    const parsed = parseMenfestTimestamp(item?.created_at);
    return parsed ?? Number.NaN;
  }

  const candidates = [item.created_at, item.createdAt, item.updated_at];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const time =
      typeof candidate === "number" ? candidate : new Date(candidate).getTime();
    if (Number.isFinite(time)) return time;
  }

  return Number.NaN;
}

function getTimeGreeting(nowMs = Date.now()) {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    hour12: false,
  }).format(new Date(nowMs));
  const hour = Number(hourStr);
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function CountdownCard({ tugas }) {
  const [timeLeft, setTimeLeft] = useState({});
  useEffect(() => {
    const update = () => {
      const nowMs = Date.now();
      const parsed = parseTugasDeadline(tugas.deadline, nowMs);
      if (!parsed.isValid || parsed.timestamp === null)
        return setTimeLeft({ invalid: true });
      const diff = parsed.timestamp - nowMs;
      if (diff <= 0) return setTimeLeft({ expired: true });
      const totalMinutes = Math.floor(diff / 60000);
      setTimeLeft({
        hari: Math.floor(totalMinutes / 1440),
        jam: Math.floor((totalMinutes % 1440) / 60),
        menit: totalMinutes % 60,
        diffDays: parsed.diffDays,
      });
    };
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [tugas.deadline]);

  const activeDiffDays =
    typeof timeLeft.diffDays === "number" ? timeLeft.diffDays : tugas.diffDays;
  const isUrgent = !timeLeft.invalid && !timeLeft.expired && timeLeft.hari <= 1;

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        isUrgent
          ? "border-[var(--accent)] bg-[var(--surface)]"
          : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
      }`}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {tugas.mapel}
          </span>
          <p className="mt-0.5 truncate text-sm font-bold text-[var(--text)]">
            {tugas.judul}
          </p>
          <span className="font-mono-tech mt-1 inline-block rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
            {tugas.prodi || "Semua Prodi"}
          </span>
        </div>
        <span
          className={`font-mono-tech shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
            isUrgent
              ? "badge-shimmer border-[var(--accent)] bg-[var(--card)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
          }`}
        >
          {timeLeft.expired
            ? "Terlewat"
            : activeDiffDays === 0
              ? "Hari ini!"
              : activeDiffDays === 1
                ? "Besok!"
                : `${activeDiffDays} hari lagi`}
        </span>
      </div>

      {timeLeft.invalid ? (
        <p className="font-mono-tech text-xs font-semibold text-[var(--accent)]">
          Format deadline tidak valid
        </p>
      ) : timeLeft.expired ? (
        <p className="font-mono-tech text-xs font-semibold text-[var(--accent)]">
          Deadline terlewat
        </p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          {[
            ["Hari", timeLeft.hari],
            ["Jam", timeLeft.jam],
            ["Menit", timeLeft.menit],
          ].map(([label, val]) => (
            <div
              key={label}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 text-center"
            >
              <p className="font-mono-tech text-base font-bold text-[var(--text)]">
                {val}
              </p>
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
  const [isExpanded, setIsExpanded] = useState(false);
  const isPengumuman = activity.activityType === "pengumuman";
  const isTask = activity.activityType === "tugas";
  const detailText = isPengumuman
    ? activity.isi
    : isTask
      ? activity.deskripsi ||
        `Mata Kuliah: ${activity.mapel || "-"}${activity.prodi ? ` · Prodi: ${activity.prodi}` : ""}`
      : activity.message;
  const hasDetail = Boolean(detailText);
  const parsedDeadline = parseTugasDeadline(activity.deadline);
  const activityText = isPengumuman
    ? `${activity.judul}${activity.kategori && activity.kategori !== "Umum" ? ` (${activity.kategori})` : ""}`
    : isTask
      ? `Tugas Baru: ${activity.judul} (${activity.mapel}) — Deadline ${parsedDeadline.isValid ? parsedDeadline.date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "tidak tersedia"}`
      : `Menfest Baru dari ${activity.sender || "Anonim"} untuk ${activity.to_who || "Semua Orang"}`;

  const Wrapper = hasDetail ? "button" : "div";

  return (
    <Wrapper
      type={hasDetail ? "button" : undefined}
      onClick={hasDetail ? () => setIsExpanded((prev) => !prev) : undefined}
      aria-expanded={hasDetail ? isExpanded : undefined}
      className={`w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition-colors ${
        hasDetail
          ? "spring-press cursor-pointer hover:border-[var(--accent)]/60"
          : "hover:border-[var(--muted)]"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-base">
          {isPengumuman ? "📣" : isTask ? "📝" : "💌"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              {isPengumuman ? "PENGUMUMAN" : isTask ? "TUGAS" : "MENFEST"}
            </span>
            {hasDetail && (
              <span className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                {isExpanded ? "Tutup" : "Baca"}
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
            )}
          </div>

          <h3 className="text-sm font-bold leading-snug text-[var(--text)]">
            {activityText}
          </h3>

          {hasDetail && (
            <div
              className="accordion-grid"
              data-open={isExpanded ? "true" : "false"}
            >
              <div className="accordion-inner">
                <p className="mt-2 whitespace-pre-line border-t border-[var(--border)] pt-2 text-xs leading-relaxed text-[var(--muted)]">
                  {detailText}
                </p>
              </div>
            </div>
          )}

          <p className="font-mono-tech mt-2 text-[10px] font-medium text-[var(--muted)]">
            {new Date(activity.activityTimestamp).toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Jakarta",
            })}
            {isPengumuman && activity.penulis ? ` · ${activity.penulis}` : ""}
          </p>
        </div>
      </div>
    </Wrapper>
  );
}

const MENFEST_COLOR_HEX = {
  violet: "#7C3AED",
  "electric-blue": "#2563EB",
  cyan: "#0891B2",
  emerald: "#059669",
  lime: "#65A30D",
  amber: "#D97706",
  orange: "#D94E28",
  rose: "#E11D48",
  magenta: "#DB2777",
  lavender: "#4F46E5",
  purple: "#9333EA",
  blue: "#2563EB",
};

function getTopMenfest(menfestList, sinceTime) {
  if (!Array.isArray(menfestList)) return null;
  const popular = menfestList
    .map((menfest) => ({
      ...menfest,
      likes: Number(menfest.likes) || 0,
      createdAtTime: parseMenfestTimestamp(menfest.created_at) ?? Number.NaN,
    }))
    .filter(
      (menfest) =>
        menfest.likes > 0 &&
        Number.isFinite(menfest.createdAtTime) &&
        menfest.createdAtTime >= sinceTime,
    )
    .sort((a, b) => b.likes - a.likes || b.createdAtTime - a.createdAtTime);
  return popular[0] || null;
}

function MenfestOfTheWeekCard({ menfest, onOpen }) {
  const accent = MENFEST_COLOR_HEX[menfest.color] || "#D94E28";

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
            {formatMenfestDateOnly(menfest.created_at)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-0.5 font-bold text-[var(--text)]">
            Kepada: {menfest.to_who || "Semua Orang"}
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-2.5 py-0.5 font-medium text-[var(--muted)]">
            Dari: {menfest.sender || "Anonim"}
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
    .map((s) => ({ member: s, parsed: parseBirthdayMonthDay(s?.birthday) }))
    .filter((entry) => entry.parsed && entry.parsed.month === today.month)
    .sort((a, b) => {
      const keyA = `${String(a.parsed.month).padStart(2, "0")}-${String(a.parsed.day).padStart(2, "0")}`;
      const keyB = `${String(b.parsed.month).padStart(2, "0")}-${String(b.parsed.day).padStart(2, "0")}`;
      const todayA = keyA === todayStr ? 0 : 1;
      const todayB = keyB === todayStr ? 0 : 1;
      return todayA - todayB || keyA.localeCompare(keyB);
    });

  const todayCount = birthdays.filter((entry) => {
    const key = `${String(entry.parsed.month).padStart(2, "0")}-${String(entry.parsed.day).padStart(2, "0")}`;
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
        <p className="py-6 text-center text-xs text-[var(--muted)]">
          Tidak ada ulang tahun di bulan ini 🎉
        </p>
      ) : (
        birthdays.map(({ member: s }) => {
          const isToday = isBirthdayToday(s.birthday);
          return (
            <div
              key={s.id}
              className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                isToday
                  ? "border-[var(--accent)] bg-[var(--surface)]"
                  : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
              }`}
            >
              <img
                src={s.photo}
                alt={s.name}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(s.name || "user")}`;
                }}
                className={`h-10 w-10 shrink-0 rounded-xl border object-cover bg-[var(--surface)] ${
                  isToday ? "border-[var(--accent)]" : "border-[var(--border)]"
                }`}
                width={40}
                height={40}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text)]">
                  {s.name}
                </p>
                <p className="truncate text-[11px] text-[var(--muted)]">
                  {s.prodi}
                </p>
              </div>
              <div className="shrink-0 text-right">
                {isToday ? (
                  <span className="font-mono-tech inline-flex items-center gap-1 rounded-full bg-[var(--accent-badge-bg)] px-2.5 py-0.5 text-[10px] font-bold text-white">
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
        })
      )}
    </div>
  );
}

const GALERI_FALLBACK_RATIO = 4 / 3;
const GALERI_GAP_PX = 12;

function clampPhotoRatio(ratio) {
  if (!Number.isFinite(ratio) || ratio <= 0) return GALERI_FALLBACK_RATIO;
  return Math.min(2.35, Math.max(0.55, ratio));
}

function buildAdaptiveGaleriRows(items, ratioMap, containerWidth) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const safeWidth = Math.max(220, containerWidth || 920);
  const isMobile = safeWidth < 560;
  const isTablet = safeWidth >= 560 && safeWidth < 900;
  const targetAspect = isMobile ? 1.55 : isTablet ? 2.35 : 3.05;
  const maxItemsPerRow = isMobile ? 2 : isTablet ? 3 : 4;
  const maxRowHeight = isMobile ? 310 : isTablet ? 340 : 380;
  const minRowHeight = isMobile ? 145 : 185;

  const n = items.length;
  const ratios = items.map((item) =>
    clampPhotoRatio(ratioMap[item.id] ?? item.aspectRatio),
  );

  if (n === 1) {
    const singleRatio = ratios[0];
    const height = Math.min(420, Math.max(200, safeWidth / singleRatio));
    return [
      {
        items: [{ item: items[0], ratio: singleRatio }],
        ratioSum: singleRatio,
        height,
        isSingle: true,
      },
    ];
  }

  const dp = Array(n + 1).fill(Infinity);
  const nextBreak = Array(n).fill(n);
  dp[n] = 0;

  for (let i = n - 1; i >= 0; i -= 1) {
    let ratioSum = 0;
    for (let j = i; j < Math.min(n, i + maxItemsPerRow); j += 1) {
      ratioSum += ratios[j];
      const count = j - i + 1;
      const isLastRow = j === n - 1;
      const usableWidth = Math.max(
        220,
        safeWidth - GALERI_GAP_PX * (count - 1),
      );
      const rowHeight = usableWidth / ratioSum;

      let cost = Math.pow(ratioSum - targetAspect, 2);
      const allowSingleWide =
        (isMobile && ratios[j] >= 1.15) || (isLastRow && ratios[j] >= 1.65);
      if (count === 1 && !allowSingleWide) {
        cost += 6.5;
      }
      if (rowHeight > maxRowHeight) {
        cost += Math.pow((rowHeight - maxRowHeight) / 55, 2) * 2.5;
      } else if (rowHeight < minRowHeight) {
        cost += Math.pow((minRowHeight - rowHeight) / 45, 2) * 2.5;
      }
      if (isLastRow && count >= 2) {
        cost *= 0.85;
      }

      const totalCost = cost + dp[j + 1];
      if (totalCost < dp[i]) {
        dp[i] = totalCost;
        nextBreak[i] = j + 1;
      }
    }
  }

  const rows = [];
  let cursor = 0;
  while (cursor < n) {
    const end = nextBreak[cursor];
    const rowItems = [];
    let ratioSum = 0;
    for (let k = cursor; k < end; k += 1) {
      rowItems.push({ item: items[k], ratio: ratios[k] });
      ratioSum += ratios[k];
    }
    const usableWidth = Math.max(
      220,
      safeWidth - GALERI_GAP_PX * (rowItems.length - 1),
    );
    const height = Math.round(
      Math.min(maxRowHeight, Math.max(minRowHeight, usableWidth / ratioSum)),
    );
    rows.push({ items: rowItems, ratioSum, height, isSingle: false });
    cursor = end;
  }

  return rows;
}

function AdaptiveGaleriGrid({ items, onSelectPhoto }) {
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(920);
  const [ratioMap, setRatioMap] = useState({});

  const updateContainerWidth = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const width = Math.round(el.clientWidth);
    if (width > 0) {
      setContainerWidth((prev) => (Math.abs(prev - width) >= 2 ? width : prev));
    }
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(updateContainerWidth);
    const el = containerRef.current;
    let observer = null;
    if (typeof ResizeObserver !== "undefined" && el) {
      observer = new ResizeObserver(() => updateContainerWidth());
      observer.observe(el);
    }
    window.addEventListener("resize", updateContainerWidth);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
      window.removeEventListener("resize", updateContainerWidth);
    };
  }, [updateContainerWidth]);

  const handleImageRatio = useCallback((id, imgEl) => {
    if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;
    const nextRatio = clampPhotoRatio(imgEl.naturalWidth / imgEl.naturalHeight);
    setRatioMap((prev) => {
      if (prev[id] && Math.abs(prev[id] - nextRatio) < 0.02) return prev;
      return { ...prev, [id]: nextRatio };
    });
  }, []);

  const rows = useMemo(
    () => buildAdaptiveGaleriRows(items, ratioMap, containerWidth),
    [items, ratioMap, containerWidth],
  );

  return (
    <div ref={containerRef} className="space-y-3">
      {rows.map((row, rowIndex) => (
        <div
          key={
            row.items.map((entry) => entry.item.id).join("-") ||
            `row-${rowIndex}`
          }
          className={
            row.isSingle
              ? "flex justify-center w-full"
              : "flex items-stretch gap-3 w-full"
          }
          style={{ height: `${row.height}px` }}
        >
          {row.items.map(({ item: g, ratio }) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectPhoto(g)}
              aria-label={`Lihat foto ${g.caption || "dokumentasi"}`}
              style={
                row.isSingle
                  ? { width: `min(100%, ${Math.round(row.height * ratio)}px)` }
                  : { flexGrow: ratio, flexBasis: 0 }
              }
              className="h-full min-w-0 group relative overflow-hidden rounded-2xl bg-zinc-900 border border-white/10 shadow-lg cursor-pointer text-left transition-all duration-300 hover:shadow-orange-500/10 hover:border-white/20"
            >
              <img
                src={g.url}
                alt={g.caption}
                width={600}
                height={450}
                onLoad={(e) => handleImageRatio(g.id, e.currentTarget)}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/logo-ftia.webp";
                }}
                className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                loading="lazy"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 text-white">
                <span className="bg-orange-500/20 text-orange-300 border border-orange-500/30 text-[10px] font-semibold px-2 py-0.5 rounded-full w-fit mb-1">
                  {g.category || "Dokumentasi"}
                </span>
                <p className="text-sm font-bold leading-snug text-white line-clamp-2">
                  {g.caption}
                </p>
                {g.date && (
                  <p className="font-mono-tech mt-1 text-[10px] text-zinc-300">
                    {g.date}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Beranda({
  setActivePage,
  selectedProdi = "Semua",
  setSelectedProdi,
  anggotaList = [],
  prodiList = initialProdi,
  classInfo = defaultClassInfo,
  tugasList = [],
  tugasLoading = false,
  menfestList = [],
  jadwalList = [],
}) {
  const [galeri, setGaleri] = useState(defaultGaleri);
  const [struktur, setStruktur] = useState(defaultStruktur);
  const [showPengumumanModal, setShowPengumumanModal] = useState(false);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [pengumumanList, setPengumumanList] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lightboxRef = useRef(null);
  const lightboxPrevFocusRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  useBodyScrollLock(Boolean(selectedPhoto));

  useEffect(() => {
    if (!selectedPhoto) return undefined;

    lightboxPrevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const rafFocus = requestAnimationFrame(() => {
      const container = lightboxRef.current;
      const closeBtn = container?.querySelector("button");
      if (closeBtn instanceof HTMLElement) {
        closeBtn.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedPhoto(null);
        return;
      }
      if (event.key !== "Tab" || !lightboxRef.current) return;
      const focusables = Array.from(
        lightboxRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (
        !lightboxRef.current.contains(active) ||
        active === lightboxRef.current
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(rafFocus);
      window.removeEventListener("keydown", handleKeyDown);
      lightboxPrevFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [selectedPhoto]);

  useEffect(() => {
    let isMounted = true;

    const loadGaleri = async () => {
      const cached = safeGet("classhub_galeri_data", null);
      if (isMounted && Array.isArray(cached) && cached.length > 0) {
        setGaleri(cached);
      }

      const { data, isSupabase } = await getGaleriList();
      if (!isMounted) return;

      if (isSupabase && Array.isArray(data)) {
        setGaleri(data);
        return;
      }

      if (Array.isArray(data) && data.length > 0) {
        setGaleri(data);
        return;
      }

      if (Array.isArray(cached)) {
        setGaleri(cached);
      } else if (!isSupabaseConfigured()) {
        setGaleri(defaultGaleri);
      } else {
        setGaleri([]);
      }
    };

    loadGaleri();
    window.addEventListener("storage", loadGaleri);
    window.addEventListener("classhub:galeri-updated", loadGaleri);
    return () => {
      isMounted = false;
      window.removeEventListener("storage", loadGaleri);
      window.removeEventListener("classhub:galeri-updated", loadGaleri);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadStruktur = async () => {
      try {
        const res = await getStrukturList();
        if (!isMounted) return;
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const savedById = new Map(res.data.map((item) => [item?.id, item]));
          setStruktur(
            defaultStruktur.map((defaultItem) => ({
              ...defaultItem,
              ...(savedById.get(defaultItem.id) || {}),
              id: defaultItem.id,
              level: defaultItem.level,
            })),
          );
          return;
        }
      } catch (err) {
        console.warn("Gagal memuat Struktur Pengurus:", err);
      }

      if (isMounted) {
        setStruktur(defaultStruktur);
      }
    };

    loadStruktur();

    const client = getSupabaseClient();
    const strukturChannel = client
      ? client
          .channel("struktur-pengurus-beranda-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "struktur_pengurus" },
            () => {
              loadStruktur();
            },
          )
          .subscribe()
      : null;

    window.addEventListener("storage", loadStruktur);
    window.addEventListener("classhub:struktur-updated", loadStruktur);
    return () => {
      isMounted = false;
      if (client && strukturChannel) {
        client.removeChannel(strukturChannel);
      }
      window.removeEventListener("storage", loadStruktur);
      window.removeEventListener("classhub:struktur-updated", loadStruktur);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadPengumuman = () => {
      getPengumumanList()
        .then((result) => {
          if (isMounted)
            setPengumumanList(Array.isArray(result?.data) ? result.data : []);
        })
        .catch((error) => {
          console.warn("Pengumuman gagal dimuat di Beranda:", error);
        });
    };

    loadPengumuman();
    window.addEventListener("storage", loadPengumuman);
    window.addEventListener("classhub:pengumuman-updated", loadPengumuman);
    return () => {
      isMounted = false;
      window.removeEventListener("storage", loadPengumuman);
      window.removeEventListener("classhub:pengumuman-updated", loadPengumuman);
    };
  }, []);

  const sevenDaysAgoTime = nowMs - SEVEN_DAYS_MS;
  const sourceTugas = Array.isArray(tugasList) ? tugasList : [];

  const liveActivities = [
    ...pengumumanList
      .map((pengumuman) => ({
        ...pengumuman,
        activityType: "pengumuman",
        activityTimestamp: getActivityTimestamp(pengumuman, "pengumuman"),
      }))
      .filter((pengumuman) => pengumuman.activityTimestamp >= sevenDaysAgoTime),
    ...sourceTugas
      .map((tugas) => ({
        ...tugas,
        activityType: "tugas",
        activityTimestamp: getActivityTimestamp(tugas, "tugas"),
      }))
      .filter(
        (tugas) =>
          Number.isFinite(tugas.activityTimestamp) &&
          tugas.activityTimestamp >= sevenDaysAgoTime,
      ),
    ...menfestList
      .map((menfest) => ({
        ...menfest,
        activityType: "menfest",
        activityTimestamp: getActivityTimestamp(menfest, "menfest"),
      }))
      .filter(
        (menfest) =>
          Number.isFinite(menfest.activityTimestamp) &&
          menfest.activityTimestamp >= sevenDaysAgoTime,
      ),
  ].sort((a, b) => b.activityTimestamp - a.activityTimestamp);

  const visibleActivities = showPengumumanModal
    ? liveActivities
    : liveActivities.slice(0, ANNOUNCEMENT_PAGE_SIZE);
  const remainingActivities = liveActivities.length - visibleActivities.length;

  const activeTugas = sourceTugas.filter((t) => isTugasAktif(t, nowMs));

  const urgentTasks = activeTugas
    .map((t) => {
      const parsed = parseTugasDeadline(t.deadline, nowMs);
      if (!parsed.isValid || parsed.timestamp === null) return null;
      return {
        ...t,
        deadlineTime: parsed.timestamp,
        diffDays: parsed.diffDays,
      };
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 space-y-12">
      {/* 1. HERO SECTION EDITORIAL (design.md Section 5.2) */}
      <section className="space-y-6">
        <div className="space-y-4">
          {/* Eyebrow Pill with Accent Dot */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              {classInfo.school || "UNIVERSITAS MITRA BANGSA"} · FTIA
            </span>
          </div>

          {/* Headline ExtraBold + Subtitle */}
          <div className="space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight leading-[1.08] text-[var(--text)] sm:text-5xl">
              {getTimeGreeting(nowMs)}, Warga FTIA
              <span className="text-[var(--accent)]">.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              {classInfo.name} — {classInfo.motto}. Semua jadwal kuliah, tugas,
              direktori mahasiswa per prodi, dan menfest dalam satu tempat yang
              bersih dan jujur.
            </p>
          </div>

          {/* CTA Group + Sticker Note */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setSelectedProdi?.("Semua");
                setActivePage("prodi");
              }}
              className="editorial-btn-primary px-6 py-3 text-sm"
            >
              Jelajahi Prodi & Anggota →
            </button>
            <button
              type="button"
              onClick={() => setActivePage("jadwal")}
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
            TA {classInfo.academicYear} · {prodiList.length} Program Studi ·{" "}
            {anggotaList.length} Mahasiswa · {activeTugas.length} Tugas Aktif
          </p>
        </div>
      </section>

      {/* SECTION 01: LIVE JADWAL KULIAH HARI INI */}
      <section className="space-y-4 border-t border-[var(--border)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
              01
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Jadwal Kuliah Hari Ini
            </h2>
          </div>
          <span className="sticker-note text-lg">
            update otomatis sesuai jam WIB!
          </span>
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
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
              02
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Ringkasan & Pintasan Fakultas
            </h2>
          </div>
          <span className="font-mono-tech text-xs text-[var(--muted)]">
            Statistik langsung
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            {
              num: "01",
              label: "Total Mahasiswa",
              value: anggotaList.length,
              highlight: false,
              action: () => {
                setSelectedProdi?.("Semua");
                setActivePage("prodi");
              },
            },
            {
              num: "02",
              label: "Program Studi",
              value: prodiList.length,
              highlight: false,
              action: () => {
                setSelectedProdi?.("Semua");
                setActivePage("prodi");
              },
            },
            {
              num: "03",
              label: "Ada Tugas",
              value: activeTugas.length,
              highlight: activeTugas.length > 0,
              action: () => setActivePage("tugas"),
            },
            {
              num: "04",
              label: "Ulang Tahun Bulan Ini",
              value: birthdayCount,
              highlight: false,
              action: () => setActivePage("prodi"),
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
                <span className="font-mono-tech text-xs text-[var(--muted)] transition-transform duration-150 group-hover:translate-x-0.5">
                  →
                </span>
              </div>
              <div>
                <div
                  className={`font-mono-tech text-2xl font-bold tracking-tight sm:text-3xl ${
                    stat.highlight
                      ? "text-[var(--accent)]"
                      : "text-[var(--text)]"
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
              setSelectedProdi?.("Semua");
              setActivePage("prodi");
            }}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            👥 Direktori Prodi & Anggota
          </button>
          <button
            type="button"
            onClick={() => setActivePage("jadwal")}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            📅 Cek Jadwal Kuliah
          </button>
          <button
            type="button"
            onClick={() => setActivePage("tugas")}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            📝 Daftar Tugas ({activeTugas.length})
          </button>
          <button
            type="button"
            onClick={() => setActivePage("menfest")}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            💌 Kirim Menfest
          </button>
          <button
            type="button"
            onClick={() => setActivePage("prodi")}
            className="editorial-btn-secondary px-4 py-2 text-xs"
          >
            🎂 Ulang Tahun Bulan Ini ({birthdayCount})
          </button>
        </div>
      </section>

      {/* SECTION 03: PILIHAN CEPAT MAHASISWA FTIA */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div>
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
              03
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
              Pilihan Cepat: Mahasiswa FTIA
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
            Kenali teman sekelas di berbagai program studi secara langsung.
          </p>
        </div>

        <div className="editorial-card p-5">
          {anggotaList.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted)]">
              Belum ada anggota terdaftar.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {anggotaList.slice(0, 6).map((mhs) => (
                <button
                  key={mhs.id || mhs.name}
                  type="button"
                  onClick={() => setSelectedStudentDetail(mhs)}
                  aria-label={`Lihat detail ${mhs.name}`}
                  className="group flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition-colors hover:border-[var(--muted)]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <img
                      src={mhs.photo}
                      alt={mhs.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(mhs.name || "user")}`;
                      }}
                      className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--card)] object-cover"
                      width={48}
                      height={48}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold leading-snug text-[var(--text)]">
                        {mhs.name}
                      </p>
                      <p className="truncate text-xs text-[var(--muted)]">
                        {mhs.prodi} · &ldquo;
                        {mhs.nickname ||
                          String(mhs.name || "Mahasiswa").split(" ")[0]}
                        &rdquo;
                      </p>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="shrink-0 rounded-full p-2 text-sm text-[var(--muted)] transition-colors group-hover:bg-[var(--card)] group-hover:text-[var(--text)]"
                  >
                    →
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 border-t border-[var(--border)] pt-4 text-center">
            <button
              type="button"
              onClick={() => setActivePage("prodi")}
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
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
              04
            </span>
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
              <h3 className="text-base font-bold text-[var(--text)]">
                Papan Pengumuman Fakultas
              </h3>
              <span className="sticker-note text-base">kabar terbaru!</span>
            </div>

            {liveActivities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-[var(--muted)]">
                <span className="mb-2 block text-2xl">☕</span>
                <p className="text-sm font-semibold">
                  Belum ada pengumuman atau aktivitas baru dalam 7 hari
                  terakhir.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {liveActivities
                  .slice(0, ANNOUNCEMENT_PAGE_SIZE)
                  .map((activity) => (
                    <AnnouncementItem
                      key={`${activity.activityType}-${activity.id}`}
                      activity={activity}
                    />
                  ))}

                {liveActivities.length > ANNOUNCEMENT_PAGE_SIZE && (
                  <div
                    className="accordion-grid"
                    data-open={showPengumumanModal ? "true" : "false"}
                  >
                    <div className="accordion-inner space-y-3">
                      {liveActivities
                        .slice(ANNOUNCEMENT_PAGE_SIZE)
                        .map((activity) => (
                          <AnnouncementItem
                            key={`${activity.activityType}-${activity.id}`}
                            activity={activity}
                          />
                        ))}
                    </div>
                  </div>
                )}

                {liveActivities.length > ANNOUNCEMENT_PAGE_SIZE && (
                  <button
                    type="button"
                    onClick={() => setShowPengumumanModal((prev) => !prev)}
                    className="editorial-btn-secondary w-full py-2.5 text-xs"
                  >
                    {showPengumumanModal
                      ? `↑ Sembunyikan (menampilkan ${liveActivities.length} pengumuman)`
                      : `Lihat Selengkapnya (${liveActivities.length} Pengumuman) →`}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Ulang Tahun Bulan Ini */}
          <div key="birthday" className="editorial-card space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text)]">
                🎂 Ulang Tahun Bulan Ini
              </h3>
            </div>
            <BirthdayWidget siswaList={anggotaList} />
          </div>
        </div>
      </section>

      {/* SECTION 05: DEADLINE TERDEKAT & MENFEST OF THE WEEK */}
      <section className="space-y-5 border-t border-[var(--border)] pt-10">
        <div className="flex items-baseline gap-3">
          <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
            05
          </span>
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl">
            Deadline Tugas & Pesan Terpopuler
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
          {/* Kolom Kiri: Deadline Tugas */}
          <div className="lg:col-span-2">
            <div key="deadline" className="editorial-card space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--text)]">
                  ⏰ Deadline Terdekat
                </h3>
                <button
                  type="button"
                  onClick={() => setActivePage("tugas")}
                  className="font-mono-tech text-xs font-bold text-[var(--accent)] hover:underline"
                >
                  Lihat Semua →
                </button>
              </div>

              {tugasLoading ? (
                <SkeletonJadwalList count={2} />
              ) : urgentTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] py-6 text-center text-xs text-[var(--muted)]">
                  Tidak ada deadline mendesak saat ini! 🎉
                </p>
              ) : (
                <div className="space-y-3">
                  {displayedUrgentTasks.map((t) => (
                    <CountdownCard key={t.id} tugas={t} />
                  ))}
                  {urgentTasks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setActivePage("tugas")}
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
              <div
                key="menfest-of-the-week"
                className="editorial-card flex flex-1 flex-col p-5 sm:p-6"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[var(--text)]">
                    💌 Pesan Terpopuler
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActivePage("menfest")}
                    className="font-mono-tech whitespace-nowrap text-xs font-bold text-[var(--accent)] hover:underline"
                  >
                    Buka Menfest →
                  </button>
                </div>
                <MenfestOfTheWeekCard
                  menfest={topMenfest}
                  onOpen={() => setActivePage("menfest")}
                />
              </div>
            ) : (
              <div className="editorial-card flex flex-1 flex-col p-5 sm:p-6">
                <h3 className="mb-3 text-base font-bold text-[var(--text)]">
                  💌 Pesan Terpopuler
                </h3>
                <p className="m-auto text-xs text-[var(--muted)]">
                  Belum ada pesan populer minggu ini.
                </p>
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
              <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
                06
              </span>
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
                  src={
                    item.photo ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || item.id)}`
                  }
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-14 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] object-cover"
                  width={56}
                  height={56}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || item.id)}`;
                  }}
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
            <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
              07
            </span>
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
              Galeri Kenangan Kelas{" "}
              <span className="font-medium text-[var(--muted)]">
                (Semester 1 — Lulus)
              </span>
            </h3>
            <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              Wadah penyimpanan bersama seluruh dokumentasi kegiatan, makrab,
              praktikum, dan momen kebersamaan kita dari awal masuk kuliah
              hingga wisuda nanti.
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

        {/* Grid Dokumentasi Foto (Masonry Layout) */}
        <div className="editorial-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--text)]">
              📸 Dokumentasi Kegiatan Terkini
            </h3>
            <span className="font-mono-tech text-[11px] text-[var(--muted)]">
              Klik foto untuk perbesar
            </span>
          </div>
          {galeri.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] py-10 text-center text-xs text-[var(--muted)]">
              Belum ada foto dokumentasi kegiatan saat ini.
            </p>
          ) : (
            <AdaptiveGaleriGrid
              items={galeri.slice(0, 8)}
              onSelectPhoto={setSelectedPhoto}
            />
          )}
        </div>
      </section>

      {/* SECTION 08: TENTANG CLASSHUB FTIA & TIM PENGEMBANG */}
      <Suspense fallback={null}>
        <TentangPengembang />
      </Suspense>

      {/* Lightbox Preview Foto Galeri */}
      {selectedPhoto &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={lightboxRef}
            className="fixed inset-0 z-[110] flex items-center justify-center overscroll-none p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Foto Galeri"
          >
            <div
              className="absolute inset-0 touch-none overscroll-none bg-black/90 backdrop-blur-md"
              onClick={() => setSelectedPhoto(null)}
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Tutup pratinjau foto"
              className="fixed top-4 right-4 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/75 text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              ✕
            </button>
            <div
              className="relative z-10 animate-modal-enter flex max-h-[88dvh] w-full max-w-4xl flex-col items-center gap-4 overflow-y-auto overscroll-contain touch-pan-y px-1 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || "Dokumentasi Kelas"}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/logo-ftia.webp";
                }}
                className="max-h-[70dvh] w-auto max-w-full rounded-2xl border border-white/10 object-contain shadow-2xl"
              />

              <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-zinc-900/80 px-5 py-3.5 text-center backdrop-blur-md">
                <div className="flex flex-wrap items-center justify-center gap-2 mb-1">
                  <span className="bg-orange-500/20 text-orange-400 border border-orange-500/30 text-[10px] font-semibold px-2.5 py-0.5 rounded-full">
                    {selectedPhoto.category || "Dokumentasi"}
                  </span>
                  {selectedPhoto.date && (
                    <span className="font-mono-tech text-[11px] text-zinc-400">
                      {selectedPhoto.date}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white sm:text-base">
                  {selectedPhoto.caption}
                </p>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Detail Mahasiswa (Terpusat di Mobile & Desktop) */}
      <ResponsiveModal
        isOpen={Boolean(selectedStudentDetail)}
        onClose={() => setSelectedStudentDetail(null)}
        maxWidth="max-w-sm"
        mobileLayout="center"
      >
        {selectedStudentDetail && (
          <div className="space-y-4 text-center">
            <div className="mx-auto h-24 w-24 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <img
                src={selectedStudentDetail.photo}
                alt={selectedStudentDetail.name}
                className="h-full w-full object-cover"
                width={96}
                height={96}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(selectedStudentDetail.name)}`;
                }}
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
                &ldquo;
                {selectedStudentDetail.nickname ||
                  String(selectedStudentDetail.name || "Mahasiswa").split(
                    " ",
                  )[0]}
                &rdquo;
                {selectedStudentDetail.nim &&
                  selectedStudentDetail.nim !== "-" &&
                  ` · NIM: ${selectedStudentDetail.nim}`}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
              <span className="font-mono-tech mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Quote & Motto
              </span>
              <p className="text-sm italic leading-relaxed text-[var(--text)]">
                &ldquo;
                {selectedStudentDetail.quote ||
                  "Fokus pada proses, hasil akan mengikuti alurnya."}
                &rdquo;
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
        )}
      </ResponsiveModal>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import AdminOverview from "../components/AdminOverview";
import ResponsiveModal from "../components/ResponsiveModal";
import { useToast } from "../context/ToastContext";
import { formatBirthdayIndo } from "../utils/birthday";
import {
  buildExcelFileName,
  buildExcelHtml,
  downloadExcel,
} from "../utils/csv";
import { useTheme } from "../context/ThemeContext";
import {
  filterAndSortActiveMenfest,
  formatMenfestDateTime,
} from "../utils/menfestDate";
import {
  getSupabaseConfig,
  signInAdmin,
  saveAnggota,
  saveSupabaseConfig,
  testSupabaseConnection,
  deleteAnggotaItem,
  deleteMenfestItem,
  getMenfestList,
  getTugasList,
  addTugas,
  updateTugasStatus,
  deleteTugasItem,
  getJadwalList,
  addJadwal,
  addJadwalBatch,
  deleteJadwalItem,
  getPengumumanList,
  addPengumuman,
  deletePengumumanItem,
  getGaleriList,
  saveGaleriList,
  deleteGaleriItem,
  getStrukturList,
  saveStrukturList,
  uploadStrukturPhoto,
  uploadAnggotaPhoto,
  getSupabaseClient,
  getWeeklyVisitors,
  getProdiList,
  addProdiItem,
  renameProdiItem,
  deleteProdiItem,
  getClassInfo,
  saveClassInfo,
} from "../lib/supabase";
import {
  JADWAL_UMIBA_S1_FTIA,
  JADWAL_UMIBA_ILKOM_STI,
  JADWAL_UMIBA_AKTUARIA,
} from "../data/jadwalUmibaPreset";
import { safeGet } from "../utils/storage";
import {
  classInfo as defaultClassInfo,
  defaultStruktur,
  galeri as defaultGaleri,
} from "../data/dummy";
import {
  TUGAS_STATUS_AKTIF,
  TUGAS_STATUS_SELESAI,
  getEffectiveTugasStatus,
  isTugasAktif,
  normalizeAdminTugasStatus,
  parseTugasDeadline,
} from "../utils/tugasStatus";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";

const sections = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "anggota", label: "Data Anggota", icon: "♙" },
  { id: "prodi", label: "Program Studi", icon: "⌘" },
  { id: "struktur", label: "Struktur Pengurus", icon: "structure" },
  { id: "menfest", label: "Moderasi Menfest", icon: "✉" },
  { id: "galeri", label: "Kelola Galeri", icon: "gallery" },
  { id: "pengumuman", label: "Kelola Pengumuman", icon: "announcement" },
  { id: "database", label: "Database", icon: "◈" },
  { id: "tugas", label: "Kelola Tugas", icon: "task" },
  { id: "jadwal", label: "Kelola Jadwal", icon: "calendar" },
  { id: "rekap", label: "Rekap & Export", icon: "rekap" },
  { id: "settings", label: "Pengaturan", icon: "settings" },
  { id: "security", label: "Keamanan Akun", icon: "lock" },
];

const JADWAL_HARI_ORDER = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

const PENGUMUMAN_KATEGORI = [
  "Umum",
  "Akademik",
  "Ujian",
  "Kegiatan",
  "Beasiswa",
  "Penting",
];

/**
 * Kompres foto galeri di browser agar ukuran tetap ringan (<250 KB) saat
 * disimpan ke Supabase maupun cache localStorage.
 */
const compressGalleryImage = (file, maxDimension = 1280, quality = 0.82) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = Math.max(img.width || 1, img.height || 1);
        const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outputType =
          file.type === "image/png" ? "image/webp" : "image/jpeg";
        const compressed = canvas.toDataURL(outputType, quality);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error("Foto gagal diproses."));
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error("Foto gagal dibaca."));
    reader.readAsDataURL(file);
  });

// Definisi kolom rekap dipisah dari komponen agar header & urutan nilai
// konsisten antara kartu rekap dan berkas Excel yang diunduh.
const rekapExport = {
  anggota: {
    baseName: "rekap_anggota",
    sheetName: "Data Mahasiswa",
    headers: [
      "NIM",
      "Nama Lengkap",
      "Panggilan",
      "Prodi",
      "Tanggal Lahir",
      "Instagram",
      "Quote",
    ],
    buildRows: (anggota) =>
      anggota.map((member) => [
        member.nim || "-",
        member.name || "",
        member.nickname || "",
        member.prodi || "",
        member.birthday ? formatBirthdayIndo(member.birthday) : "-",
        member.instagram || "-",
        member.quote || "",
      ]),
  },
  tugas: {
    baseName: "rekap_tugas",
    sheetName: "Rekap Tugas",
    headers: [
      "No",
      "Mata Kuliah",
      "Judul Tugas",
      "Deadline",
      "Status",
      "Deskripsi",
    ],
    buildRows: (tugas) =>
      tugas.map((item, index) => [
        index + 1,
        item.mapel || "-",
        item.judul || "-",
        item.deadline || "-",
        getEffectiveTugasStatus(item),
        item.deskripsi || "",
      ]),
  },
  jadwal: {
    baseName: "rekap_jadwal",
    sheetName: "Jadwal Kuliah",
    headers: ["Hari", "Jam", "Mata Kuliah", "Dosen", "Ruangan", "Prodi"],
    buildRows: (jadwal) =>
      jadwal
        .toSorted((a, b) => {
          const idxA = JADWAL_HARI_ORDER.indexOf(a.hari);
          const idxB = JADWAL_HARI_ORDER.indexOf(b.hari);
          return (
            (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB) ||
            String(a.jam || "").localeCompare(String(b.jam || ""))
          );
        })
        .map((item) => [
          item.hari || "-",
          item.jam || "-",
          item.mapel || "-",
          item.guru || "-",
          item.ruangan || "-",
          item.prodi || "Semua",
        ]),
  },
};

const exportRecapExcel = (kind, list) => {
  const config = rekapExport[kind];
  if (!config) throw new Error(`Jenis rekap tidak dikenal: ${kind}`);
  downloadExcel(
    buildExcelFileName(config.baseName),
    buildExcelHtml({
      sheetName: config.sheetName,
      headers: config.headers,
      rows: config.buildRows(list),
    }),
  );
};

const emptyMember = (prodi = "") => ({
  name: "",
  nickname: "",
  prodi,
  nim: "",
  birthday: "",
  quote: "",
  photo: "",
  instagram: "",
});

function Field({ label, children, className = "" }) {
  return (
    <label className={`block text-xs font-bold ${className}`}>
      <span className="mb-1.5 block opacity-80">{label}</span>
      {children}
    </label>
  );
}

function GalleryIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9" r="1.5" />
      <path
        d="m4 17 4.5-4.5 3.5 3 2.5-2.5L20 17.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StructureIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="9" y="3" width="6" height="5" rx="1" />
      <rect x="3" y="16" width="6" height="5" rx="1" />
      <rect x="15" y="16" width="6" height="5" rx="1" />
      <path
        d="M12 8v4m0 0H6v4m6-4h6v4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}

function TaskIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="m8.5 13 2.5 2.5 4.5-5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path
        d="M3 10h18M8 3v4M16 3v4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AnnouncementIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path
        d="m3 11 18-5v12L3 14v-3Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 16.8a3 3 0 1 1-5.8-1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RecapIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path
        d="M8 16v-4m4 4V8m4 8v-6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74-.02-1.25.4-1.51 1Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m16 17 5-5-5-5M21 12H9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StructurePhoto({ item }) {
  const fallback = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || item.id)}`;

  return (
    <img
      src={item.photo || fallback}
      alt={item.name || "Foto pengurus"}
      className="h-12 w-12 rounded-xl border border-[var(--border)] bg-[var(--card)] object-cover"
      onError={(event) => {
        event.currentTarget.onerror = null;
        event.currentTarget.src = fallback;
      }}
    />
  );
}

function StructureFileInput({ itemId, onChange, onNotify, onUploadingChange }) {
  const handleChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onUploadingChange?.(true);
    try {
      const { url, mode } = await uploadStrukturPhoto(file, itemId);
      onChange(url);
      onNotify?.(
        mode === "storage"
          ? "Foto berhasil diunggah ke Supabase Storage. Klik Simpan untuk menerapkan."
          : "Foto dikompres & siap disimpan ke Supabase Database. Klik Simpan untuk menerapkan.",
        "info",
      );
    } catch (err) {
      onNotify?.(err?.message || "Gagal mengunggah foto pengurus.", "error");
    } finally {
      onUploadingChange?.(false);
    }
  };

  return (
    <input
      type="file"
      accept="image/*"
      onChange={handleChange}
      className="sr-only"
    />
  );
}

function StructureCard({
  item,
  index,
  isDark,
  inputClass,
  onChange,
  onNotify,
  onUploadActiveChange,
}) {
  const [uploading, setUploading] = useState(false);

  const handleUploadingChange = (active) => {
    setUploading(active);
    onUploadActiveChange?.(active);
  };

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex items-center gap-3">
        <StructurePhoto item={item} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-[var(--text)]">
            {item.role}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            Posisi pengurus kelas
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <Field label="Nama mahasiswa *">
          <input
            value={item.name || ""}
            onChange={(event) => onChange(index, "name", event.target.value)}
            className={inputClass}
            placeholder="Nama mahasiswa"
          />
        </Field>
        <Field label="Jabatan *">
          <input
            value={item.role || ""}
            onChange={(event) => onChange(index, "role", event.target.value)}
            className={inputClass}
            placeholder="Jabatan"
          />
        </Field>
        <Field label="Foto">
          <div className="flex items-center gap-2 w-full">
            <input
              type="text"
              value={item.photo?.startsWith("data:") ? "" : item.photo || ""}
              onChange={(event) => onChange(index, "photo", event.target.value)}
              className={`${inputClass} min-w-0 flex-1`}
              placeholder={
                item.photo?.startsWith("data:")
                  ? "Foto terkompresi siap disimpan"
                  : "URL atau path foto (/logo-ftia.webp)"
              }
            />
            {item.photo && (
              <button
                type="button"
                onClick={() => onChange(index, "photo", "")}
                className={`shrink-0 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2.5 text-xs font-bold transition hover:bg-rose-500/20 ${isDark ? "text-rose-400" : "text-rose-700"}`}
              >
                Hapus
              </button>
            )}
            <label
              className={`shrink-0 cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                uploading ? "opacity-60 pointer-events-none" : ""
              } ${isDark ? "border-white/10 text-indigo-300 hover:bg-indigo-500/10" : "border-indigo-200 text-indigo-700 hover:bg-indigo-50"}`}
            >
              {uploading ? "Mengunggah..." : "Upload"}
              <StructureFileInput
                itemId={item.id}
                onChange={(photo) => onChange(index, "photo", photo)}
                onNotify={onNotify}
                onUploadingChange={handleUploadingChange}
              />
            </label>
          </div>
        </Field>
      </div>
    </article>
  );
}

function RecapCard({
  icon,
  title,
  description,
  countLabel,
  count,
  loading,
  buttonLabel,
  disabledReason,
  onExport,
}) {
  return (
    <section className="editorial-card editorial-card-hover flex flex-col p-5">
      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xl">
            {icon}
          </span>
          <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
            XLS
          </span>
        </div>
        <h2 className="mt-4 text-base font-extrabold text-[var(--text)]">
          {title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
          {description}
        </p>
        <div className="mt-5 flex items-end gap-2">
          <span className="font-mono-tech text-3xl font-bold tracking-tight text-[var(--text)]">
            {loading ? "…" : count}
          </span>
          <span className="pb-1 text-xs font-semibold text-[var(--muted)]">
            {countLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onExport}
          disabled={Boolean(disabledReason)}
          className="editorial-btn-primary mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span aria-hidden="true">↓</span> {buttonLabel}
        </button>
        {disabledReason && (
          <p className="mt-2 text-center text-[11px] text-[var(--muted)]">
            {disabledReason}
          </p>
        )}
      </div>
    </section>
  );
}

function StrukturSection({
  isDark,
  strukturList,
  strukturSaving,
  strukturUploadingCount,
  inputClass,
  panelClass,
  handleStrukturSubmit,
  handleStrukturReset,
  handleStrukturChange,
  onNotify,
  onUploadActiveChange,
}) {
  return (
    <section className={panelClass}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-black">Struktur Pengurus</h2>
          <p className={`mt-1 max-w-2xl text-xs leading-5 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
            Atur nama mahasiswa, jabatan, dan foto untuk Ketua Kelas dan Wakil
            Ketua Kelas.
          </p>
        </div>
        <span className={`inline-flex w-fit items-center rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold ${isDark ? "text-indigo-300" : "text-indigo-700"}`}>
          {strukturList.length} posisi
        </span>
      </div>
      <form onSubmit={handleStrukturSubmit}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {strukturList.map((item, index) => (
            <StructureCard
              key={item.id}
              item={item}
              index={index}
              isDark={isDark}
              inputClass={inputClass}
              onChange={handleStrukturChange}
              onNotify={onNotify}
              onUploadActiveChange={onUploadActiveChange}
            />
          ))}
        </div>
        <div
          className={`mt-6 flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end ${isDark ? "border-white/10" : "border-slate-200"}`}
        >
          <button
            type="button"
            disabled={strukturSaving || strukturUploadingCount > 0}
            onClick={handleStrukturReset}
            className="editorial-btn-secondary px-5 py-2.5 text-sm disabled:opacity-60"
          >
            Batalkan perubahan
          </button>
          <button
            type="submit"
            disabled={strukturSaving || strukturUploadingCount > 0}
            className="editorial-btn-primary px-5 py-2.5 text-sm disabled:opacity-60"
          >
            {strukturSaving
              ? "Menyimpan..."
              : strukturUploadingCount > 0
                ? "Mengunggah foto..."
                : "Simpan Struktur Pengurus"}
          </button>
        </div>
      </form>
    </section>
  );
}
export default function Admin({
  isLoggedIn,
  onLogin,
  onLogout,
  onBackToHome,
  anggotaList = [],
  onUpdateAnggota,
  prodiList = [],
  prodiMeta = { isSupabase: true, tableMissing: false },
  onUpdateProdi,
  menfestList = [],
  onUpdateMenfest,
  tugasList: externalTugasList,
  onUpdateTugas,
  jadwalList: externalJadwalList,
  onUpdateJadwal,
  classInfo = defaultClassInfo,
  classInfoMeta = { isSupabase: true, tableMissing: false },
  onUpdateClassInfo,
}) {
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginShakeKey, setLoginShakeKey] = useState(0);
  const [adminGreeting] = useState(() => {
    const hourStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      hour12: false,
    }).format(new Date());
    const hour = Number(hourStr);
    if (hour >= 4 && hour < 11) return "Selamat Pagi";
    if (hour >= 11 && hour < 15) return "Selamat Siang";
    if (hour >= 15 && hour < 18) return "Selamat Sore";
    return "Selamat Malam";
  });
  const [activeSection, setActiveSection] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const adminScrollRef = useRef(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 1023px)").matches
      : false,
  );
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem("admin_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("admin_sidebar_collapsed", String(isCollapsed));
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, [isCollapsed]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined;
    }
    const media = window.matchMedia("(max-width: 1023px)");
    const handleViewportChange = (event) => setIsMobileViewport(event.matches);
    media.addEventListener("change", handleViewportChange);
    return () => media.removeEventListener("change", handleViewportChange);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleEscape = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [sidebarOpen]);

  useBodyScrollLock(isLoggedIn && (!isMobileViewport || sidebarOpen));
  const toast = useToast();
  const [memberForm, setMemberForm] = useState(() =>
    emptyMember(prodiList[0] || ""),
  );
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [newProdiName, setNewProdiName] = useState("");
  const [editingProdiName, setEditingProdiName] = useState(null);
  const [editingProdiValue, setEditingProdiValue] = useState("");
  const [prodiSaving, setProdiSaving] = useState(false);
  const [prodiMissingTable, setProdiMissingTable] = useState(false);
  const [supaUrl, setSupaUrl] = useState(() => getSupabaseConfig().url || "");
  const [supaKey, setSupaKey] = useState(() => getSupabaseConfig().key || "");
  const [supaStatus, setSupaStatus] = useState(null);
  const [galeriList, setGaleriList] = useState(() => {
    const savedGallery = safeGet("classhub_galeri_data");
    return Array.isArray(savedGallery) ? savedGallery : defaultGaleri;
  });
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [editingGalleryId, setEditingGalleryId] = useState(null);
  const [memberPhotoUploading, setMemberPhotoUploading] = useState(false);
  const [memberSaving, setMemberSaving] = useState(false);
  const [gallerySaving, setGallerySaving] = useState(false);
  const [galleryFileReading, setGalleryFileReading] = useState(false);
  const [tugasSaving, setTugasSaving] = useState(false);
  const [pengumumanSaving, setPengumumanSaving] = useState(false);
  const [jadwalSaving, setJadwalSaving] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [menfestRefreshing, setMenfestRefreshing] = useState(false);
  const strukturDirtyRef = useRef(false);
  const [galleryForm, setGalleryForm] = useState({
    url: "",
    caption: "",
    date: "",
    fileName: "",
  });
  const [strukturList, setStrukturList] = useState(defaultStruktur);
  const [localTugasList, setLocalTugasList] = useState([]);
  const tugasList = Array.isArray(externalTugasList)
    ? externalTugasList
    : localTugasList;
  const tugasListRef = useRef(tugasList);
  useEffect(() => {
    tugasListRef.current = tugasList;
  }, [tugasList]);

  const onUpdateTugasRef = useRef(onUpdateTugas);
  useEffect(() => {
    onUpdateTugasRef.current = onUpdateTugas;
  }, [onUpdateTugas]);

  const applyTugasUpdate = useCallback((updater) => {
    const current = Array.isArray(tugasListRef.current)
      ? tugasListRef.current
      : [];
    const next = typeof updater === "function" ? updater(current) : updater;
    tugasListRef.current = next;
    if (onUpdateTugasRef.current) onUpdateTugasRef.current(next);
    else setLocalTugasList(next);
  }, []);

  const [tugasLoading, setTugasLoading] = useState(false);
  const [tugasForm, setTugasForm] = useState({
    prodi: prodiList[0] || "Semua",
    mapel: "",
    judul: "",
    deskripsi: "",
    deadline: "",
    status: TUGAS_STATUS_AKTIF,
    guru: "",
  });
  const [localJadwalList, setLocalJadwalList] = useState([]);
  const jadwalList = Array.isArray(externalJadwalList)
    ? externalJadwalList
    : localJadwalList;
  const jadwalListRef = useRef(jadwalList);
  useEffect(() => {
    jadwalListRef.current = jadwalList;
  }, [jadwalList]);

  const onUpdateJadwalRef = useRef(onUpdateJadwal);
  useEffect(() => {
    onUpdateJadwalRef.current = onUpdateJadwal;
  }, [onUpdateJadwal]);

  const applyJadwalUpdate = useCallback((updater) => {
    const current = Array.isArray(jadwalListRef.current)
      ? jadwalListRef.current
      : [];
    const next = typeof updater === "function" ? updater(current) : updater;
    jadwalListRef.current = next;
    if (onUpdateJadwalRef.current) onUpdateJadwalRef.current(next);
    else setLocalJadwalList(next);
  }, []);

  const [jadwalLoading, setJadwalLoading] = useState(false);
  const rekapFetchedRef = useRef(false);
  const [jadwalForm, setJadwalForm] = useState({
    hari: "Senin",
    prodi: prodiList[0] || "Semua",
    jam: "",
    mapel: "",
    guru: "",
    ruangan: "",
  });

  const [strukturSaving, setStrukturSaving] = useState(false);
  const [strukturUploadingCount, setStrukturUploadingCount] = useState(0);
  const defaultProdiChoice = prodiList[0] || "";
  const effectiveMemberProdi =
    !editingMemberId &&
    (!memberForm.prodi ||
      !prodiList.some(
        (prodi) => prodi.toLowerCase() === memberForm.prodi.toLowerCase(),
      ))
      ? defaultProdiChoice
      : memberForm.prodi;
  const effectiveTugasProdi =
    tugasForm.prodi === "Semua" ||
    prodiList.some(
      (prodi) =>
        prodi.toLowerCase() === String(tugasForm.prodi || "").toLowerCase(),
    )
      ? tugasForm.prodi
      : defaultProdiChoice || "Semua";
  const effectiveJadwalProdi =
    jadwalForm.prodi === "Semua" ||
    prodiList.some(
      (prodi) =>
        prodi.toLowerCase() === String(jadwalForm.prodi || "").toLowerCase(),
    )
      ? jadwalForm.prodi
      : defaultProdiChoice || "Semua";
  const [editInfoDraft, setEditInfoDraft] = useState(null);
  const editInfo = editInfoDraft || {
    name: classInfo.name || defaultClassInfo.name,
    school: classInfo.school || defaultClassInfo.school,
    motto: classInfo.motto || defaultClassInfo.motto,
  };
  const [classInfoSaving, setClassInfoSaving] = useState(false);
  const [classInfoMissingTable, setClassInfoMissingTable] = useState(false);
  const [registrationToggleSaving, setRegistrationToggleSaving] = useState(false);
  const [registrationColMissing, setRegistrationColMissing] = useState(false);

  const [pengumumanAdminList, setPengumumanAdminList] = useState([]);
  const [weeklyVisitors, setWeeklyVisitors] = useState([]);
  const [pengumumanAdminLoading, setPengumumanAdminLoading] = useState(false);
  const [pengumumanForm, setPengumumanForm] = useState({
    judul: "",
    isi: "",
    kategori: "Umum",
    penulis: "Admin Fakultas",
  });

  useEffect(() => {
    if (!isLoggedIn) return undefined;

    let isMounted = true;

    const syncStrukturFromSupabase = async (respectDirty = false) => {
      if (respectDirty && strukturDirtyRef.current) return;
      try {
        const res = await getStrukturList();
        if (!isMounted || (respectDirty && strukturDirtyRef.current)) return;
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const savedById = new Map(res.data.map((item) => [item?.id, item]));
          const normalizedStruktur = defaultStruktur.map((defaultItem) => ({
            ...defaultItem,
            ...(savedById.get(defaultItem.id) || {}),
            id: defaultItem.id,
            level: defaultItem.level,
          }));
          setStrukturList(normalizedStruktur);
        } else {
          setStrukturList(defaultStruktur);
        }
      } catch (err) {
        console.warn("Struktur Pengurus gagal dimuat dari Supabase:", err);
      }
    };

    syncStrukturFromSupabase(false);

    const client = getSupabaseClient();
    const strukturChannel = client
      ? client
          .channel("struktur-pengurus-admin-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "struktur_pengurus" },
            () => {
              syncStrukturFromSupabase(true);
            },
          )
          .subscribe()
      : null;

    getGaleriList()
      .then((res) => {
        if (isMounted && Array.isArray(res?.data)) {
          setGaleriList(res.data);
        }
      })
      .catch((err) => console.warn("Galeri gagal dimuat dari Supabase:", err));

    return () => {
      isMounted = false;
      if (client && strukturChannel) {
        client.removeChannel(strukturChannel);
      }
    };
  }, [isLoggedIn]);
  const onUpdateMenfestRef = useRef(onUpdateMenfest);
  useEffect(() => {
    onUpdateMenfestRef.current = onUpdateMenfest;
  }, [onUpdateMenfest]);

  useEffect(() => {
    if (!isLoggedIn) return undefined;
    let isMounted = true;

    const loadMenfest = async () => {
      try {
        const result = await getMenfestList();
        if (isMounted)
          onUpdateMenfestRef.current?.(
            filterAndSortActiveMenfest(
              Array.isArray(result?.data) ? result.data : [],
            ),
          );
      } catch (error) {
        console.warn("Menfest gagal dimuat di Admin:", error);
      }
    };

    // Muat saat Admin terautentikasi agar badge dan moderasi akurat tanpa loop callback.
    loadMenfest();
    return () => {
      isMounted = false;
    };
  }, [isLoggedIn]);

  const notify = useCallback(
    (message, type = "success") => {
      if (type === "error") {
        toast.error(message);
      } else if (type === "info") {
        toast.info(message);
      } else if (type === "warning") {
        toast.warning(message);
      } else {
        toast.success(message);
      }
    },
    [toast],
  );

  const onUpdateProdiRef = useRef(onUpdateProdi);
  useEffect(() => {
    onUpdateProdiRef.current = onUpdateProdi;
  }, [onUpdateProdi]);
  const onUpdateClassInfoRef = useRef(onUpdateClassInfo);
  useEffect(() => {
    onUpdateClassInfoRef.current = onUpdateClassInfo;
  }, [onUpdateClassInfo]);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (activeSection === "overview") {
      getWeeklyVisitors(7)
        .then((days) => setWeeklyVisitors(Array.isArray(days) ? days : []))
        .catch(() => setWeeklyVisitors([]));
      getPengumumanList()
        .then((result) =>
          setPengumumanAdminList(
            Array.isArray(result?.data) ? result.data : [],
          ),
        )
        .catch(() => {});
      if (tugasListRef.current.length === 0) {
        getTugasList()
          .then((result) =>
            applyTugasUpdate(Array.isArray(result?.data) ? result.data : []),
          )
          .catch(() => {});
      }
      if (jadwalListRef.current.length === 0) {
        getJadwalList()
          .then((result) =>
            applyJadwalUpdate(Array.isArray(result?.data) ? result.data : []),
          )
          .catch(() => {});
      }
    }
    if (activeSection === "menfest") {
      getMenfestList()
        .then((result) =>
          onUpdateMenfestRef.current?.(
            filterAndSortActiveMenfest(
              Array.isArray(result?.data) ? result.data : [],
            ),
          ),
        )
        .catch(() => {});
    }
    if (activeSection === "prodi") {
      getProdiList()
        .then((res) => {
          if (Array.isArray(res?.data)) {
            onUpdateProdiRef.current?.(res.data);
          }
          setProdiMissingTable(Boolean(res?.tableMissing));
        })
        .catch(() => {});
    }
    if (activeSection === "settings" || activeSection === "anggota") {
      getClassInfo()
        .then((res) => {
          if (res?.data) {
            onUpdateClassInfoRef.current?.(res.data);
          }
          setClassInfoMissingTable(Boolean(res?.tableMissing));
          setRegistrationColMissing(Boolean(res?.registrationColumnMissing));
        })
        .catch(() => {});
    }
    if (activeSection === "tugas") {
      getTugasList()
        .then((result) =>
          applyTugasUpdate(Array.isArray(result?.data) ? result.data : []),
        )
        .catch((error) => {
          applyTugasUpdate([]);
          notify(error.message || "Tugas gagal dimuat.", "error");
        })
        .finally(() => setTugasLoading(false));
    }
    if (activeSection === "pengumuman") {
      getPengumumanList()
        .then((result) =>
          setPengumumanAdminList(
            Array.isArray(result?.data) ? result.data : [],
          ),
        )
        .catch((error) => {
          setPengumumanAdminList([]);
          notify(error.message || "Pengumuman gagal dimuat.", "error");
        })
        .finally(() => setPengumumanAdminLoading(false));
    }
    if (activeSection === "jadwal") {
      getJadwalList()
        .then((result) =>
          applyJadwalUpdate(Array.isArray(result?.data) ? result.data : []),
        )
        .catch((error) => {
          applyJadwalUpdate([]);
          notify(error.message || "Jadwal gagal dimuat.", "error");
        })
        .finally(() => setJadwalLoading(false));
    }
    if (activeSection !== "rekap") {
      // Kunjungan berikutnya ke halaman rekap memuat ulang data terbaru.
      rekapFetchedRef.current = false;
      return;
    }
    if (!rekapFetchedRef.current) {
      // Satu kali per kunjungan: kartu rekap harus memakai data terkini, tetapi
      // jangan mengulang fetch saat daftar kosong (mis. Supabase error).
      rekapFetchedRef.current = true;
      getTugasList()
        .then((result) =>
          applyTugasUpdate(Array.isArray(result?.data) ? result.data : []),
        )
        .catch((error) => {
          applyTugasUpdate([]);
          notify(error.message || "Tugas gagal dimuat.", "error");
        })
        .finally(() => setTugasLoading(false));
      getJadwalList()
        .then((result) =>
          applyJadwalUpdate(Array.isArray(result?.data) ? result.data : []),
        )
        .catch((error) => {
          applyJadwalUpdate([]);
          notify(error.message || "Jadwal gagal dimuat.", "error");
        })
        .finally(() => setJadwalLoading(false));
    }
  }, [activeSection, isLoggedIn, applyTugasUpdate, applyJadwalUpdate, notify]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    const { error } = await signInAdmin(email.trim(), password);
    setLoginLoading(false);

    if (error) {
      const msg = error.message || "Email atau password tidak valid.";
      setLoginError(msg);
      setLoginShakeKey((prev) => prev + 1);
      notify(msg, "error");
      return;
    }

    onLogin();
    setPassword("");
    notify("Login berhasil. Selamat datang di Admin Dashboard.", "success");
  };
  const renderStructureIcon = (icon) => {
    if (icon === "gallery") return <GalleryIcon />;
    if (icon === "structure") return <StructureIcon />;
    if (icon === "lock") return <LockIcon />;
    if (icon === "task") return <TaskIcon />;
    if (icon === "calendar") return <CalendarIcon />;
    if (icon === "announcement") return <AnnouncementIcon />;
    if (icon === "rekap") return <RecapIcon />;
    if (icon === "settings") return <SettingsIcon />;
    return icon;
  };

  const navigate = (section) => {
    if (section !== activeSection) {
      if (section === "tugas") setTugasLoading(true);
      if (section === "pengumuman") setPengumumanAdminLoading(true);
      if (section === "jadwal") setJadwalLoading(true);
      if (section === "rekap" && !rekapFetchedRef.current) {
        setTugasLoading(true);
        setJadwalLoading(true);
      }
    }
    setActiveSection(section);
    setSidebarOpen(false);
  };

  const resetMemberForm = () => {
    setMemberForm(emptyMember(prodiList[0] || ""));
    setEditingMemberId(null);
  };

  const handleMemberPhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      return notify("File harus berupa gambar JPG, PNG, atau WebP.", "error");
    }
    if (file.size > 5 * 1024 * 1024) {
      return notify("Ukuran foto maksimal 5 MB.", "error");
    }

    setMemberPhotoUploading(true);
    try {
      const result = await uploadAnggotaPhoto(
        file,
        memberForm.name.trim() || "mahasiswa",
      );
      setMemberForm((previous) => ({
        ...previous,
        photo: result.url,
      }));
      notify(
        result.mode === "storage"
          ? "Foto anggota terkompres & diunggah ke Storage."
          : "Foto anggota berhasil dikompres.",
      );
    } catch (error) {
      notify(error?.message || "Gagal memproses foto anggota.", "error");
    } finally {
      setMemberPhotoUploading(false);
    }
  };
  const handleMemberSubmit = async (event) => {
    event.preventDefault();
    if (memberSaving || memberPhotoUploading) return;
    if (
      !memberForm.name.trim() ||
      !memberForm.quote.trim() ||
      !effectiveMemberProdi
    ) {
      notify("Nama, prodi, dan quote wajib diisi.", "error");
      return;
    }

    setMemberSaving(true);
    try {
      const record = await saveAnggota({
        ...memberForm,
        prodi: effectiveMemberProdi,
        id: editingMemberId || undefined,
        name: memberForm.name.trim(),
        nickname:
          memberForm.nickname.trim() || memberForm.name.trim().split(" ")[0],
        nim: memberForm.nim.trim() || "-",
        quote: memberForm.quote.trim(),
        photo: memberForm.photo.trim() || undefined,
        instagram: memberForm.instagram.trim(),
      });
      const nextList = editingMemberId
        ? anggotaList.map((member) =>
            String(member.id) === String(record.id) ? record : member,
          )
        : [record, ...anggotaList];
      onUpdateAnggota(nextList);
      notify(
        editingMemberId
          ? "Data anggota berhasil diperbarui."
          : "Anggota baru berhasil ditambahkan.",
      );
      resetMemberForm();
    } catch (error) {
      notify(error.message || "Data anggota gagal disimpan.", "error");
    } finally {
      setMemberSaving(false);
    }
  };

  const handleDeleteMember = async (id) => {
    if (!window.confirm("Hapus data anggota ini?")) return;
    try {
      await deleteAnggotaItem(id);
      onUpdateAnggota(
        anggotaList.filter((member) => String(member.id) !== String(id)),
      );
      if (String(editingMemberId) === String(id)) {
        resetMemberForm();
      }
      notify("Data anggota berhasil dihapus.");
    } catch (error) {
      notify(error.message || "Data anggota gagal dihapus.", "error");
    }
  };

  const handleAddProdi = async () => {
    const name = newProdiName.trim();
    if (!name || prodiSaving) return;
    if (prodiList.some((prodi) => prodi.toLowerCase() === name.toLowerCase())) {
      notify("Program studi tersebut sudah ada.", "error");
      return;
    }

    setProdiSaving(true);
    try {
      const updated = await addProdiItem(name);
      if (Array.isArray(updated?.data)) {
        onUpdateProdi?.(updated.data);
      }
      setProdiMissingTable(Boolean(updated?.tableMissing));
      setNewProdiName("");
      notify("Program studi berhasil disimpan ke Supabase.");
    } catch (error) {
      notify(error.message || "Gagal menambah program studi.", "error");
    } finally {
      setProdiSaving(false);
    }
  };

  const handleStartEditProdi = (name) => {
    setEditingProdiName(name);
    setEditingProdiValue(name);
  };

  const handleCancelEditProdi = () => {
    setEditingProdiName(null);
    setEditingProdiValue("");
  };

  const handleSaveEditProdi = async (oldName) => {
    const newName = editingProdiValue.trim();
    if (!newName || prodiSaving) return;
    if (newName === oldName) {
      handleCancelEditProdi();
      return;
    }

    setProdiSaving(true);
    try {
      const res = await renameProdiItem(oldName, newName);
      if (res) {
        if (Array.isArray(res.prodi?.data)) {
          onUpdateProdi?.(res.prodi.data);
        }
        if (Array.isArray(res.anggota)) {
          onUpdateAnggota?.(res.anggota);
        }
        if (Array.isArray(res.jadwal)) {
          applyJadwalUpdate(res.jadwal);
        }
        if (Array.isArray(res.tugas)) {
          applyTugasUpdate(res.tugas);
        }
        setMemberForm((prev) =>
          prev.prodi?.trim().toLowerCase() === oldName.toLowerCase()
            ? { ...prev, prodi: newName }
            : prev,
        );
        setTugasForm((prev) =>
          prev.prodi?.trim().toLowerCase() === oldName.toLowerCase()
            ? { ...prev, prodi: newName }
            : prev,
        );
        setJadwalForm((prev) =>
          prev.prodi?.trim().toLowerCase() === oldName.toLowerCase()
            ? { ...prev, prodi: newName }
            : prev,
        );

        const totalSynced =
          (res.counts?.anggota || 0) +
          (res.counts?.jadwal || 0) +
          (res.counts?.tugas || 0);
        notify(
          totalSynced > 0
            ? `Prodi diubah menjadi "${newName}" & ${totalSynced} data terkait ikut tersinkron.`
            : `Program studi berhasil diubah menjadi "${newName}".`,
        );
      }
      handleCancelEditProdi();
    } catch (error) {
      notify(error.message || "Gagal mengubah nama program studi.", "error");
    } finally {
      setProdiSaving(false);
    }
  };

  const handleDeleteProdi = async (name) => {
    if (prodiSaving) return;
    const matchLower = name.toLowerCase();
    const relatedAnggota = anggotaList.filter(
      (member) =>
        String(member.prodi || "").trim().toLowerCase() === matchLower,
    ).length;
    const relatedJadwal = safeJadwalList.filter(
      (item) => String(item.prodi || "").trim().toLowerCase() === matchLower,
    ).length;
    const relatedTugas = safeTugasList.filter(
      (item) => String(item.prodi || "").trim().toLowerCase() === matchLower,
    ).length;
    const relatedTotal = relatedAnggota + relatedJadwal + relatedTugas;
    const confirmMessage =
      relatedTotal > 0
        ? `Hapus program studi "${name}"? Masih ada ${relatedAnggota} anggota, ${relatedJadwal} jadwal, dan ${relatedTugas} tugas terkait (disarankan Edit Nama jika hanya ingin mengganti nama).`
        : `Hapus program studi "${name}"?`;
    if (!window.confirm(confirmMessage)) return;

    setProdiSaving(true);
    try {
      const updated = await deleteProdiItem(name);
      const nextProdiList = Array.isArray(updated?.data)
        ? updated.data
        : prodiList.filter((p) => p.toLowerCase() !== matchLower);
      if (Array.isArray(updated?.data)) {
        onUpdateProdi?.(updated.data);
      }
      const fallbackProdi = nextProdiList[0] || "";
      setMemberForm((prev) =>
        prev.prodi?.trim().toLowerCase() === matchLower
          ? { ...prev, prodi: fallbackProdi }
          : prev,
      );
      setTugasForm((prev) =>
        prev.prodi?.trim().toLowerCase() === matchLower
          ? { ...prev, prodi: fallbackProdi || "Semua" }
          : prev,
      );
      setJadwalForm((prev) =>
        prev.prodi?.trim().toLowerCase() === matchLower
          ? { ...prev, prodi: fallbackProdi || "Semua" }
          : prev,
      );
      if (editingProdiName === name) {
        handleCancelEditProdi();
      }
      notify("Program studi berhasil dihapus dari Supabase.");
    } catch (error) {
      notify(error.message || "Gagal menghapus program studi.", "error");
    } finally {
      setProdiSaving(false);
    }
  };

  const handleRefreshMenfest = async () => {
    if (menfestRefreshing) return;
    setMenfestRefreshing(true);
    try {
      const result = await getMenfestList();
      onUpdateMenfest?.(
        filterAndSortActiveMenfest(
          Array.isArray(result?.data) ? result.data : [],
        ),
      );
      notify("Daftar Menfest diperbarui.", "info");
    } catch (error) {
      notify(error?.message || "Gagal memuat ulang Menfest.", "error");
    } finally {
      setMenfestRefreshing(false);
    }
  };

  const handleDeleteMenfest = async (id) => {
    if (!window.confirm("Hapus pesan Menfest ini?")) return;
    try {
      await deleteMenfestItem(id);
      onUpdateMenfest?.(
        menfestList.filter((item) => String(item.id) !== String(id)),
      );
      notify("Pesan Menfest berhasil dihapus.");
    } catch (error) {
      notify(error.message || "Pesan Menfest gagal dihapus.", "error");
    }
  };

  const handleTestSupabase = async () => {
    setSupaStatus({ loading: true });
    const result = await testSupabaseConnection(supaUrl, supaKey);
    setSupaStatus(
      result.success
        ? {
            success: true,
            message: result.warning || "Koneksi Supabase berhasil.",
          }
        : { success: false, message: `Koneksi gagal: ${result.error}` },
    );
  };

  const handleSaveSupabase = () => {
    try {
      saveSupabaseConfig(supaUrl, supaKey);
      setSupaStatus(null);
      notify("Konfigurasi Supabase berhasil disimpan.");
    } catch (error) {
      notify(error?.message || "Konfigurasi Supabase tidak valid.", "error");
    }
  };

  const persistGallery = async (nextList) => {
    const result = await saveGaleriList(nextList);
    setGaleriList(result?.data || nextList);
    return result;
  };

  const openGalleryForm = (item = null) => {
    setEditingGalleryId(item?.id || null);
    setGalleryForm(
      item
        ? {
            url: item.url || "",
            caption: item.caption || "",
            date: item.date || "",
            fileName: item.fileName || "Foto tersimpan",
          }
        : { url: "", caption: "", date: "", fileName: "" },
    );
    setGalleryModalOpen(true);
  };

  const handleGalleryFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      notify("File yang dipilih harus berupa gambar JPG, PNG, atau WebP.", "error");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Ukuran foto maksimal 5 MB.", "error");
      event.target.value = "";
      return;
    }
    setGalleryFileReading(true);
    try {
      const compressedUrl = await compressGalleryImage(file);
      setGalleryForm((prev) => ({
        ...prev,
        url: compressedUrl,
        fileName: file.name,
      }));
    } catch {
      notify("Foto gagal dibaca. Silakan coba lagi.", "error");
    } finally {
      setGalleryFileReading(false);
      event.target.value = "";
    }
  };

  const handleGallerySubmit = async (event) => {
    event.preventDefault();
    if (gallerySaving || galleryFileReading) return;
    if (!galleryForm.url || !galleryForm.caption.trim()) {
      notify("Pilih foto dan isi judul kegiatan terlebih dahulu.", "error");
      return;
    }
    if (!editingGalleryId && galeriList.length >= 6) {
      notify(
        "Batas maksimal 6 foto telah tercapai! Hapus atau edit foto yang ada untuk menggantinya.",
        "error",
      );
      return;
    }
    const existingItem = editingGalleryId
      ? galeriList.find((item) => String(item.id) === String(editingGalleryId))
      : null;
    const record = {
      id: editingGalleryId ? String(editingGalleryId) : `galeri_${Date.now()}`,
      url: galleryForm.url,
      fileName: galleryForm.fileName,
      caption: galleryForm.caption.trim(),
      date: galleryForm.date.trim(),
      created_at: existingItem?.created_at || new Date().toISOString(),
    };
    const nextList = editingGalleryId
      ? galeriList.map((item) =>
          String(item.id) === String(editingGalleryId) ? record : item,
        )
      : [record, ...galeriList];
    setGallerySaving(true);
    try {
      await persistGallery(nextList);
      setGalleryModalOpen(false);
      notify(
        editingGalleryId
          ? "Foto galeri berhasil diedit & disinkronkan."
          : "Foto galeri berhasil ditambahkan & disinkronkan.",
      );
    } catch (error) {
      notify(error?.message || "Gagal menyimpan galeri ke Supabase.", "error");
    } finally {
      setGallerySaving(false);
    }
  };

  const handleDeleteGallery = async (id) => {
    if (!window.confirm("Hapus foto galeri ini?")) return;
    const remaining = galeriList.filter(
      (item) => String(item.id) !== String(id),
    );
    try {
      await deleteGaleriItem(id, remaining);
      setGaleriList(remaining);
      notify("Foto galeri berhasil dihapus.");
    } catch (error) {
      notify(
        error?.message || "Gagal menghapus foto galeri dari Supabase.",
        "error",
      );
    }
  };

  const handleStrukturChange = (index, field, value) => {
    strukturDirtyRef.current = true;
    setStrukturList((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleStrukturSubmit = async (event) => {
    event.preventDefault();
    if (strukturSaving || strukturUploadingCount > 0) return;
    if (strukturList.some((item) => !item.name?.trim() || !item.role?.trim())) {
      notify(
        "Nama mahasiswa dan jabatan wajib diisi untuk semua posisi.",
        "error",
      );
      return;
    }
    setStrukturSaving(true);
    const nextList = strukturList.map((item) => ({
      ...item,
      name: item.name.trim(),
      role: item.role.trim(),
      photo:
        item.photo?.trim() ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name.trim())}`,
    }));

    try {
      const { data } = await saveStrukturList(nextList);
      const savedById = new Map(
        (data || nextList).map((item) => [item?.id, item]),
      );
      const merged = defaultStruktur.map((defaultItem) => ({
        ...defaultItem,
        ...(savedById.get(defaultItem.id) || {}),
        id: defaultItem.id,
        level: defaultItem.level,
      }));
      setStrukturList(merged);
      strukturDirtyRef.current = false;
      notify(
        "Struktur Pengurus berhasil disimpan ke Supabase Cloud!",
        "success",
      );
    } catch (error) {
      notify(
        error?.message || "Gagal menyimpan Struktur Pengurus ke Supabase.",
        "error",
      );
    } finally {
      setStrukturSaving(false);
    }
  };

  const handleStrukturReset = async () => {
    if (strukturSaving || strukturUploadingCount > 0) return;
    try {
      const res = await getStrukturList();
      if (Array.isArray(res?.data) && res.data.length > 0) {
        const savedById = new Map(res.data.map((item) => [item?.id, item]));
        setStrukturList(
          defaultStruktur.map((defaultItem) => ({
            ...defaultItem,
            ...(savedById.get(defaultItem.id) || {}),
            id: defaultItem.id,
            level: defaultItem.level,
          })),
        );
      } else {
        setStrukturList(defaultStruktur.map((item) => ({ ...item })));
      }
    } catch {
      setStrukturList(defaultStruktur.map((item) => ({ ...item })));
    }
    strukturDirtyRef.current = false;
    notify("Perubahan struktur dibatalkan.", "info");
  };
  const handleTugasSubmit = async (event) => {
    event.preventDefault();
    if (tugasSaving) return;
    if (
      !tugasForm.mapel.trim() ||
      !tugasForm.judul.trim() ||
      !tugasForm.deskripsi.trim()
    )
      return notify("Mapel, judul, dan deskripsi wajib diisi.", "error");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tugasForm.deadline))
      return notify("Deadline wajib berformat YYYY-MM-DD.", "error");
    setTugasSaving(true);
    try {
      const record = await addTugas({
        ...tugasForm,
        prodi: effectiveTugasProdi,
        mapel: tugasForm.mapel.trim(),
        judul: tugasForm.judul.trim(),
        deskripsi: tugasForm.deskripsi.trim(),
        guru: tugasForm.guru.trim(),
      });
      applyTugasUpdate((previous) => [record, ...previous]);
      setTugasForm((previous) => ({
        ...previous,
        mapel: "",
        judul: "",
        deskripsi: "",
        deadline: "",
        guru: "",
      }));
      notify("Tugas berhasil ditambahkan.");
    } catch (error) {
      notify(error.message || "Tugas gagal ditambahkan.", "error");
    } finally {
      setTugasSaving(false);
    }
  };
  const handleTugasStatusChange = async (id, status) => {
    try {
      const updated = await updateTugasStatus(id, status);
      const nextStatus =
        typeof updated === "string" ? updated : updated?.status || status;
      applyTugasUpdate((previous) =>
        previous.map((item) =>
          String(item.id) === String(id)
            ? { ...item, status: nextStatus }
            : item,
        ),
      );
      notify("Status tugas diperbarui.");
    } catch (error) {
      notify(error.message || "Status tugas gagal diperbarui.", "error");
    }
  };
  const handleDeleteTugas = async (id) => {
    if (!window.confirm("Hapus tugas ini?")) return;
    try {
      await deleteTugasItem(id);
      applyTugasUpdate((previous) =>
        previous.filter((item) => String(item.id) !== String(id)),
      );
      notify("Tugas berhasil dihapus.");
    } catch (error) {
      notify(error.message || "Tugas gagal dihapus.", "error");
    }
  };
  const handlePengumumanSubmit = async (event) => {
    event.preventDefault();
    if (pengumumanSaving) return;
    if (!pengumumanForm.judul.trim())
      return notify("Judul pengumuman wajib diisi.", "error");
    setPengumumanSaving(true);
    try {
      const record = await addPengumuman({
        judul: pengumumanForm.judul.trim(),
        isi: pengumumanForm.isi.trim(),
        kategori: pengumumanForm.kategori,
        penulis: pengumumanForm.penulis.trim(),
      });
      setPengumumanAdminList((previous) => [record, ...previous]);
      setPengumumanForm((previous) => ({
        ...previous,
        judul: "",
        isi: "",
      }));
      // Beranda mendengarkan event ini agar papan pengumuman langsung segar.
      window.dispatchEvent(new Event("classhub:pengumuman-updated"));
      notify("Pengumuman berhasil diterbitkan.");
    } catch (error) {
      notify(error.message || "Pengumuman gagal diterbitkan.", "error");
    } finally {
      setPengumumanSaving(false);
    }
  };
  const handleDeletePengumuman = async (id) => {
    if (!window.confirm("Hapus pengumuman ini?")) return;
    try {
      await deletePengumumanItem(id);
      setPengumumanAdminList((previous) =>
        previous.filter((item) => String(item.id) !== String(id)),
      );
      window.dispatchEvent(new Event("classhub:pengumuman-updated"));
      notify("Pengumuman berhasil dihapus.");
    } catch (error) {
      notify(error.message || "Pengumuman gagal dihapus.", "error");
    }
  };
  const handleJadwalSubmit = async (event) => {
    event.preventDefault();
    if (jadwalSaving) return;
    if (!jadwalForm.hari || !jadwalForm.mapel.trim() || !jadwalForm.jam.trim())
      return notify("Hari, mapel, dan jam wajib diisi.", "error");
    setJadwalSaving(true);
    try {
      const record = await addJadwal({
        ...jadwalForm,
        prodi: effectiveJadwalProdi,
        mapel: jadwalForm.mapel.trim(),
        jam: jadwalForm.jam.trim(),
        guru: jadwalForm.guru.trim(),
        ruangan: jadwalForm.ruangan.trim(),
      });
      applyJadwalUpdate((previous) => [record, ...previous]);
      setJadwalForm((previous) => ({
        ...previous,
        jam: "",
        mapel: "",
        guru: "",
        ruangan: "",
      }));
      notify("Jadwal berhasil ditambahkan.");
    } catch (error) {
      notify(error.message || "Jadwal gagal ditambahkan.", "error");
    } finally {
      setJadwalSaving(false);
    }
  };

  const handleLoadTemplateUmiba = async (presetKey = "all") => {
    if (templateLoading) return;
    const presetMap = {
      all: {
        label: "Semua Prodi (STI, ILKOM & Aktuaria — 10 MK)",
        items: JADWAL_UMIBA_S1_FTIA,
      },
      ilkom_sti: {
        label: "STI & Ilmu Komputer (8 MK di 303 LAB)",
        items: JADWAL_UMIBA_ILKOM_STI,
      },
      aktuaria: {
        label: "Ilmu Aktuaria (6 Gabung + 2 MK di 301 Pusat)",
        items: JADWAL_UMIBA_AKTUARIA,
      },
    };
    const selected = presetMap[presetKey] || presetMap.all;

    const toSignature = (item) =>
      `${String(item.hari || "")
        .trim()
        .toLowerCase()}|${String(item.jam || "").replace(/\s+/g, "")}|${String(
        item.mapel || "",
      )
        .trim()
        .toLowerCase()}|${String(item.prodi || "Semua")
        .trim()
        .toLowerCase()}`;

    const existingSignatures = new Set(jadwalList.map(toSignature));
    const uniqueItems = selected.items.filter(
      (item) => !existingSignatures.has(toSignature(item)),
    );

    if (uniqueItems.length === 0) {
      notify(
        `Seluruh jadwal template "${selected.label}" sudah ada di daftar.`,
        "success",
      );
      return;
    }

    if (
      !window.confirm(
        `Muat ${uniqueItems.length} jadwal baru dari template "${selected.label}"? Jadwal yang sudah ada tidak akan diduplikasi.`,
      )
    )
      return;
    setTemplateLoading(true);
    try {
      const records = await addJadwalBatch(uniqueItems);
      applyJadwalUpdate((previous) => [...records, ...previous]);
      notify(`${records.length} jadwal template berhasil dimuat.`, "success");
    } catch (error) {
      notify(error.message || "Template gagal dimuat.", "error");
    } finally {
      setTemplateLoading(false);
    }
  };
  const handleDeleteJadwal = async (id) => {
    if (!window.confirm("Hapus jadwal ini?")) return;
    try {
      await deleteJadwalItem(id);
      applyJadwalUpdate((previous) =>
        previous.filter((item) => String(item.id) !== String(id)),
      );
      notify("Jadwal berhasil dihapus.");
    } catch (error) {
      notify(error.message || "Jadwal gagal dihapus.", "error");
    }
  };

  const handleSaveInfo = async (event) => {
    event.preventDefault();
    if (classInfoSaving) return;
    setClassInfoSaving(true);
    try {
      const saved = await saveClassInfo({
        ...classInfo,
        ...editInfo,
      });
      if (saved?.data) {
        onUpdateClassInfo?.(saved.data);
      }
      setEditInfoDraft(null);
      setClassInfoMissingTable(false);
      setRegistrationColMissing(false);
      notify("Pengaturan website berhasil disimpan ke Supabase.");
    } catch (error) {
      notify(
        error?.message || "Gagal menyimpan pengaturan website ke Supabase.",
        "error",
      );
    } finally {
      setClassInfoSaving(false);
    }
  };

  const handleToggleSelfRegistration = async () => {
    if (registrationToggleSaving) return;
    const nextEnabled = !(classInfo?.allowMemberRegistration !== false);
    setRegistrationToggleSaving(true);
    try {
      const saved = await saveClassInfo({
        ...classInfo,
        allowMemberRegistration: nextEnabled,
      });
      if (saved?.data) {
        onUpdateClassInfo?.(saved.data);
      }
      setEditInfoDraft(null);
      setRegistrationColMissing(false);
      notify(
        nextEnabled
          ? "Pendaftaran mandiri anggota dibuka untuk mahasiswa."
          : "Pendaftaran mandiri anggota ditutup di semua perangkat.",
      );
    } catch (error) {
      notify(
        error?.message || "Gagal mengubah status pendaftaran mandiri.",
        "error",
      );
    } finally {
      setRegistrationToggleSaving(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <section className="min-h-screen w-full flex items-center justify-center bg-[var(--bg)] px-5 py-6 sm:p-6 overflow-y-auto">
        <div className="w-full max-w-[400px] lg:max-w-4xl grid grid-cols-1 lg:grid-cols-2 rounded-2xl lg:rounded-3xl overflow-hidden border border-white/10 bg-zinc-950/90 backdrop-blur-2xl shadow-2xl">
          {/* PANEL KIRI: Sapaan Interaktif & Reaktif Error */}
          <div
            key={loginShakeKey}
            className={`relative flex flex-col justify-between gap-3 lg:gap-6 overflow-hidden p-4 sm:p-5 lg:p-10 border-b lg:border-b-0 lg:border-r transition-colors duration-300 ${
              loginError
                ? "animate-shake border-rose-500/30 bg-gradient-to-br from-rose-950/45 via-zinc-950 to-zinc-950"
                : "border-white/10 bg-gradient-to-br from-orange-950/30 via-zinc-950 to-zinc-950"
            }`}
          >
            {/* Ambient Glow Blur */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full blur-3xl transition-colors duration-500 ${
                loginError ? "bg-rose-500/20" : "bg-orange-500/20"
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full blur-3xl transition-colors duration-500 ${
                loginError ? "bg-rose-600/15" : "bg-amber-500/10"
              }`}
            />

            {/* Status Badge Reaktif */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span
                className={`font-mono-tech inline-flex items-center gap-2 rounded-full border px-2.5 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-semibold transition-all duration-300 ${
                  loginError
                    ? "border-rose-500/30 bg-rose-500/15 text-rose-300"
                    : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      loginError ? "bg-rose-400" : "bg-emerald-400"
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      loginError ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                  />
                </span>
                <span>
                  {loginError
                    ? "Akses Ditolak • Email atau Password Salah!"
                    : "Sistem Autentikasi Siap"}
                </span>
              </span>
            </div>

            {/* Ikon Berdenyut & Sapaan Dinamis */}
            <div className="relative z-10 space-y-2.5 lg:space-y-4">
              <div className="flex items-center gap-3 lg:block lg:space-y-4">
                <div
                  className={`inline-flex h-10 w-10 lg:h-14 lg:w-14 shrink-0 items-center justify-center rounded-xl lg:rounded-2xl border backdrop-blur-md transition-colors duration-300 ${
                    loginError
                      ? "border-rose-500/30 bg-rose-500/15 text-rose-400"
                      : "border-orange-500/25 bg-orange-500/15 text-orange-400"
                  }`}
                >
                  {loginError ? (
                    <ShieldAlert
                      className="h-5 w-5 lg:h-7 lg:w-7 animate-pulse"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck
                      className="h-5 w-5 lg:h-7 lg:w-7 animate-pulse"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <h2 className="text-lg sm:text-xl lg:text-3xl font-extrabold tracking-tight text-white">
                  {adminGreeting}, Admin
                  <span
                    className={loginError ? "text-rose-400" : "text-orange-400"}
                  >
                    .
                  </span>
                </h2>
              </div>

              <p className="hidden lg:block text-sm leading-relaxed text-zinc-400">
                Portal kendali terpusat{" "}
                <span className="font-semibold text-zinc-200">FTIA UMIBA</span>.
                Kelola data mahasiswa, jadwal kuliah, tugas, pengumuman, galeri,
                dan moderasi menfest secara real-time.
              </p>

              {loginError && (
                <div className="rounded-xl lg:rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 lg:px-4 lg:py-3 text-[11px] lg:text-xs font-medium text-rose-200 transition-all duration-300">
                  <p className="font-bold text-rose-300">Verifikasi Gagal</p>
                  <p className="mt-0.5 text-rose-200/90">{loginError}</p>
                </div>
              )}
            </div>

            {/* Footer Panel Kiri (Hanya Desktop) */}
            <div className="hidden lg:flex relative z-10 items-center gap-2.5 border-t border-white/10 pt-4 text-[11px] text-zinc-400">
              <Terminal
                className={`h-4 w-4 shrink-0 ${loginError ? "text-rose-400" : "text-orange-400"}`}
                aria-hidden="true"
              />
              <span className="font-mono-tech">
                Supabase Auth · Protected Workspace
              </span>
            </div>
          </div>

          {/* PANEL KANAN: Form Login */}
          <div className="flex flex-col justify-between p-5 sm:p-6 lg:p-10 text-white">
            <div>
              <div className="mb-5 lg:mb-7 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 lg:gap-3">
                  <div className="h-9 w-9 lg:h-10 lg:w-10 aspect-square shrink-0 overflow-hidden rounded-full border border-white/15 ring-1 ring-white/10">
                    <img
                      src="/logo-ftia.webp"
                      alt="Logo FTIA"
                      className="h-full w-full aspect-square rounded-full object-cover"
                      width={40}
                      height={40}
                    />
                  </div>
                  <div>
                    <p className="font-mono-tech text-[11px] lg:text-xs font-bold uppercase tracking-[0.16em] text-white">
                      CLASSHUB<span className="text-orange-500">.</span> FTIA
                    </p>
                    <p className="mt-0.5 text-[10px] lg:text-[11px] text-zinc-400">
                      Secure administration portal
                    </p>
                  </div>
                </div>
                {onBackToHome && (
                  <button
                    type="button"
                    onClick={onBackToHome}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] lg:text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    ← Beranda
                  </button>
                )}
              </div>

              <h1 className="text-xl lg:text-2xl font-extrabold tracking-tight text-white">
                Selamat datang kembali<span className="text-orange-500">.</span>
              </h1>
              <p className="mt-1.5 lg:mt-2 text-xs sm:text-sm leading-relaxed text-zinc-400">
                Masuk untuk mengelola data fakultas, anggota, dan aktivitas
                Class Hub.
              </p>

              <form
                onSubmit={handleLogin}
                className="mt-5 lg:mt-7 space-y-3.5 lg:space-y-4"
              >
                <Field label="Email">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (loginError) setLoginError("");
                    }}
                    autoComplete="email"
                    placeholder="admin@contoh.com"
                    className="w-full rounded-xl border border-white/10 bg-zinc-900/90 px-3.5 py-2.5 lg:px-4 lg:py-3 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-orange-500/60"
                  />
                </Field>

                <Field label="Password">
                  <div className="relative">
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (loginError) setLoginError("");
                      }}
                      autoComplete="current-password"
                      placeholder="Masukkan password"
                      className="w-full rounded-xl border border-white/10 bg-zinc-900/90 px-3.5 py-2.5 lg:px-4 lg:py-3 pr-11 text-sm text-white placeholder-zinc-500 outline-none transition-colors focus:border-orange-500/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                      aria-label="Toggle password"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </Field>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="spring-press mt-1 lg:mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 lg:py-3.5 text-sm font-bold text-zinc-950 transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loginLoading ? (
                    "Memverifikasi..."
                  ) : (
                    <>
                      <span>Masuk ke Dashboard</span>
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <p className="font-mono-tech mt-4 lg:mt-6 text-center text-[10px] lg:text-[11px] text-zinc-500">
              Akses terbatas untuk administrator Class Hub FTIA.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const activeLabel =
    sections.find((section) => section.id === activeSection)?.label ||
    "Overview";
  // API mengembalikan { data, isSupabase }; normalisasi di render agar UI tetap aman
  // bila storage lama atau respons jaringan tidak berbentuk array.
  const safeTugasList = Array.isArray(tugasList) ? tugasList : [];
  const safeJadwalList = Array.isArray(jadwalList) ? jadwalList : [];
  const safeAnggotaList = Array.isArray(anggotaList) ? anggotaList : [];
  const tugasAktifList = safeTugasList.filter(isTugasAktif);
  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder-[var(--muted)] outline-none transition-colors focus:border-[var(--muted)]";
  const panelClass = "editorial-card p-5 sm:p-6";

  return (
    <div className="min-h-screen lg:fixed lg:inset-0 lg:z-30 lg:overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto flex h-full max-w-[1600px] flex-col lg:flex-row">
        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 touch-none overscroll-none bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          />
        )}
        {/* Mobile Drawer Sidebar (khusus layar < lg) */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] max-h-screen w-72 shrink-0 flex-col justify-between overflow-y-auto overscroll-contain touch-pan-y border-r border-[var(--border)] bg-[var(--card)] px-4 py-5 transition-all duration-300 ease-in-out lg:hidden ${
            sidebarOpen
              ? "translate-x-0 opacity-100"
              : "-translate-x-full opacity-0 pointer-events-none"
          }`}
        >
          <div
            className={`${sidebarOpen ? "opacity-100" : "opacity-0"} transition-opacity duration-200`}
          >
            <div className="flex items-center justify-between px-2 pb-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="h-9 w-9 aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/10">
                  <img
                    src="/logo-ftia.webp"
                    alt="Logo FTIA"
                    className="h-full w-full aspect-square rounded-full object-cover"
                    width={36}
                    height={36}
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold leading-tight tracking-tight text-[var(--text)]">
                    CLASSHUB<span className="text-[var(--accent)]">.</span>{" "}
                    <span className="font-mono-tech text-xs font-semibold text-[var(--muted)]">
                      / Admin
                    </span>
                  </p>
                  <p className="font-mono-tech mt-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.16em] text-[var(--muted)]">
                    FTIA WORKSPACE
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="ml-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--muted)] hover:text-[var(--text)]"
                onClick={() => setSidebarOpen(false)}
                title="Tutup menu ke kiri"
                aria-label="Tutup menu ke kiri"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2">
              <p className="font-mono-tech px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Workspace Menu
              </p>
              <nav className="space-y-1">
                {sections.map((section) => {
                  const isActive = activeSection === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => navigate(section.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors sm:text-sm ${
                        isActive
                          ? "bg-[var(--btn-bg)] font-bold text-[var(--btn-text)]"
                          : "text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--text)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-lg text-sm ${isActive ? "opacity-90" : "bg-[var(--card)]"}`}
                        >
                          {renderStructureIcon(section.icon)}
                        </span>
                        <span className="truncate">{section.label}</span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {section.id === "menfest" && menfestList.length > 0 && (
                          <span className="font-mono-tech rounded-full bg-[var(--accent-badge-bg)] px-2 py-0.5 text-[10px] font-bold text-white">
                            {menfestList.length}
                          </span>
                        )}
                        <span className="text-xs opacity-60">›</span>
                      </div>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <div
            className={`mt-4 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 ${sidebarOpen ? "opacity-100" : "opacity-0"} transition-opacity duration-200`}
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
              <p className="text-xs font-bold text-[var(--text)]">
                Sesi Supabase Aktif
              </p>
            </div>
            <p className="mt-1 text-[11px] text-[var(--muted)]">
              Akses Administrator Resmi
            </p>
            {onBackToHome && (
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onBackToHome();
                }}
                className="spring-press mt-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] py-2 text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--muted)] hover:bg-[var(--surface)]"
              >
                <span aria-hidden="true">←</span>
                <span>Ke Beranda</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                onLogout?.();
              }}
              className="spring-press mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
            >
              <LogoutIcon />
              <span>Keluar dari portal</span>
            </button>
          </div>
        </aside>

        {/* Desktop Collapsible Sidebar (khusus layar lg ke atas) */}
        <aside
          className={`hidden lg:flex z-30 lg:h-full lg:max-h-full lg:min-h-0 shrink-0 flex-col justify-between border-r border-[var(--border)] bg-[var(--card)] py-4 transition-all duration-300 ease-in-out ${
            isCollapsed
              ? "w-20 px-2.5 overflow-visible"
              : "w-64 px-4 overflow-y-auto"
          }`}
        >
          <div>
            {/* Header Desktop Sidebar + Toggle Button */}
            <div
              className={`flex items-center pb-6 ${
                isCollapsed ? "flex-col gap-3 px-0" : "justify-between px-2"
              }`}
            >
              <div
                className={`flex min-w-0 items-center ${isCollapsed ? "justify-center" : "gap-2.5"}`}
              >
                <div className="h-9 w-9 aspect-square shrink-0 overflow-hidden rounded-full border border-[var(--border)] ring-1 ring-white/10">
                  <img
                    src="/logo-ftia.webp"
                    alt="Logo FTIA"
                    className="h-full w-full aspect-square rounded-full object-cover"
                    width={36}
                    height={36}
                  />
                </div>
                {!isCollapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold leading-tight tracking-tight text-[var(--text)]">
                      CLASSHUB<span className="text-[var(--accent)]">.</span>{" "}
                      <span className="font-mono-tech text-xs font-semibold text-[var(--muted)]">
                        / Admin
                      </span>
                    </p>
                    <p className="font-mono-tech mt-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.16em] text-[var(--muted)]">
                      FTIA WORKSPACE
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                className="group relative grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--muted)] hover:text-[var(--text)]"
                title={isCollapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
                aria-label={isCollapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
                {isCollapsed && (
                  <div
                    className="
                    absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50
                    px-3 py-1.5 rounded-xl whitespace-nowrap pointer-events-none
                    backdrop-blur-xl bg-zinc-900/95 border border-white/15 shadow-2xl
                    text-xs font-medium text-white
                    opacity-0 scale-90 -translate-x-2
                    group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0
                    transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                  "
                  >
                    Perluas Sidebar
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 border-l border-b border-white/15" />
                  </div>
                )}
              </button>
            </div>

            {/* Menu Navigasi Desktop */}
            <div
              className={`space-y-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] ${isCollapsed ? "p-1.5" : "p-2"}`}
            >
              {!isCollapsed && (
                <p className="font-mono-tech px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                  Workspace Menu
                </p>
              )}
              <nav className="space-y-1">
                {sections.map((section) => {
                  const isActive = activeSection === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => navigate(section.id)}
                      className={`group relative flex w-full items-center rounded-xl text-xs font-semibold transition-colors sm:text-sm ${
                        isCollapsed
                          ? "justify-center px-2 py-2"
                          : "justify-between px-3 py-2 text-left"
                      } ${
                        isActive
                          ? "bg-[var(--btn-bg)] font-bold text-[var(--btn-text)]"
                          : "text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--text)]"
                      }`}
                    >
                      <div
                        className={`flex min-w-0 items-center ${isCollapsed ? "justify-center" : "gap-2.5"}`}
                      >
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-sm ${isActive ? "opacity-90" : "bg-[var(--card)]"}`}
                        >
                          {renderStructureIcon(section.icon)}
                        </span>
                        {!isCollapsed && (
                          <span className="truncate">{section.label}</span>
                        )}
                      </div>

                      {!isCollapsed && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {section.id === "menfest" &&
                            menfestList.length > 0 && (
                              <span className="font-mono-tech rounded-full bg-[var(--accent-badge-bg)] px-2 py-0.5 text-[10px] font-bold text-white">
                                {menfestList.length}
                              </span>
                            )}
                          <span className="text-xs opacity-60">›</span>
                        </div>
                      )}

                      {isCollapsed &&
                        section.id === "menfest" &&
                        menfestList.length > 0 && (
                          <span className="font-mono-tech absolute top-1.5 right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-badge-bg)] px-1 text-[9px] font-bold text-white shadow">
                            {menfestList.length}
                          </span>
                        )}

                      {isCollapsed && (
                        <div
                          className="
                          absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50
                          px-3 py-1.5 rounded-xl whitespace-nowrap pointer-events-none
                          backdrop-blur-xl bg-zinc-900/95 border border-white/15 shadow-2xl
                          text-xs font-medium text-white
                          opacity-0 scale-90 -translate-x-2
                          group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0
                          transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                        "
                        >
                          {section.label}
                          <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 border-l border-b border-white/15" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Footer Desktop Sidebar */}
          {isCollapsed ? (
            <div className="mt-4 flex shrink-0 flex-col items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2">
              <div
                className="group relative grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)]"
                aria-label="Sesi Supabase Aktif"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)] animate-pulse" />
                <div
                  className="
                  absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50
                  px-3 py-1.5 rounded-xl whitespace-nowrap pointer-events-none
                  backdrop-blur-xl bg-zinc-900/95 border border-white/15 shadow-2xl
                  text-xs font-medium text-white
                  opacity-0 scale-90 -translate-x-2
                  group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0
                  transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                "
                >
                  Sesi Supabase Aktif
                  <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 border-l border-b border-white/15" />
                </div>
              </div>

              {onBackToHome && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  aria-label="Ke Beranda"
                  className="group relative grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
                >
                  <span aria-hidden="true">←</span>
                  <div
                    className="
                    absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50
                    px-3 py-1.5 rounded-xl whitespace-nowrap pointer-events-none
                    backdrop-blur-xl bg-zinc-900/95 border border-white/15 shadow-2xl
                    text-xs font-medium text-white
                    opacity-0 scale-90 -translate-x-2
                    group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0
                    transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                  "
                  >
                    Ke Beranda
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 border-l border-b border-white/15" />
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={onLogout}
                aria-label="Keluar dari portal"
                className="group relative grid h-9 w-9 place-items-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
              >
                <LogoutIcon />
                <div
                  className="
                  absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50
                  px-3 py-1.5 rounded-xl whitespace-nowrap pointer-events-none
                  backdrop-blur-xl bg-zinc-900/95 border border-white/15 shadow-2xl
                  text-xs font-medium text-white
                  opacity-0 scale-90 -translate-x-2
                  group-hover:opacity-100 group-hover:scale-100 group-hover:translate-x-0
                  transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                "
                >
                  Keluar dari portal
                  <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 border-l border-b border-white/15" />
                </div>
              </button>
            </div>
          ) : (
            <div className="mt-4 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                <p className="text-xs font-bold text-[var(--text)]">
                  Sesi Supabase Aktif
                </p>
              </div>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                Akses Administrator Resmi
              </p>
              {onBackToHome && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="spring-press mt-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] py-2 text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--muted)] hover:bg-[var(--surface)]"
                >
                  <span aria-hidden="true">←</span>
                  <span>Ke Beranda</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="spring-press mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
              >
                <LogoutIcon />
                <span>Keluar dari portal</span>
              </button>
            </div>
          )}
        </aside>

        <div
          ref={adminScrollRef}
          className="min-w-0 flex-1 lg:h-full lg:max-h-full lg:min-h-0 lg:overflow-y-auto overscroll-contain px-4 py-5 transition-all duration-300 sm:px-6 lg:px-10 lg:py-8"
        >
          <header className="mb-6 flex flex-col justify-between gap-3 border-b border-[var(--border)] pb-5 sm:mb-8 sm:flex-row sm:items-center">
            <div className="flex w-full items-center justify-between gap-3 sm:order-2 sm:w-auto sm:justify-end">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="editorial-btn-secondary spring-press inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs lg:hidden sm:gap-2 sm:px-3.5"
                  title="Buka Menu Bar"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  </svg>
                  <span>Menu</span>
                </button>
              )}
              <div className="ml-auto flex items-center justify-end gap-2">
                {onBackToHome && (
                  <button
                    type="button"
                    onClick={onBackToHome}
                    className="editorial-btn-secondary spring-press hidden md:inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs"
                    title="Buka halaman Beranda tanpa logout"
                  >
                    <span aria-hidden="true">←</span>
                    <span>Beranda</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={
                    isDark ? "Ganti ke Light Mode" : "Ganti ke Dark Mode"
                  }
                  className="spring-press inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                  <span className="font-mono-tech">
                    {isDark ? "Dark" : "Paper"}
                  </span>
                </button>
                <div className="hidden shrink-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 md:flex">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                  <span className="text-xs font-semibold text-[var(--text)]">
                    Administrator
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="spring-press hidden md:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:border-[var(--accent)] sm:px-4"
                  title="Keluar dari Admin Portal"
                >
                  <LogoutIcon />
                  <span>Logout</span>
                </button>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-3 sm:order-1">
              <div className="min-w-0">
                <p className="font-mono-tech truncate text-[11px] font-semibold text-[var(--muted)] sm:text-xs">
                  FTIA Workspace / {activeLabel}
                </p>
                <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-[var(--text)] lg:text-3xl">
                  {activeSection === "overview"
                    ? "Selamat datang, Admin."
                    : activeLabel}
                </h1>
              </div>
            </div>
          </header>

          {activeSection === "overview" && (
            <AdminOverview
              anggotaList={safeAnggotaList}
              prodiList={prodiList}
              tugasList={safeTugasList}
              jadwalList={safeJadwalList}
              menfestList={menfestList}
              galeriList={galeriList}
              pengumumanList={pengumumanAdminList}
              weeklyVisitors={weeklyVisitors}
              onNavigate={navigate}
            />
          )}

          {activeSection === "anggota" && (
            <div className="space-y-6">
              {/* Toggle Input Mandiri Sementara (Tersinkron ke site_settings Supabase) */}
              <div className={`${panelClass} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-black sm:text-base">
                      Input Mandiri Anggota (Sementara)
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                        classInfo?.allowMemberRegistration !== false
                          ? isDark
                            ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                            : "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : isDark
                            ? "border-white/15 bg-white/10 text-zinc-400"
                            : "border-slate-300 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {classInfo?.allowMemberRegistration !== false
                        ? "● Dibuka untuk Mahasiswa"
                        : "Ditutup"}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}
                  >
                    {classInfo?.allowMemberRegistration !== false
                      ? 'Mahasiswa bisa mengisi profil sendiri melalui tombol "Daftarkan Profil Saya" di menu Prodi & Anggota.'
                      : "Form pendaftaran mandiri disembunyikan di semua perangkat. Hanya Admin yang bisa menambah anggota."}
                  </p>
                  {(registrationColMissing ||
                    classInfoMeta?.registrationColumnMissing ||
                    classInfoMissingTable ||
                    classInfoMeta?.tableMissing) && (
                    <p className={`mt-1.5 text-[11px] font-medium ${isDark ? "text-amber-400" : "text-amber-800"}`}>
                      Jalankan SQL <code className="font-mono-tech">ALTER TABLE site_settings</code> terbaru agar status Buka/Tutup ini tersimpan ke cloud.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleToggleSelfRegistration}
                  disabled={registrationToggleSaving}
                  className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors disabled:opacity-60 ${
                    classInfo?.allowMemberRegistration !== false
                      ? `border ${isDark ? "border-rose-500/30 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25" : "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"}`
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {registrationToggleSaving
                    ? "Menyimpan..."
                    : classInfo?.allowMemberRegistration !== false
                      ? "Tutup Pendaftaran"
                      : "Buka Pendaftaran"}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[390px_1fr]">
              <section className={`${panelClass} h-fit`}>
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-black">
                      {editingMemberId ? "Edit anggota" : "Tambah anggota"}
                    </h2>
                    <p
                      className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}
                    >
                      Lengkapi profil mahasiswa.
                    </p>
                  </div>
                  {editingMemberId && (
                    <button
                      type="button"
                      onClick={resetMemberForm}
                      className={`text-xs font-bold ${isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      Batal
                    </button>
                  )}
                </div>
                <form onSubmit={handleMemberSubmit} className="space-y-3.5">
                  <Field label="Nama lengkap *">
                    <input
                      required
                      value={memberForm.name}
                      onChange={(event) =>
                        setMemberForm({
                          ...memberForm,
                          name: event.target.value,
                        })
                      }
                      className={inputClass}
                      placeholder="Nama mahasiswa"
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Nama panggilan">
                      <input
                        value={memberForm.nickname}
                        onChange={(event) =>
                          setMemberForm({
                            ...memberForm,
                            nickname: event.target.value,
                          })
                        }
                        className={inputClass}
                        placeholder="Panggilan"
                      />
                    </Field>
                    <Field label="Tanggal lahir">
                      <input
                        type="date"
                        value={memberForm.birthday}
                        onChange={(event) =>
                          setMemberForm({
                            ...memberForm,
                            birthday: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  <Field label="Program studi *">
                    <select
                      required
                      value={effectiveMemberProdi}
                      onChange={(event) =>
                        setMemberForm({
                          ...memberForm,
                          prodi: event.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      {effectiveMemberProdi &&
                        effectiveMemberProdi !== "Semua" &&
                        !prodiList.some(
                          (prodi) =>
                            prodi.toLowerCase() ===
                            effectiveMemberProdi.toLowerCase(),
                        ) && (
                          <option value={effectiveMemberProdi}>
                            {effectiveMemberProdi}
                          </option>
                        )}
                      {prodiList.map((prodi) => (
                        <option key={prodi} value={prodi}>
                          {prodi}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="NIM (Nomor Induk Mahasiswa)">
                    <input
                      value={memberForm.nim}
                      onChange={(event) =>
                        setMemberForm({
                          ...memberForm,
                          nim: event.target.value,
                        })
                      }
                      className={inputClass}
                      placeholder="NIM atau '-' jika belum ada"
                    />
                  </Field>
                  <Field label="Quote / motto *">
                    <textarea
                      required
                      rows={3}
                      value={memberForm.quote}
                      onChange={(event) =>
                        setMemberForm({
                          ...memberForm,
                          quote: event.target.value,
                        })
                      }
                      className={`${inputClass} resize-none`}
                      placeholder="Kata-kata atau motto hidup"
                    />
                  </Field>
                  <Field label="Foto anggota">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={memberPhotoUploading}
                      onChange={handleMemberPhotoChange}
                      className={`w-full cursor-pointer rounded-xl border px-3 py-2 text-xs outline-none transition file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-indigo-500/15 file:px-3 file:py-2 file:text-xs file:font-bold file:transition hover:file:bg-indigo-500/25 disabled:opacity-60 ${isDark ? "border-white/10 bg-slate-900/60 text-slate-300 file:text-indigo-300 hover:border-indigo-400/40" : "border-slate-200 bg-slate-50 text-slate-600 file:text-indigo-700 hover:border-indigo-300"}`}
                    />
                    {memberPhotoUploading && (
                      <p className="mt-1.5 text-[11px] text-indigo-500">
                        Mengompres &amp; mengunggah foto...
                      </p>
                    )}
                    {memberForm.photo && (
                      <div className="mt-2 flex items-center gap-3">
                        <img
                          src={memberForm.photo}
                          alt="Preview foto anggota"
                          className={`h-20 w-20 rounded-xl border object-cover ${isDark ? "border-white/10" : "border-slate-200"}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMemberForm((previous) => ({
                              ...previous,
                              photo: "",
                            }))
                          }
                          className={`rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-rose-500/20 ${isDark ? "text-rose-400" : "text-rose-700"}`}
                        >
                          Hapus foto
                        </button>
                      </div>
                    )}
                  </Field>
                  <Field label="Instagram">
                    <input
                      value={memberForm.instagram}
                      onChange={(event) =>
                        setMemberForm({
                          ...memberForm,
                          instagram: event.target.value,
                        })
                      }
                      className={inputClass}
                      placeholder="@username (opsional)"
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={memberSaving || memberPhotoUploading}
                    className="editorial-btn-primary w-full py-3 text-sm disabled:opacity-60"
                  >
                    {memberSaving
                      ? "Menyimpan..."
                      : editingMemberId
                        ? "Simpan perubahan"
                        : "＋ Tambah anggota"}
                  </button>
                </form>
              </section>
              <section className={`${panelClass} min-w-0`}>
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-black">Direktori anggota</h2>
                    <p
                      className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}
                    >
                      {anggotaList.length} profil terdaftar
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto relative scrollbar-thin">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead>
                      <tr
                        className={`border-b text-[10px] uppercase tracking-wider ${isDark ? "border-white/10 text-slate-400" : "border-slate-200 text-slate-600"}`}
                      >
                        <th
                          className={`sticky left-0 z-20 w-[165px] min-w-[165px] max-w-[165px] sm:w-[200px] sm:min-w-[200px] sm:max-w-[200px] md:w-auto md:min-w-0 md:max-w-none px-3 py-3 backdrop-blur border-r ${isDark ? "bg-[#1A1A18]/95 border-white/10 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.4)]" : "bg-white/95 border-slate-200 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.12)]"}`}
                        >
                          Profil
                        </th>
                        <th className="whitespace-nowrap px-3 py-3">Prodi</th>
                        <th className="whitespace-nowrap px-3 py-3">NIM</th>
                        <th className="px-3 py-3">Quote</th>
                        <th className="whitespace-nowrap px-3 py-3 text-right">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {anggotaList.map((member) => (
                        <tr
                          key={member.id}
                          className={`border-b last:border-0 ${isDark ? "border-white/5 hover:bg-white/[0.03]" : "border-slate-100 hover:bg-slate-50"}`}
                        >
                          <td
                            className={`sticky left-0 z-10 w-[165px] min-w-[165px] max-w-[165px] sm:w-[200px] sm:min-w-[200px] sm:max-w-[200px] md:w-auto md:min-w-0 md:max-w-none px-3 py-3 border-r ${isDark ? "bg-[#1A1A18] border-white/10 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.4)]" : "bg-white border-slate-200 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.12)]"}`}
                          >
                            <div className="flex w-full max-w-[141px] sm:max-w-[176px] md:max-w-none items-center gap-2.5 sm:gap-3">
                              <img
                                src={member.photo}
                                alt={member.name}
                                className="h-9 w-9 shrink-0 rounded-xl object-cover"
                                onError={(event) => {
                                  event.currentTarget.onerror = null;
                                  event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(member.name || "user")}`;
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="block truncate font-bold" title={member.name}>
                                  {member.name}
                                </p>
                                <p
                                  className="block truncate text-[10px] text-[var(--muted)]"
                                  title={member.instagram || "Tanpa Instagram"}
                                >
                                  {member.instagram || "Tanpa Instagram"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span className={`inline-block whitespace-nowrap rounded-full bg-indigo-500/10 px-2 py-1 text-[10px] font-bold ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                              {member.prodi}
                            </span>
                          </td>
                          <td className={`whitespace-nowrap px-3 py-3 text-[11px] ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                            {member.nim || "-"}
                          </td>
                          <td className="max-w-[240px] truncate px-3 py-3 text-[var(--muted)]">
                            {member.quote}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberId(member.id);
                                setMemberForm({
                                  ...emptyMember(member.prodi),
                                  ...member,
                                });
                                if (
                                  adminScrollRef.current &&
                                  window.innerWidth >= 1024
                                ) {
                                  adminScrollRef.current.scrollTo({
                                    top: 0,
                                    behavior: "smooth",
                                  });
                                } else {
                                  window.scrollTo({
                                    top: 0,
                                    behavior: "smooth",
                                  });
                                }
                              }}
                              className={`mr-3 whitespace-nowrap font-bold ${isDark ? "text-indigo-400" : "text-indigo-700"}`}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(member.id)}
                              className={`whitespace-nowrap font-bold ${isDark ? "text-rose-400" : "text-rose-700"}`}
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
            </div>
          )}

          {activeSection === "struktur" && (
            <StrukturSection
              isDark={isDark}
              strukturList={strukturList}
              strukturSaving={strukturSaving}
              strukturUploadingCount={strukturUploadingCount}
              inputClass={inputClass}
              panelClass={panelClass}
              handleStrukturSubmit={handleStrukturSubmit}
              handleStrukturReset={handleStrukturReset}
              handleStrukturChange={handleStrukturChange}
              onNotify={notify}
              onUploadActiveChange={(active) =>
                setStrukturUploadingCount((prev) =>
                  Math.max(0, prev + (active ? 1 : -1)),
                )
              }
            />
          )}

          {activeSection === "prodi" && (
            <section className={panelClass}>
              <div className="mb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black">Program studi</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      prodiMissingTable || prodiMeta?.tableMissing
                        ? isDark
                          ? "border border-amber-500/30 bg-amber-500/15 text-amber-400"
                          : "border border-amber-300 bg-amber-50 text-amber-800"
                        : prodiMeta?.isSupabase
                          ? isDark
                            ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                            : "border border-emerald-300 bg-emerald-50 text-emerald-800"
                          : isDark
                            ? "border border-slate-500/30 bg-slate-500/15 text-slate-300"
                            : "border border-slate-300 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {prodiMissingTable || prodiMeta?.tableMissing
                      ? "Butuh Setup SQL"
                      : prodiMeta?.isSupabase
                        ? "☁️ Cloud Sync Aktif"
                        : "Mode Lokal"}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}
                >
                  Kelola daftar program studi langsung di Supabase. Mengubah nama
                  prodi otomatis memperbarui data anggota, jadwal, dan tugas
                  terkait di semua perangkat.
                </p>
                {(prodiMissingTable || prodiMeta?.tableMissing) && (
                  <div className={`mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                    Tabel{" "}
                    <code className="font-mono-tech font-bold">
                      program_studi
                    </code>{" "}
                    belum ada di Supabase Anda. Jalankan bagian SQL{" "}
                    <strong>program_studi</strong> dari{" "}
                    <code className="font-mono-tech">supabase_schema.sql</code>{" "}
                    di Supabase SQL Editor agar Tambah / Edit / Hapus prodi
                    tersimpan penuh ke cloud.
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  value={newProdiName}
                  onChange={(event) => setNewProdiName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      if (event.isComposing || event.keyCode === 229) return;
                      event.preventDefault();
                      handleAddProdi();
                    }
                  }}
                  disabled={prodiSaving}
                  className={`${inputClass} flex-1`}
                  placeholder="Contoh: Sains Data"
                />
                <button
                  type="button"
                  onClick={handleAddProdi}
                  disabled={prodiSaving}
                  className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                >
                  {prodiSaving ? "Menyimpan..." : "＋ Tambah prodi"}
                </button>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {prodiList.map((prodi) => {
                  const isEditingThis = editingProdiName === prodi;
                  const memberCount = anggotaList.filter(
                    (member) =>
                      String(member.prodi || "").trim().toLowerCase() ===
                      prodi.trim().toLowerCase(),
                  ).length;

                  return (
                    <div
                      key={prodi}
                      className={`rounded-xl border p-3 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50"}`}
                    >
                      {isEditingThis ? (
                        <div className="space-y-2">
                          <input
                            value={editingProdiValue}
                            onChange={(event) =>
                              setEditingProdiValue(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                if (event.isComposing || event.keyCode === 229) {
                                  return;
                                }
                                event.preventDefault();
                                handleSaveEditProdi(prodi);
                              } else if (event.key === "Escape") {
                                handleCancelEditProdi();
                              }
                            }}
                            disabled={prodiSaving}
                            className={`${inputClass} w-full py-1.5 text-xs`}
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={handleCancelEditProdi}
                              disabled={prodiSaving}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                isDark
                                  ? "bg-white/10 text-slate-300 hover:bg-white/15"
                                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                              }`}
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditProdi(prodi)}
                              disabled={prodiSaving}
                              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                            >
                              {prodiSaving ? "..." : "Simpan"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold truncate">
                              ⌘ {prodi}
                            </p>
                            <p className={`mt-1 text-[11px] font-medium ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                              {memberCount} anggota
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditProdi(prodi)}
                              disabled={prodiSaving}
                              title={`Ubah nama ${prodi}`}
                              className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                                isDark
                                  ? "text-indigo-300 hover:bg-indigo-500/15"
                                  : "text-indigo-600 hover:bg-indigo-50"
                              }`}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProdi(prodi)}
                              disabled={prodiSaving}
                              title={`Hapus ${prodi}`}
                              className={`rounded-lg p-2 transition ${isDark ? "text-rose-400 hover:bg-rose-500/10 hover:text-rose-300" : "text-rose-700 hover:bg-rose-50 hover:text-rose-800"}`}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeSection === "rekap" && (
            <div className="space-y-6">
              <div className="editorial-card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-extrabold text-[var(--text)]">
                    Pusat rekap data
                  </h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Unduh ringkasan kelas dalam format Excel (.xls) dengan tabel
                    bergaris rapi & nama berkas otomatis memakai tanggal hari
                    ini.
                  </p>
                </div>
                <span className="font-mono-tech shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-bold text-[var(--accent)]">
                  {buildExcelFileName("rekap")}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <RecapCard
                  icon="♙"
                  title="Export Data Mahasiswa"
                  description="NIM, Nama Lengkap, Panggilan, Prodi, Tanggal Lahir, Instagram, Quote."
                  countLabel="mahasiswa terdaftar"
                  count={safeAnggotaList.length}
                  buttonLabel="Export Data Mahasiswa (.xls)"
                  disabledReason={
                    safeAnggotaList.length === 0
                      ? "Belum ada anggota untuk diekspor."
                      : ""
                  }
                  onExport={() => {
                    exportRecapExcel("anggota", safeAnggotaList);
                    notify(
                      `${safeAnggotaList.length} data mahasiswa diekspor.`,
                      "success",
                    );
                  }}
                />
                <RecapCard
                  icon="📝"
                  title="Export Rekap Tugas"
                  description="No, Mata Kuliah, Judul Tugas, Deadline, Status, Deskripsi."
                  countLabel="tugas aktif"
                  count={tugasAktifList.length}
                  loading={tugasLoading}
                  buttonLabel="Export Rekap Tugas (.xls)"
                  disabledReason={
                    tugasLoading
                      ? "Sedang memuat daftar tugas..."
                      : tugasAktifList.length === 0
                        ? "Tidak ada tugas aktif untuk diekspor."
                        : ""
                  }
                  onExport={() => {
                    exportRecapExcel("tugas", tugasAktifList);
                    notify(
                      `${tugasAktifList.length} tugas aktif diekspor.`,
                      "success",
                    );
                  }}
                />
                <RecapCard
                  icon="🗓"
                  title="Export Jadwal Kuliah"
                  description="Hari, Jam, Mata Kuliah, Dosen, Ruangan, Prodi."
                  countLabel="sesi jadwal"
                  count={safeJadwalList.length}
                  loading={jadwalLoading}
                  buttonLabel="Export Jadwal Kuliah (.xls)"
                  disabledReason={
                    jadwalLoading
                      ? "Sedang memuat daftar jadwal..."
                      : safeJadwalList.length === 0
                        ? "Belum ada sesi jadwal untuk diekspor."
                        : ""
                  }
                  onExport={() => {
                    exportRecapExcel("jadwal", safeJadwalList);
                    notify(
                      `${safeJadwalList.length} sesi jadwal diekspor.`,
                      "success",
                    );
                  }}
                />
              </div>
              <section className={panelClass}>
                <h2 className="font-black">Catatan export</h2>
                <ul
                  className={`mt-3 space-y-2 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}
                >
                  <li>
                    • Berkas .xls memakai UTF-8 (BOM) agar rapi dibuka di Excel.
                  </li>
                  <li>
                    • Tugas dengan status <strong>Selesai</strong> tidak
                    dihitung sebagai tugas aktif dan tidak disertakan.
                  </li>
                  <li>
                    • Nama berkas:{" "}
                    <code className="font-mono">
                      rekap_[kategori]_classhub_[YYYY-MM-DD].xls
                    </code>
                  </li>
                </ul>
              </section>
            </div>
          )}

          {activeSection === "menfest" && (
            <section className={panelClass}>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-black">Moderasi Menfest</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Review dan hapus pesan yang tidak sesuai.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={menfestRefreshing}
                  onClick={handleRefreshMenfest}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition disabled:opacity-60 ${isDark ? "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"}`}
                >
                  {menfestRefreshing ? "Memuat..." : "↻ Muat ulang"}
                </button>
              </div>
              <div className="space-y-3">
                {menfestList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--muted)]">
                    Belum ada pesan Menfest.
                  </p>
                ) : (
                  menfestList.map((item) => (
                    <article
                      key={item.id}
                      className={`rounded-xl border p-4 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50"}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${isDark ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" : "bg-indigo-50 text-indigo-700 border-indigo-200"}`}>
                            Untuk: {item.to_who}
                          </span>
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${isDark ? "bg-slate-500/10 text-slate-400 border-slate-500/20" : "bg-slate-100 text-slate-700 border-slate-300"}`}>
                            Dari: {item.sender}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMenfest(item.id)}
                          className={`shrink-0 rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-bold transition hover:bg-rose-500/20 active:scale-95 ${isDark ? "text-rose-400" : "text-rose-700"}`}
                        >
                          Hapus
                        </button>
                      </div>
                      <p className={`text-[11px] mb-2 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                        {formatMenfestDateTime(
                          item.created_at,
                          "Waktu tidak tersedia",
                        )}
                      </p>
                      <p className="mt-2 break-words rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm leading-relaxed text-[var(--text)]">
                        {item.message}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </section>
          )}

          {activeSection === "galeri" && (
            <section className={panelClass}>
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-black">Kelola Galeri Dokumentasi</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${galeriList.length >= 6 ? (isDark ? "border-rose-400/30 bg-rose-500/10 text-rose-400" : "border-rose-300 bg-rose-50 text-rose-700") : (isDark ? "border-indigo-400/30 bg-indigo-500/10 text-indigo-400" : "border-indigo-300 bg-indigo-50 text-indigo-700")}`}
                    >
                      Kapasitas Galeri: {galeriList.length} / 6 Foto
                    </span>
                    <span
                      className={`text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}
                    >
                      Foto aktif di Beranda
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={galeriList.length >= 6}
                  onClick={() => openGalleryForm()}
                  className="w-full shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  ＋ Tambah Foto Baru
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {galeriList.map((item) => (
                  <article
                    key={item.id}
                    className={`overflow-hidden rounded-2xl border transition-all hover:-translate-y-0.5 ${isDark ? "border-white/10 bg-white/[0.03] hover:border-indigo-400/30" : "border-slate-200 bg-slate-50 hover:border-indigo-300"}`}
                  >
                    <img
                      src={item.url}
                      alt={item.caption}
                      className="w-full aspect-video object-cover rounded-xl shadow-inner"
                    />
                    <div className="p-4">
                      <h3 className="truncate text-sm font-extrabold tracking-tight">
                        {item.caption}
                      </h3>
                      <p className="mt-1 text-[11px] font-medium text-[var(--muted)]">
                        📅 {item.date || "Tanggal belum diisi"}
                      </p>
                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => openGalleryForm(item)}
                          className={`rounded-lg py-2 text-xs font-bold transition ${isDark ? "bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25" : "bg-indigo-50 text-indigo-600 hover:bg-indigo-100"}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGallery(item.id)}
                          className={`rounded-lg py-2 text-xs font-bold transition ${isDark ? "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25" : "bg-rose-50 text-rose-600 hover:bg-rose-100"}`}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {galeriList.length === 0 && (
                <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--muted)]">
                  Belum ada foto galeri.
                </p>
              )}
            </section>
          )}

          {activeSection === "pengumuman" && (
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[390px_1fr]">
              <section className={`${panelClass} h-fit`}>
                <div className="mb-5">
                  <h2 className="font-black">Tulis pengumuman</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Pengumuman tampil di Papan Pengumuman Beranda selama 7 hari
                    terakhir.
                  </p>
                </div>
                <form onSubmit={handlePengumumanSubmit} className="space-y-3.5">
                  <Field label="Judul *">
                    <input
                      required
                      value={pengumumanForm.judul}
                      onChange={(event) =>
                        setPengumumanForm({
                          ...pengumumanForm,
                          judul: event.target.value,
                        })
                      }
                      className={inputClass}
                      placeholder="Contoh: Libur UTS minggu depan"
                    />
                  </Field>
                  <Field label="Isi pengumuman">
                    <textarea
                      rows={4}
                      value={pengumumanForm.isi}
                      onChange={(event) =>
                        setPengumumanForm({
                          ...pengumumanForm,
                          isi: event.target.value,
                        })
                      }
                      className={`${inputClass} resize-none`}
                      placeholder="Detail informasi untuk mahasiswa"
                    />
                  </Field>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Kategori">
                      <select
                        value={pengumumanForm.kategori}
                        onChange={(event) =>
                          setPengumumanForm({
                            ...pengumumanForm,
                            kategori: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        {PENGUMUMAN_KATEGORI.map((kategori) => (
                          <option key={kategori}>{kategori}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Penulis">
                      <input
                        value={pengumumanForm.penulis}
                        onChange={(event) =>
                          setPengumumanForm({
                            ...pengumumanForm,
                            penulis: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  <button
                    type="submit"
                    disabled={pengumumanSaving}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
                  >
                    {pengumumanSaving ? "Menerbitkan..." : "＋ Terbitkan pengumuman"}
                  </button>
                </form>
              </section>
              <section className={`${panelClass} min-w-0`}>
                <div className="mb-5">
                  <h2 className="font-black">Daftar pengumuman</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {pengumumanAdminList.length} pengumuman tersimpan
                  </p>
                </div>
                {pengumumanAdminLoading ? (
                  <p className="py-12 text-center text-xs text-[var(--muted)]">
                    Memuat pengumuman...
                  </p>
                ) : pengumumanAdminList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--muted)]">
                    Belum ada pengumuman.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pengumumanAdminList.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold break-words">{item.judul}</h3>
                            <p className={`mt-1 text-xs ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                              {item.kategori} · {item.penulis}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePengumuman(item.id)}
                            className={`shrink-0 text-xs font-bold ${isDark ? "text-rose-400" : "text-rose-700"}`}
                          >
                            Hapus
                          </button>
                        </div>
                        {item.isi && (
                          <p className="mt-3 text-xs text-[var(--muted)]">
                            {item.isi}
                          </p>
                        )}
                        <p className="mt-3 text-[11px] text-[var(--muted)]">
                          {new Date(item.created_at).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeSection === "tugas" && (
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[390px_1fr]">
              <section className={`${panelClass} h-fit`}>
                <div className="mb-5">
                  <h2 className="font-black">Tambah tugas</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Tugas hanya dapat dikelola oleh admin.
                  </p>
                </div>
                <form onSubmit={handleTugasSubmit} className="space-y-3.5">
                  <Field label="Program studi">
                    <select
                      value={effectiveTugasProdi}
                      onChange={(event) =>
                        setTugasForm({
                          ...tugasForm,
                          prodi: event.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      {effectiveTugasProdi &&
                        effectiveTugasProdi !== "Semua" &&
                        !prodiList.some(
                          (prodi) =>
                            prodi.toLowerCase() ===
                            effectiveTugasProdi.toLowerCase(),
                        ) && (
                          <option value={effectiveTugasProdi}>
                            {effectiveTugasProdi}
                          </option>
                        )}
                      {prodiList.map((prodi) => (
                        <option key={prodi} value={prodi}>
                          {prodi}
                        </option>
                      ))}
                      <option value="Semua">Semua</option>
                    </select>
                  </Field>
                  <Field label="Mata kuliah *">
                    <input
                      required
                      value={tugasForm.mapel}
                      onChange={(event) =>
                        setTugasForm({
                          ...tugasForm,
                          mapel: event.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Judul *">
                    <input
                      required
                      value={tugasForm.judul}
                      onChange={(event) =>
                        setTugasForm({
                          ...tugasForm,
                          judul: event.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Deskripsi *">
                    <textarea
                      required
                      rows={3}
                      value={tugasForm.deskripsi}
                      onChange={(event) =>
                        setTugasForm({
                          ...tugasForm,
                          deskripsi: event.target.value,
                        })
                      }
                      className={`${inputClass} resize-none`}
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Deadline *">
                      <input
                        required
                        type="date"
                        value={tugasForm.deadline}
                        onChange={(event) =>
                          setTugasForm({
                            ...tugasForm,
                            deadline: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Status">
                      <select
                        value={tugasForm.status}
                        onChange={(event) =>
                          setTugasForm({
                            ...tugasForm,
                            status: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        <option value={TUGAS_STATUS_AKTIF}>
                          {TUGAS_STATUS_AKTIF}
                        </option>
                        <option value={TUGAS_STATUS_SELESAI}>
                          {TUGAS_STATUS_SELESAI}
                        </option>
                      </select>
                    </Field>
                  </div>
                  <Field label="Dosen">
                    <input
                      value={tugasForm.guru}
                      onChange={(event) =>
                        setTugasForm({ ...tugasForm, guru: event.target.value })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={tugasSaving}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
                  >
                    {tugasSaving ? "Menyimpan..." : "＋ Tambah tugas"}
                  </button>
                </form>
              </section>
              <section className={`${panelClass} min-w-0`}>
                <div className="mb-5">
                  <h2 className="font-black">Daftar tugas</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {safeTugasList.length} tugas terdaftar
                  </p>
                </div>
                {tugasLoading ? (
                  <p className="py-12 text-center text-xs text-[var(--muted)]">
                    Memuat tugas...
                  </p>
                ) : safeTugasList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--muted)]">
                    Belum ada tugas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {safeTugasList.map((item) => {
                      const effectiveStatus = getEffectiveTugasStatus(item);
                      const { isExpired } = parseTugasDeadline(item.deadline);
                      const storedStatus = normalizeAdminTugasStatus(
                        item.status,
                      );
                      return (
                        <article
                          key={item.id}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <h3 className="font-bold break-words">{item.judul}</h3>
                              <p className={`mt-1 text-xs ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                                {item.mapel} · {item.prodi}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteTugas(item.id)}
                              className={`shrink-0 text-xs font-bold ${isDark ? "text-rose-400" : "text-rose-700"}`}
                            >
                              Hapus
                            </button>
                          </div>
                          <p className="mt-3 text-xs text-[var(--muted)]">
                            {item.deskripsi}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <span>Deadline: {item.deadline || "-"}</span>
                              {isExpired &&
                                storedStatus === TUGAS_STATUS_AKTIF && (
                                  <span className="ml-2 font-mono-tech text-[11px] text-[var(--muted)]">
                                    (Otomatis {TUGAS_STATUS_SELESAI} — lewat
                                    deadline)
                                  </span>
                                )}
                            </div>
                            <select
                              value={effectiveStatus}
                              disabled={isExpired}
                              title={
                                isExpired
                                  ? "Status otomatis Tugas Selesai karena deadline telah lewat"
                                  : "Ubah status tugas"
                              }
                              onChange={(event) =>
                                handleTugasStatusChange(
                                  item.id,
                                  event.target.value,
                                )
                              }
                              className={`${inputClass} w-auto sm:min-w-[160px] disabled:opacity-60 disabled:cursor-not-allowed`}
                            >
                              <option value={TUGAS_STATUS_AKTIF}>
                                {TUGAS_STATUS_AKTIF}
                              </option>
                              <option value={TUGAS_STATUS_SELESAI}>
                                {TUGAS_STATUS_SELESAI}
                              </option>
                            </select>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeSection === "jadwal" && (
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[390px_1fr]">
              <section className={`${panelClass} h-fit`}>
                <div className="mb-5">
                  <h2 className="font-black">Tambah jadwal</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Jadwal hanya dapat dikelola oleh admin.
                  </p>
                </div>
                <div
                  className={`mb-5 space-y-2.5 rounded-xl border p-3.5 ${isDark ? "border-emerald-400/20 bg-emerald-500/5" : "border-emerald-200 bg-emerald-50"}`}
                >
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold ${isDark ? "text-emerald-300" : "text-emerald-700"}`}
                    >
                      📋 Template FTIA UMIBA Semester 1
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--muted)]">
                      Jadwal resmi kelas pagi (anti-duplikasi otomatis).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={templateLoading}
                    onClick={() => handleLoadTemplateUmiba("all")}
                    className="w-full rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2 text-xs font-bold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                  >
                    {templateLoading
                      ? "Memuat template..."
                      : "📋 Muat Semua Prodi (STI, ILKOM & Aktuaria)"}
                  </button>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={templateLoading}
                      onClick={() => handleLoadTemplateUmiba("ilkom_sti")}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-60 ${
                        isDark
                          ? "border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                          : "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100"
                      }`}
                    >
                      STI &amp; Ilmu Komputer (8 MK)
                    </button>
                    <button
                      type="button"
                      disabled={templateLoading}
                      onClick={() => handleLoadTemplateUmiba("aktuaria")}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-60 ${
                        isDark
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                          : "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                      }`}
                    >
                      Ilmu Aktuaria (8 MK)
                    </button>
                  </div>
                </div>
                <form onSubmit={handleJadwalSubmit} className="space-y-3.5">
                  <Field label="Hari *">
                    <select
                      value={jadwalForm.hari}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          hari: event.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      {[
                        "Senin",
                        "Selasa",
                        "Rabu",
                        "Kamis",
                        "Jumat",
                        "Sabtu",
                        "Minggu",
                      ].map((hari) => (
                        <option key={hari}>{hari}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Program studi">
                    <select
                      value={effectiveJadwalProdi}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          prodi: event.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      {effectiveJadwalProdi &&
                        effectiveJadwalProdi !== "Semua" &&
                        !prodiList.some(
                          (prodi) =>
                            prodi.toLowerCase() ===
                            effectiveJadwalProdi.toLowerCase(),
                        ) && (
                          <option value={effectiveJadwalProdi}>
                            {effectiveJadwalProdi}
                          </option>
                        )}
                      {prodiList.map((prodi) => (
                        <option key={prodi} value={prodi}>
                          {prodi}
                        </option>
                      ))}
                      <option value="Semua">Semua</option>
                    </select>
                  </Field>
                  <Field label="Jam *">
                    <input
                      required
                      value={jadwalForm.jam}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          jam: event.target.value,
                        })
                      }
                      className={inputClass}
                      placeholder="08:00 - 10:00"
                    />
                  </Field>
                  <Field label="Mata kuliah *">
                    <input
                      required
                      value={jadwalForm.mapel}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          mapel: event.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Dosen">
                    <input
                      value={jadwalForm.guru}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          guru: event.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Ruangan">
                    <input
                      value={jadwalForm.ruangan}
                      onChange={(event) =>
                        setJadwalForm({
                          ...jadwalForm,
                          ruangan: event.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={jadwalSaving}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {jadwalSaving ? "Menyimpan..." : "＋ Tambah jadwal"}
                  </button>
                </form>
              </section>
              <section className={`${panelClass} min-w-0`}>
                <div className="mb-5">
                  <h2 className="font-black">Daftar jadwal</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {safeJadwalList.length} jadwal terdaftar
                  </p>
                </div>
                {jadwalLoading ? (
                  <p className="py-12 text-center text-xs text-[var(--muted)]">
                    Memuat jadwal...
                  </p>
                ) : safeJadwalList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--muted)]">
                    Belum ada jadwal.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {safeJadwalList
                      .toSorted((a, b) => {
                        const dayOrder = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
                        const dA = dayOrder.indexOf(a.hari);
                        const dB = dayOrder.indexOf(b.hari);
                        if (dA !== dB) return (dA === -1 ? 99 : dA) - (dB === -1 ? 99 : dB);
                        return String(a.jam || "").localeCompare(String(b.jam || ""));
                      })
                      .map((item) => (
                      <article
                        key={item.id}
                        className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50"}`}
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold break-words">{item.mapel}</h3>
                          <p className={`mt-1 text-xs ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                            {item.hari} · {item.jam} · {item.prodi}
                          </p>
                          <p className="mt-1 text-xs text-[var(--muted)]">
                            {item.guru || "-"} · {item.ruangan || "-"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteJadwal(item.id)}
                          className={`shrink-0 text-xs font-bold ${isDark ? "text-rose-400" : "text-rose-700"}`}
                        >
                          Hapus
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeSection === "database" && (
            <section className={`${panelClass} max-w-3xl`}>
              <div className="mb-6">
                <h2 className="font-black">Koneksi database</h2>
                <p
                  className={`mt-1 text-xs leading-5 ${isDark ? "text-slate-400" : "text-slate-600"}`}
                >
                  Simpan konfigurasi Supabase untuk sinkronisasi data online.
                  Kunci anon tetap berada di sisi client sesuai konfigurasi
                  Vite.
                </p>
              </div>
              {supaStatus && (
                <div
                  className={`mb-5 rounded-xl border p-3 text-xs ${supaStatus.loading ? (isDark ? "border-indigo-400/20 bg-indigo-500/10 text-indigo-300" : "border-indigo-200 bg-indigo-50 text-indigo-800") : supaStatus.success ? (isDark ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300" : "border-emerald-200 bg-emerald-50 text-emerald-800") : (isDark ? "border-rose-400/20 bg-rose-500/10 text-rose-300" : "border-rose-200 bg-rose-50 text-rose-800")}`}
                >
                  {supaStatus.loading
                    ? "Menguji koneksi..."
                    : supaStatus.message}
                </div>
              )}
              <div className="space-y-4">
                <Field label="Supabase project URL">
                  <input
                    type="url"
                    value={supaUrl}
                    onChange={(event) => setSupaUrl(event.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 font-mono text-xs sm:text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 ${isDark ? "border-white/10 bg-black/40 text-slate-200 placeholder:text-slate-600" : "border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400"}`}
                    placeholder="https://project.supabase.co"
                  />
                </Field>
                <Field label="Supabase anon key">
                  <input
                    type="password"
                    value={supaKey}
                    onChange={(event) => setSupaKey(event.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 font-mono text-xs sm:text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 ${isDark ? "border-white/10 bg-black/40 text-slate-200 placeholder:text-slate-600" : "border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400"}`}
                    placeholder="Public anon key"
                  />
                </Field>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={supaStatus?.loading}
                    onClick={handleTestSupabase}
                    className={`w-full sm:w-auto rounded-xl border px-4 py-2.5 text-sm font-bold transition disabled:opacity-60 ${isDark ? "border-indigo-400/30 text-indigo-400 hover:bg-indigo-500/10" : "border-indigo-200 text-indigo-700 hover:bg-indigo-50"}`}
                  >
                    {supaStatus?.loading ? "Menguji..." : "Uji koneksi"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSupabase}
                    className="w-full sm:w-auto rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 active:scale-[0.98]"
                  >
                    Simpan konfigurasi
                  </button>
                </div>
              </div>
            </section>
          )}
          {activeSection === "security" && (
            <section className={`${panelClass} max-w-3xl`}>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl ${isDark ? "bg-emerald-500/10 border border-emerald-400/20" : "bg-emerald-50 border border-emerald-200"}`}
                  >
                    🛡️
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-black">Keamanan Akun</h2>
                    <p className={`mt-0.5 text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                      Supabase Auth Guard
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${isDark ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-400" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${isDark ? "bg-emerald-400" : "bg-emerald-600"}`} />
                  Terproteksi &amp; Aktif
                </span>
              </div>

              <p
                className={`text-xs leading-relaxed ${isDark ? "text-slate-400" : "text-slate-600"}`}
              >
                Email dan password administrator dikelola sepenuhnya melalui
                Supabase Auth. Portal ini tidak menyimpan kredensial apa pun di
                sisi client.
              </p>

              <div
                className={`mt-5 rounded-xl border p-4 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50"}`}
              >
                <p
                  className={`mb-3 text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-slate-400" : "text-slate-500"}`}
                >
                  Lapisan Keamanan Aktif
                </p>
                <ul className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <span className="shrink-0 text-sm leading-5">🔐</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-5">
                        Otentikasi Berbasis Token JWT
                      </p>
                      <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                        Setiap sesi diverifikasi ulang secara berkala.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="shrink-0 text-sm leading-5">☁️</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-5">
                        Kredensial Terenkripsi Cloud
                      </p>
                      <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                        Password di-hash oleh Supabase, bukan disimpan lokal.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="shrink-0 text-sm leading-5">🛡️</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-5">
                        Sesi Dilindungi Kebijakan RLS
                      </p>
                      <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                        Row Level Security membatasi akses data sensitif.
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              <div
                className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3 ${isDark ? "border-indigo-400/20 bg-indigo-500/5" : "border-indigo-200 bg-indigo-50"}`}
              >
                <span className="shrink-0 text-sm">💡</span>
                <p
                  className={`text-[11px] leading-relaxed ${isDark ? "text-slate-400" : "text-slate-600"}`}
                >
                  Untuk mengganti email atau password admin, kelola langsung
                  melalui dashboard Supabase pada menu{" "}
                  <span className="font-mono font-bold">
                    Authentication → Users
                  </span>
                  .
                </p>
              </div>
            </section>
          )}

          {activeSection === "settings" && (
            <section className={`${panelClass} max-w-3xl`}>
              <div className="mb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black">Pengaturan website</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      classInfoMissingTable || classInfoMeta?.tableMissing
                        ? isDark
                          ? "border border-amber-500/30 bg-amber-500/15 text-amber-400"
                          : "border border-amber-300 bg-amber-50 text-amber-800"
                        : classInfoMeta?.isSupabase
                          ? isDark
                            ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                            : "border border-emerald-300 bg-emerald-50 text-emerald-800"
                          : isDark
                            ? "border border-slate-500/30 bg-slate-500/15 text-slate-300"
                            : "border border-slate-300 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {classInfoMissingTable || classInfoMeta?.tableMissing
                      ? "Butuh Setup SQL"
                      : classInfoMeta?.isSupabase
                        ? "☁️ Cloud Sync Aktif"
                        : "Mode Lokal"}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-600"}`}
                >
                  Perbarui identitas yang tampil di halaman publik. Perubahan
                  langsung tersimpan ke Supabase dan sinkron di semua perangkat.
                </p>
                {(classInfoMissingTable || classInfoMeta?.tableMissing) && (
                  <div className={`mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                    Tabel{" "}
                    <code className="font-mono-tech font-bold">
                      site_settings
                    </code>{" "}
                    belum ada di Supabase Anda. Jalankan bagian SQL{" "}
                    <strong>site_settings</strong> dari{" "}
                    <code className="font-mono-tech">supabase_schema.sql</code>{" "}
                    di Supabase SQL Editor agar pengaturan website tersinkron
                    lintas perangkat.
                  </div>
                )}
              </div>
              <form onSubmit={handleSaveInfo} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Nama fakultas / lembaga">
                    <input
                      value={editInfo.name}
                      onChange={(event) =>
                        setEditInfoDraft({ ...editInfo, name: event.target.value })
                      }
                      disabled={classInfoSaving}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Nama universitas">
                    <input
                      value={editInfo.school}
                      onChange={(event) =>
                        setEditInfoDraft({ ...editInfo, school: event.target.value })
                      }
                      disabled={classInfoSaving}
                      className={inputClass}
                    />
                  </Field>
                  <Field
                    label="Motto kelas / angkatan"
                    className="sm:col-span-2"
                  >
                    <input
                      value={editInfo.motto}
                      onChange={(event) =>
                        setEditInfoDraft({ ...editInfo, motto: event.target.value })
                      }
                      disabled={classInfoSaving}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <button
                  type="submit"
                  disabled={classInfoSaving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                >
                  {classInfoSaving ? "Menyimpan..." : "Simpan perubahan"}
                </button>
              </form>
              <div
                className={`mt-8 border-t pt-6 ${isDark ? "border-white/10" : "border-slate-200"}`}
              >
                <p className="text-sm font-bold">Sesi admin</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Sesi login tersimpan persisten di browser ini hingga Anda
                  menekan tombol keluar atau masa berlaku token berakhir.
                </p>
                <button
                  type="button"
                  onClick={onLogout}
                  className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-bold ${isDark ? "border-rose-400/30 text-rose-400 hover:bg-rose-500/10" : "border-rose-300 text-rose-700 hover:bg-rose-50"}`}
                >
                  Keluar dari portal
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <ResponsiveModal
        isOpen={galleryModalOpen}
        onClose={() => {
          if (!gallerySaving && !galleryFileReading) setGalleryModalOpen(false);
        }}
        title={editingGalleryId ? "Edit Foto Galeri" : "Tambah Foto Baru"}
        maxWidth="max-w-lg"
      >
        <p className="mb-4 text-xs text-[var(--muted)]">
          Foto akan langsung tampil di Beranda.
        </p>
        <form onSubmit={handleGallerySubmit} className="space-y-4">
          <Field label="Foto kegiatan *">
            <div
              className={`rounded-2xl border p-3 ${isDark ? "border-white/10 bg-black/10" : "border-slate-200 bg-slate-50"}`}
            >
              {galleryForm.url ? (
                <div className="space-y-3">
                  <img
                    src={galleryForm.url}
                    alt="Preview foto galeri"
                    className="h-48 w-full rounded-xl border border-slate-700 object-cover"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-xs text-[var(--muted)]">
                      {galleryForm.fileName || "Foto tersimpan"}
                    </span>
                    <label className={`min-h-10 shrink-0 cursor-pointer rounded-xl bg-indigo-500/10 px-3 py-2.5 text-xs font-bold transition hover:bg-indigo-500/20 ${isDark ? "text-indigo-400" : "text-indigo-700"}`}>
                      {galleryFileReading ? "Memproses..." : "Ganti Foto"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={galleryFileReading || gallerySaving}
                        onChange={handleGalleryFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-indigo-400/40 px-4 text-center transition hover:border-indigo-400 hover:bg-indigo-500/5">
                  <span className="text-3xl" aria-hidden="true">
                    📷
                  </span>
                  <span className="mt-3 text-sm font-bold">
                    {galleryFileReading
                      ? "Memproses foto..."
                      : "Pilih Foto dari Perangkat"}
                  </span>
                  <span className="mt-1 text-xs text-[var(--muted)]">
                    Klik untuk upload gambar · JPG, PNG, WEBP · Maks. 5 MB
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={galleryFileReading || gallerySaving}
                    onChange={handleGalleryFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </Field>
          <Field label="Judul kegiatan / momen *">
            <input
              required
              value={galleryForm.caption}
              onChange={(event) =>
                setGalleryForm({
                  ...galleryForm,
                  caption: event.target.value,
                })
              }
              className={inputClass}
              placeholder="Contoh: Study Group di Perpus"
            />
          </Field>
          <Field label="Keterangan tanggal">
            <input
              value={galleryForm.date}
              onChange={(event) =>
                setGalleryForm({ ...galleryForm, date: event.target.value })
              }
              className={inputClass}
              placeholder="Contoh: 12 Oktober 2026"
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={gallerySaving || galleryFileReading}
              onClick={() => setGalleryModalOpen(false)}
              className="min-h-11 rounded-xl px-4 text-sm font-bold text-[var(--muted)] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={gallerySaving || galleryFileReading}
              className="min-h-11 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white disabled:opacity-60"
            >
              {gallerySaving
                ? "Menyimpan..."
                : galleryFileReading
                  ? "Memproses foto..."
                  : editingGalleryId
                    ? "Simpan perubahan"
                    : "Tambah foto"}
            </button>
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}

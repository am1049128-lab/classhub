import { useState, useEffect } from "react";
import { initialProdi } from "../data/dummy";
import { getTugasList } from "../lib/supabase";
import {
  TUGAS_STATUS_AKTIF,
  TUGAS_STATUS_SELESAI,
  parseTugasDeadline,
  getEffectiveTugasStatus,
} from "../utils/tugasStatus";
import { SkeletonTugasGrid } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";

export default function Tugas({
  prodiList = initialProdi,
  tugasList: initialTugas,
  tugasLoading,
  onUpdateTugas,
}) {
  const [fetchedTugas, setFetchedTugas] = useState(null);
  const [loading, setLoading] = useState(
    () => !(Array.isArray(initialTugas) && initialTugas.length > 0),
  );
  const [fetchError, setFetchError] = useState("");
  const [isCloud, setIsCloud] = useState(false);
  const [filterStatus, setFilterStatus] = useState("Semua");
  const [filterProdi, setFilterProdi] = useState("Semua");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const tugasList = Array.isArray(fetchedTugas)
    ? fetchedTugas
    : Array.isArray(initialTugas)
      ? initialTugas
      : [];

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const reloadTugas = () => {
    setLoading(true);
    setFetchError("");
    getTugasList()
      .then(({ data, isSupabase }) => {
        if (Array.isArray(data)) {
          setFetchedTugas(data);
          onUpdateTugas?.(data);
        }
        setIsCloud(isSupabase);
      })
      .catch((err) => {
        console.warn("Gagal fetch tugas:", err);
        setFetchError(err?.message || "Gagal memuat daftar tugas dari server.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  // Fetch tugas dari Supabase / localStorage
  useEffect(() => {
    let isMounted = true;

    getTugasList()
      .then(({ data, isSupabase }) => {
        if (!isMounted) return;
        if (Array.isArray(data)) {
          setFetchedTugas(data);
          onUpdateTugas?.(data);
        }
        setIsCloud(isSupabase);
      })
      .catch((err) => {
        console.warn("Gagal fetch tugas:", err);
        if (isMounted)
          setFetchError(
            err?.message || "Gagal memuat daftar tugas dari server.",
          );
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [onUpdateTugas]);

  const activeFilterProdi =
    filterProdi === "Semua" ||
    prodiList.some(
      (p) =>
        String(p).trim().toLowerCase() === filterProdi.trim().toLowerCase(),
    )
      ? filterProdi
      : "Semua";

  const filteredTugas = tugasList
    .filter((t) => {
      const effectiveStatus = getEffectiveTugasStatus(t, nowMs);
      const matchStatus =
        filterStatus === "Semua" || effectiveStatus === filterStatus;
      const itemProdi = String(t.prodi || "")
        .trim()
        .toLowerCase();
      const matchProdi =
        activeFilterProdi === "Semua" ||
        itemProdi === activeFilterProdi.trim().toLowerCase() ||
        itemProdi === "" ||
        itemProdi === "semua" ||
        itemProdi === "semua prodi";
      return matchStatus && matchProdi;
    })
    .sort((a, b) => {
      const aActive = getEffectiveTugasStatus(a, nowMs) === TUGAS_STATUS_AKTIF;
      const bActive = getEffectiveTugasStatus(b, nowMs) === TUGAS_STATUS_AKTIF;
      if (aActive !== bActive) return aActive ? -1 : 1;
      const aTime =
        parseTugasDeadline(a.deadline, nowMs).timestamp ??
        Number.MAX_SAFE_INTEGER;
      const bTime =
        parseTugasDeadline(b.deadline, nowMs).timestamp ??
        Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

  const countAdaTugas = tugasList.filter(
    (t) => getEffectiveTugasStatus(t, nowMs) === TUGAS_STATUS_AKTIF,
  ).length;
  const countTugasSelesai = tugasList.filter(
    (t) => getEffectiveTugasStatus(t, nowMs) === TUGAS_STATUS_SELESAI,
  ).length;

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
            <span className="font-mono-tech text-xs text-[var(--muted)]">
              · Deadline & Penugasan Kuliah
            </span>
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
            Kelola tugas perkuliahan, praktikum, dan deadline per program studi
            Fakultas Teknologi Informasi dan Aktuaria.
          </p>
        </div>
      </div>

      {/* Top 2 Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Ada Tugas */}
        <button
          type="button"
          onClick={() =>
            setFilterStatus(
              filterStatus === TUGAS_STATUS_AKTIF
                ? "Semua"
                : TUGAS_STATUS_AKTIF,
            )
          }
          aria-pressed={filterStatus === TUGAS_STATUS_AKTIF}
          className={`spring-press cursor-pointer rounded-2xl border p-4 text-center transition-colors sm:p-5 ${
            filterStatus === TUGAS_STATUS_AKTIF
              ? "border-[var(--accent)] bg-[var(--surface)]"
              : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
          }`}
        >
          <p className="font-mono-tech text-2xl font-bold text-[var(--accent)] sm:text-4xl">
            {countAdaTugas}
          </p>
          <p className="mt-1 text-xs font-bold text-[var(--text)] sm:text-sm">
            📌 Ada Tugas
          </p>
          <span className="mt-1 block text-[10px] text-[var(--muted)]">
            Masih dalam tenggat waktu
          </span>
        </button>

        {/* Tugas Selesai */}
        <button
          type="button"
          onClick={() =>
            setFilterStatus(
              filterStatus === TUGAS_STATUS_SELESAI
                ? "Semua"
                : TUGAS_STATUS_SELESAI,
            )
          }
          aria-pressed={filterStatus === TUGAS_STATUS_SELESAI}
          className={`spring-press cursor-pointer rounded-2xl border p-4 text-center transition-colors sm:p-5 ${
            filterStatus === TUGAS_STATUS_SELESAI
              ? "border-[var(--accent)] bg-[var(--surface)]"
              : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
          }`}
        >
          <p className="font-mono-tech text-2xl font-bold text-[var(--muted)] sm:text-4xl">
            {countTugasSelesai}
          </p>
          <p className="mt-1 text-xs font-bold text-[var(--text)] sm:text-sm">
            ✅ Tugas Selesai
          </p>
          <span className="mt-1 block text-[10px] text-[var(--muted)]">
            Melewati deadline / ditutup
          </span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="editorial-card p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          {/* Status Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {["Semua", TUGAS_STATUS_AKTIF, TUGAS_STATUS_SELESAI].map((st) => {
              const isActive = filterStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`spring-press shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>

          {/* Prodi Select */}
          <div className="flex w-full items-center gap-2 text-xs sm:w-auto">
            <label
              htmlFor="tugas-prodi-filter"
              className="font-mono-tech shrink-0 text-[11px] font-semibold text-[var(--muted)]"
            >
              Filter Prodi:
            </label>
            <select
              id="tugas-prodi-filter"
              value={activeFilterProdi}
              onChange={(e) => setFilterProdi(e.target.value)}
              className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] outline-none transition-colors focus:border-[var(--muted)] sm:w-auto"
            >
              <option value="Semua">Semua Program Studi</option>
              {prodiList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {fetchError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={reloadTugas}
            className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-700"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Loading State */}
      {(loading || tugasLoading) && <SkeletonTugasGrid count={6} />}

      {/* Empty State */}
      {!loading && !tugasLoading && filteredTugas.length === 0 && (
        <EmptyState
          variant="tugas"
          title="Tidak ada tugas dengan kriteria ini!"
          description="Semua tugas sudah diselesaikan atau belum ada penugasan baru pada kategori ini."
          actionLabel={
            filterStatus !== "Semua" || activeFilterProdi !== "Semua"
              ? "Reset Filter Tugas"
              : undefined
          }
          onAction={
            filterStatus !== "Semua" || activeFilterProdi !== "Semua"
              ? () => {
                  setFilterStatus("Semua");
                  setFilterProdi("Semua");
                }
              : undefined
          }
        />
      )}

      {/* Task Cards Grid */}
      {!loading && !tugasLoading && filteredTugas.length > 0 && (
        <div
          key={`${filterStatus}-${filterProdi}`}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {filteredTugas.map((t, index) => {
            const {
              date: deadlineDate,
              isValid: isValidDate,
              isExpired,
              diffDays,
            } = parseTugasDeadline(t.deadline, nowMs);
            const effectiveStatus = getEffectiveTugasStatus(t, nowMs);
            const isSelesai = effectiveStatus === TUGAS_STATUS_SELESAI;
            const isUrgent = !isSelesai && isValidDate && diffDays <= 1;

            return (
              <div
                key={t.id}
                style={{ "--stagger-index": Math.min(index, 8) }}
                className={`animate-card-stagger flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isUrgent
                    ? "border-[var(--accent)] bg-[var(--surface)]"
                    : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="font-mono-tech max-w-[160px] truncate rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                      {t.prodi || "Semua Prodi"}
                    </span>
                    <span
                      className={`font-mono-tech rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        isSelesai
                          ? "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                          : isUrgent
                            ? "badge-shimmer border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
                            : "border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
                      }`}
                    >
                      {effectiveStatus}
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
                    <p className="mt-2 text-[11px] text-[var(--muted)]">
                      👨‍🏫 {t.guru}
                    </p>
                  )}
                </div>

                {/* Deadline & Status Footer */}
                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span>⏰</span>
                    <span
                      className={`font-mono-tech text-[11px] font-semibold ${
                        isUrgent
                          ? "text-[var(--accent)]"
                          : "text-[var(--muted)]"
                      }`}
                    >
                      {isValidDate
                        ? deadlineDate.toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            timeZone: "Asia/Jakarta",
                          })
                        : "Format tanggal tidak valid"}
                      {isValidDate && (
                        <span>
                          {isExpired
                            ? " (Deadline lewat)"
                            : isSelesai
                              ? " (Selesai)"
                              : diffDays <= 0
                                ? " (Hari ini!)"
                                : diffDays === 1
                                  ? " (Besok!)"
                                  : ` (${diffDays} hari lagi)`}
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

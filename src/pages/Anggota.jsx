import { useEffect, useState } from "react";
import { UserPlus, Upload } from "lucide-react";
import { defaultStruktur, initialProdi } from "../data/dummy";
import ResponsiveModal from "../components/ResponsiveModal";
import EmptyState from "../components/EmptyState";
import { useToast } from "../context/ToastContext";
import {
  getStrukturList,
  getSupabaseClient,
  registerAnggotaMandiri,
  uploadAnggotaPhoto,
} from "../lib/supabase";
import { isBirthdayToday, formatBirthdayIndo } from "../utils/birthday";

/* Partikel sparkle keliling kartu ulang tahun — murni CSS, posisi deterministik. */
const BIRTHDAY_SPARKS = [
  { top: "6%", left: "8%", size: 6, color: "#fbbf24", delay: "0s" },
  { top: "18%", right: "9%", size: 5, color: "#f472b6", delay: "0.7s" },
  { top: "44%", left: "4%", size: 4, color: "#38bdf8", delay: "1.4s" },
  { top: "62%", right: "6%", size: 6, color: "#a78bfa", delay: "0.35s" },
  { bottom: "14%", left: "12%", size: 5, color: "#34d399", delay: "1.9s" },
  { bottom: "8%", right: "14%", size: 4, color: "#fb7185", delay: "1.1s" },
];

const CONFETTI_COLORS = [
  "#fbbf24",
  "#f472b6",
  "#38bdf8",
  "#a78bfa",
  "#34d399",
  "#fb7185",
];

/* Letupan konfeti di modal detail: menyebar lalu memudar otomatis. */
const CONFETTI_PIECES = Array.from({ length: 18 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 18;
  const distance = 90 + (index % 5) * 26;
  return {
    id: index,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance * 0.7 + 90),
    rotate: 180 + index * 47,
    delay: `${(index % 6) * 0.06}s`,
    left: `${42 + (index % 5) * 4}%`,
  };
});

function BirthdaySparks() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
    >
      <span className="birthday-glow-layer" />
      {BIRTHDAY_SPARKS.map((spark, index) => (
        <span
          key={index}
          className="birthday-spark"
          style={{
            top: spark.top,
            bottom: spark.bottom,
            left: spark.left,
            right: spark.right,
            width: `${spark.size}px`,
            height: `${spark.size}px`,
            backgroundColor: spark.color,
            boxShadow: `0 0 8px ${spark.color}`,
            animationDelay: spark.delay,
          }}
        />
      ))}
    </div>
  );
}

function ConfettiBurst() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    >
      {CONFETTI_PIECES.map((piece) => (
        <span
          key={piece.id}
          className="birthday-confetti"
          style={{
            left: piece.left,
            backgroundColor: piece.color,
            animationDelay: piece.delay,
            "--confetti-x": `${piece.x}px`,
            "--confetti-y": `${piece.y}px`,
            "--confetti-rotate": `${piece.rotate}deg`,
          }}
        />
      ))}
    </div>
  );
}

function OrgNode({ item }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center transition-colors hover:border-[var(--muted)]">
      <div className="mx-auto mb-3 h-14 w-14 sm:h-16 sm:w-16 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--card)]">
        <img
          src={
            item.photo ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || item.id)}`
          }
          alt={item.name}
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name)}`;
          }}
        />
      </div>
      <span className="font-mono-tech inline-flex max-w-full rounded-full bg-[var(--btn-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--btn-text)]">
        {item.role}
      </span>
      <p className="mt-2 break-words text-xs font-bold leading-tight text-[var(--text)] sm:text-sm">
        {item.name}
      </p>
    </div>
  );
}

function StructureTree({ struktur }) {
  const leaders = struktur.filter((item) => item.level === 1);
  const executors = struktur.filter((item) => item.level === 2);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="grid grid-cols-1 gap-3 sm:mx-auto sm:max-w-lg sm:grid-cols-2 sm:gap-5">
        {leaders.map((item) => (
          <OrgNode key={item.id} item={item} />
        ))}
      </div>
      {executors.length > 0 && (
        <>
          <div
            className="relative mx-auto my-4 hidden h-8 max-w-lg sm:block"
            aria-hidden="true"
          >
            <div className="absolute left-1/4 right-1/4 top-0 h-px bg-[var(--border)]" />
            <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-[var(--border)]" />
            <div className="absolute left-1/4 top-0 h-8 w-px bg-[var(--border)]" />
            <div className="absolute right-1/4 top-0 h-8 w-px bg-[var(--border)]" />
          </div>
          <div
            className="mx-auto my-4 h-5 w-px bg-[var(--border)] sm:hidden"
            aria-hidden="true"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-4 sm:gap-4">
            {executors.map((item) => (
              <OrgNode key={item.id} item={item} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function Anggota({
  anggotaList = [],
  prodiList = initialProdi,
  selectedProdi = "Semua",
  setSelectedProdi,
  allowSelfRegistration = true,
  onAnggotaRegistered,
}) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [selectedAnggota, setSelectedAnggota] = useState(null);
  const [struktur, setStruktur] = useState(defaultStruktur);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [registerSaving, setRegisterSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    name: "",
    nickname: "",
    prodi: prodiList[0] || initialProdi[0] || "",
    nim: "",
    birthday: "2006-01-01",
    instagram: "",
    quote: "",
    photo: "",
  });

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
          .channel("struktur-pengurus-anggota-realtime")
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

  const query = search.trim().toLowerCase();
  const activeProdi = selectedProdi || "Semua";
  const filtered = anggotaList
    .filter((item) => {
      const matchProdi =
        activeProdi === "Semua" ||
        (item.prodi && item.prodi.toLowerCase() === activeProdi.toLowerCase());
      return (
        matchProdi &&
        (String(item.name || "")
          .toLowerCase()
          .includes(query) ||
          String(item.nickname || "")
            .toLowerCase()
            .includes(query) ||
          String(item.nim || "")
            .toLowerCase()
            .includes(query) ||
          String(item.quote || "")
            .toLowerCase()
            .includes(query))
      );
    })
    // Prioritaskan anggota yang berulang tahun hari ini (WIB) di urutan atas.
    .sort(
      (a, b) =>
        Number(isBirthdayToday(b.birthday)) -
        Number(isBirthdayToday(a.birthday)),
    );

  const birthdayCount = filtered.filter((member) =>
    isBirthdayToday(member.birthday),
  ).length;

  const formatTanggalIndo = (value) => formatBirthdayIndo(value);

  const openRegisterModal = () => {
    const defaultProdi =
      activeProdi !== "Semua"
        ? activeProdi
        : prodiList[0] || initialProdi[0] || "";
    setRegisterForm({
      name: "",
      nickname: "",
      prodi: defaultProdi,
      nim: "",
      birthday: "",
      instagram: "",
      quote: "",
      photo: "",
    });
    setRegisterModalOpen(true);
  };

  const handleRegisterPhotoChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const { url } = await uploadAnggotaPhoto(
        file,
        registerForm.name || registerForm.nickname || "mahasiswa",
      );
      setRegisterForm((prev) => ({ ...prev, photo: url }));
      toast.success("Foto siap disimpan", "Ukuran foto otomatis dikompresi.");
    } catch (error) {
      toast.error(
        "Gagal memproses foto",
        error?.message || "Coba pilih foto lain.",
      );
    } finally {
      setPhotoUploading(false);
      event.target.value = "";
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    if (registerSaving || photoUploading) return;
    if (!registerForm.name.trim() || !registerForm.prodi) {
      toast.error(
        "Data belum lengkap",
        "Nama lengkap dan Program Studi wajib diisi.",
      );
      return;
    }

    setRegisterSaving(true);
    try {
      const record = await registerAnggotaMandiri(registerForm);
      onAnggotaRegistered?.(record);
      setRegisterModalOpen(false);
      toast.success(
        "Profil berhasil didaftarkan!",
        `${record.name} sudah masuk ke direktori ${record.prodi}.`,
      );
    } catch (error) {
      toast.error(
        "Pendaftaran gagal",
        error?.message || "Terjadi kesalahan saat menyimpan data.",
      );
    } finally {
      setRegisterSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header Direktori */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              MAHASISWA & SIVITAS
            </span>
            <span className="font-mono-tech text-xs text-[var(--muted)]">
              · {anggotaList.length} Terdaftar
            </span>
            <span className="sticker-note text-base">kenalan yuk!</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-4xl">
            Direktori Anggota Per Prodi
            <span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
            Temukan dan kenali seluruh mahasiswa di setiap Program Studi
            Fakultas Teknologi Informasi dan Aktuaria.
          </p>
        </div>

        {allowSelfRegistration && (
          <button
            type="button"
            onClick={openRegisterModal}
            className="editorial-btn-primary spring-press inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-xs shadow-sm sm:text-sm"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Daftarkan Profil Saya</span>
          </button>
        )}
      </div>

      {/* Filter Mood Chips & Search Capsule */}
      <div className="editorial-card p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Prodi Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedProdi?.("Semua")}
              className={`spring-press whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                activeProdi === "Semua"
                  ? "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              Semua Prodi ({anggotaList.length})
            </button>
            {prodiList.map((prodi) => {
              const count = anggotaList.filter(
                (item) =>
                  String(item.prodi || "")
                    .trim()
                    .toLowerCase() === prodi.trim().toLowerCase(),
              ).length;
              const isActive =
                activeProdi.toLowerCase() === prodi.trim().toLowerCase();
              return (
                <button
                  key={prodi}
                  type="button"
                  onClick={() => setSelectedProdi?.(prodi)}
                  className={`spring-press flex whitespace-nowrap items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  <span>{prodi}</span>
                  <span
                    className={`font-mono-tech rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isActive
                        ? "opacity-80"
                        : "bg-[var(--card)] text-[var(--text)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Input Capsule */}
          <div className="flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs transition-colors focus-within:border-[var(--muted)]">
            <span className="text-sm text-[var(--muted)]">🔍</span>
            <input
              aria-label="Cari anggota berdasarkan nama, NIM, panggilan, atau quote"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari anggota, NIM, panggilan..."
              className="w-full bg-transparent text-[var(--text)] placeholder-[var(--muted)] outline-none sm:w-64"
            />
            {search && (
              <button
                type="button"
                aria-label="Hapus pencarian anggota"
                onClick={() => setSearch("")}
                className="text-xs text-[var(--muted)] hover:text-[var(--text)]"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--text)] sm:text-lg">
            <span>Daftar Mahasiswa:</span>
            <span className="font-semibold text-[var(--accent)]">
              {activeProdi}
            </span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {birthdayCount > 0 && (
              <span className="font-mono-tech shrink-0 rounded-full border border-[var(--accent)] bg-[var(--surface)] px-3 py-0.5 text-xs font-bold text-[var(--accent)]">
                🎂 {birthdayCount} ultah hari ini
              </span>
            )}
            <span className="font-mono-tech shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-0.5 text-xs font-semibold text-[var(--muted)]">
              {filtered.length} mahasiswa
            </span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            variant="default"
            title="Tidak ada mahasiswa ditemukan"
            description="Coba ubah kata kunci pencarian atau ganti filter Program Studi."
            actionLabel={
              search || activeProdi !== "Semua"
                ? "Reset Pencarian & Filter"
                : undefined
            }
            onAction={
              search || activeProdi !== "Semua"
                ? () => {
                    setSearch("");
                    setSelectedProdi?.("Semua");
                  }
                : undefined
            }
          />
        ) : (
          <div
            key={activeProdi}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          >
            {filtered.map((member, index) => {
              const birthdayToday = isBirthdayToday(member.birthday);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedAnggota(member)}
                  aria-label={`Lihat detail profil ${member.name}`}
                  style={{ "--stagger-index": Math.min(index, 8) }}
                  className={`animate-card-stagger spring-press group relative flex w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-colors ${
                    birthdayToday
                      ? "birthday-card border-[var(--accent)] bg-[var(--surface)]"
                      : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)]"
                  }`}
                >
                  {birthdayToday && <BirthdaySparks />}
                  <div className="relative z-[1]">
                    {/* Avatar & Badges */}
                    <div className="mb-3 flex items-start gap-3">
                      <div
                        className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border bg-[var(--surface)] ${birthdayToday ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
                      >
                        <img
                          src={member.photo}
                          alt={member.name}
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                          onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(member.name)}`;
                          }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-tech inline-block max-w-full truncate rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                            {member.prodi || "FTIA"}
                          </span>
                          {birthdayToday && (
                            <span className="font-mono-tech inline-block rounded-full bg-[var(--accent-badge-bg)] px-2 py-0.5 text-[9px] font-bold text-white">
                              🎂 ULTAH
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 line-clamp-1 text-sm font-bold text-[var(--text)]">
                          {member.name}
                        </h3>
                        <p className="text-[11px] font-medium text-[var(--muted)]">
                          &quot;
                          {member.nickname ||
                            String(member.name || "Mahasiswa").split(" ")[0]}
                          &quot;
                        </p>
                        {member.nim && member.nim !== "-" && (
                          <p className="font-mono-tech mt-0.5 text-[10px] text-[var(--muted)]">
                            NIM: {member.nim}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Quote box */}
                    <div className="min-h-[56px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs italic leading-relaxed text-[var(--text)] break-words line-clamp-3">
                      &ldquo;
                      {member.quote ||
                        "Fokus pada proses, hasil akan mengikuti alurnya."}
                      &rdquo;
                    </div>
                  </div>

                  <div className="relative z-[1] mt-3.5 flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--muted)]">
                    <span>Klik untuk detail</span>
                    <span className="font-bold text-[var(--text)] transition-transform duration-150 group-hover:translate-x-0.5">
                      →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Section Struktur Pengurus Kelas */}
      <section className="border-t border-[var(--border)] pt-10">
        <div className="editorial-card p-5 sm:p-8">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--text)] sm:text-xl">
                🏛️ Struktur Pengurus Kelas
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Ketua Kelas dan Wakil Ketua Kelas
              </p>
            </div>
            <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)]">
              {struktur.length} Pengurus
            </span>
          </div>
          <StructureTree struktur={struktur} />
        </div>
      </section>

      {/* Modal Detail Anggota (Terpusat di Mobile & Desktop) */}
      <ResponsiveModal
        isOpen={Boolean(selectedAnggota)}
        onClose={() => setSelectedAnggota(null)}
        maxWidth="max-w-md"
        mobileLayout="center"
      >
        {selectedAnggota &&
          (() => {
            const selectedIsBirthday = isBirthdayToday(
              selectedAnggota.birthday,
            );
            return (
              <div className="relative text-center">
                {selectedIsBirthday && <ConfettiBurst />}

                {selectedIsBirthday && (
                  <div className="relative z-[1] mb-4 rounded-xl border border-[var(--accent)] bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-sm font-extrabold text-[var(--accent)]">
                      🎉 Selamat Ulang Tahun, {selectedAnggota.name}! 🎂
                    </p>
                    <p className="font-mono-tech mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                      Semoga sehat &amp; sukses selalu
                    </p>
                  </div>
                )}

                <div className="relative z-[1]">
                  <div
                    className={`mx-auto h-28 w-28 sm:h-32 sm:w-32 overflow-hidden rounded-2xl border bg-[var(--surface)] ${selectedIsBirthday ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
                  >
                    <img
                      src={selectedAnggota.photo}
                      alt={selectedAnggota.name}
                      width={128}
                      height={128}
                      className="h-full w-full object-cover"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(selectedAnggota.name)}`;
                      }}
                    />
                  </div>

                  <h3 className="mt-4 text-lg font-extrabold text-[var(--text)] sm:text-xl">
                    {selectedAnggota.name}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--muted)] sm:text-sm">
                    {selectedAnggota.nickname
                      ? `"${selectedAnggota.nickname.replace(/&quot;/g, "").trim()}"`
                      : selectedAnggota.name}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {selectedAnggota.prodi && (
                      <span className="font-mono-tech inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)]">
                        🎓 {selectedAnggota.prodi}
                      </span>
                    )}
                    {selectedAnggota.nim && selectedAnggota.nim !== "-" && (
                      <span className="font-mono-tech inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text)]">
                        🎫 NIM: {selectedAnggota.nim}
                      </span>
                    )}
                    {selectedAnggota.birthday && (
                      <span className="font-mono-tech inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--accent)]">
                        🎂 {formatTanggalIndo(selectedAnggota.birthday)}
                      </span>
                    )}
                    {selectedAnggota.instagram && (
                      <a
                        href={`https://instagram.com/${selectedAnggota.instagram.replace(/^@/, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-tech inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
                      >
                        ◎ @{selectedAnggota.instagram.replace(/^@/, "")}
                      </a>
                    )}
                  </div>

                  {selectedAnggota.quote && (
                    <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs italic leading-relaxed text-[var(--text)] sm:text-sm">
                      &ldquo;{selectedAnggota.quote}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
      </ResponsiveModal>

      {/* Modal Input Mandiri Data Mahasiswa (Sementara, dikontrol Admin) */}
      <ResponsiveModal
        isOpen={registerModalOpen && allowSelfRegistration}
        onClose={() => {
          if (!registerSaving) setRegisterModalOpen(false);
        }}
        maxWidth="max-w-lg"
        mobileLayout="center"
      >
        <div className="space-y-4">
          <div>
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Pendataan Mandiri Dibuka
            </span>
            <h3 className="mt-2 text-lg font-extrabold text-[var(--text)]">
              Daftarkan Profil Anggota
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Isi data dirimu sekali agar otomatis masuk ke direktori kelas.
              Untuk perubahan/hapus setelah dikirim, hubungi Admin.
            </p>
          </div>

          <form onSubmit={handleRegisterSubmit} className="space-y-3">
            {/* Upload Foto + Preview */}
            <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
                <img
                  src={
                    registerForm.photo ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(registerForm.name || "classhub")}`
                  }
                  alt="Preview foto profil"
                  width={56}
                  height={56}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--muted)]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {photoUploading
                      ? "Mengompres foto..."
                      : "Pilih Foto Profil"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={photoUploading || registerSaving}
                    onChange={handleRegisterPhotoChange}
                    className="sr-only"
                  />
                </label>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  Opsional (maks 5 MB, otomatis dikompresi). Kosong = avatar
                  otomatis.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  Nama Lengkap *
                </span>
                <input
                  required
                  value={registerForm.name}
                  onChange={(e) =>
                    setRegisterForm({ ...registerForm, name: e.target.value })
                  }
                  disabled={registerSaving}
                  placeholder="Contoh: Ahmad Syauqi"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  Nama Panggilan
                </span>
                <input
                  value={registerForm.nickname}
                  onChange={(e) =>
                    setRegisterForm({
                      ...registerForm,
                      nickname: e.target.value,
                    })
                  }
                  disabled={registerSaving}
                  placeholder="Contoh: Syauqi"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  Program Studi *
                </span>
                <select
                  required
                  value={registerForm.prodi}
                  onChange={(e) =>
                    setRegisterForm({ ...registerForm, prodi: e.target.value })
                  }
                  disabled={registerSaving}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                >
                  {(prodiList.length > 0 ? prodiList : initialProdi).map(
                    (p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  NIM
                </span>
                <input
                  value={registerForm.nim}
                  onChange={(e) =>
                    setRegisterForm({ ...registerForm, nim: e.target.value })
                  }
                  disabled={registerSaving}
                  placeholder="Contoh: 2610..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  Tanggal Lahir
                </span>
                <input
                  type="date"
                  value={registerForm.birthday}
                  onChange={(e) =>
                    setRegisterForm({
                      ...registerForm,
                      birthday: e.target.value,
                    })
                  }
                  disabled={registerSaving}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-[var(--text)]">
                  Instagram
                </span>
                <input
                  value={registerForm.instagram}
                  onChange={(e) =>
                    setRegisterForm({
                      ...registerForm,
                      instagram: e.target.value,
                    })
                  }
                  disabled={registerSaving}
                  placeholder="@username"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-[var(--text)]">
                Quote / Motto Pribadi
              </span>
              <textarea
                rows={2}
                value={registerForm.quote}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, quote: e.target.value })
                }
                disabled={registerSaving}
                placeholder="Contoh: Tetap tenang, terus berkembang!"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRegisterModalOpen(false)}
                disabled={registerSaving}
                className="editorial-btn-secondary px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={registerSaving || photoUploading}
                className="editorial-btn-primary px-5 py-2 text-xs disabled:opacity-60"
              >
                {registerSaving ? "Menyimpan..." : "Kirim & Simpan Profil"}
              </button>
            </div>
          </form>
        </div>
      </ResponsiveModal>
    </div>
  );
}

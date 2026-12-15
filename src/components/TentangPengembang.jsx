import { useState } from "react";
import { ChevronDown, ExternalLink, Sparkles, BadgeCheck } from "lucide-react";
import TiltCard from "./TiltCard";

function InstagramIcon({ className = "h-4 w-4" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

const TECH_STACK = ["React 19", "Tailwind CSS", "Supabase", "Vercel"];

const DEVELOPERS = [
  {
    id: "jay",
    codeTag: "DEV / 01",
    name: "Abdul Ziyad Al Hadi",
    alias: "Jay",
    initials: "AZ",
    role: "Full-Stack Developer & Software QA",
    videoSrc: "/jay.dev.bg.mp4",
    avatarSrc: "/logo-jay-dev.jpeg",
    instagramHandle: "@jaycblee_",
    instagramUrl: "https://www.instagram.com/jaycblee_?gwpx=MzFpYjRkZTN5dXN3",
    ringAccent: "ring-orange-400/50 shadow-[0_0_16px_rgba(232,93,53,0.28)]",
    badgeAccent: "text-orange-300 border-orange-400/25 bg-orange-500/15",
  },
  {
    id: "Ahmad",
    codeTag: "DEV / 02",
    name: "Ahmad Abdul Mujahid",
    alias: "Matt",
    initials: "AH",
    role: "Lead Frontend & UI/UX Engineer",
    videoSrc: "/ahmad.dev.bg.mp4",
    avatarSrc: "/logo-ahmad-dev.jpg",
    instagramHandle: "@zenithsyam",
    instagramUrl: "https://www.instagram.com/zenithsyam?knvt=ZWhwZnRoeHR1bDA4",
    ringAccent: "ring-sky-400/50 shadow-[0_0_16px_rgba(56,189,248,0.28)]",
    badgeAccent: "text-sky-300 border-sky-400/25 bg-sky-500/15",
  },
];

function DeveloperAvatar({ dev }) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(dev.avatarSrc) && !imgError;

  return (
    <div
      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-zinc-950 bg-zinc-900 shadow-2xl flex items-center justify-center font-bold text-xl sm:text-2xl text-white overflow-hidden ring-2 ${dev.ringAccent}`}
    >
      {showImage ? (
        <img
          src={dev.avatarSrc}
          alt={dev.name}
          width={96}
          height={96}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover rounded-full"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span className="font-mono-tech flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-700/80 via-zinc-900 to-black text-xl sm:text-2xl font-bold tracking-wider text-white">
          {dev.initials}
        </span>
      )}
    </div>
  );
}

function DeveloperCard({ dev, isExpanded }) {
  return (
    <TiltCard maxTilt={3.5} className="h-full">
      <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 text-white shadow-2xl transition-all duration-300 hover:border-white/25">
        {/* Banner Video Latar Belakang */}
        <div className="relative h-72 sm:h-80 md:h-96 rounded-t-3xl">
          <div className="absolute inset-0 overflow-hidden rounded-t-3xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
            {isExpanded && (
              <video
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                src={dev.videoSrc}
                aria-hidden="true"
                className="object-cover w-full h-full"
              />
            )}
            {/* Gradient halus agar transisi ke area bawah mulus */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/35 to-black/25"
            />
          </div>

          {/* Badge DEV // 01 di pojok kanan atas */}
          <span className="font-mono-tech absolute top-4 right-4 z-10 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white/80 backdrop-blur-md">
            {dev.codeTag}
          </span>

          {/* Avatar Overlapping di Pojok Kanan Bawah Banner */}
          <div className="absolute bottom-0 right-5 translate-y-1/2 z-20">
            <DeveloperAvatar dev={dev} />
          </div>
        </div>

        {/* Area Konten Bawah Banner */}
        <div className="flex flex-1 flex-col justify-between gap-5 pt-12 sm:pt-14 pb-6 px-6">
          {/* Identitas: Nama + Centang Biru + Panggilan, lalu Role */}
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-2 flex-wrap text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white">
              <span>{dev.name}</span>
              <BadgeCheck
                className="w-5 h-5 sm:w-6 sm:h-6 text-white fill-[#0095F6] shrink-0 inline-block drop-shadow"
                aria-label="Terverifikasi"
              />
              <span className="font-mono-tech inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-xs font-bold text-white/90">
                {dev.alias}
              </span>
            </h3>

            <div>
              <span
                className={`inline-flex items-center rounded-full border py-0.5 px-2.5 text-xs font-medium tracking-wide backdrop-blur-md ${dev.badgeAccent}`}
              >
                {dev.role}
              </span>
            </div>
          </div>

          {/* Media Sosial + Pill Instagram */}
          <div className="space-y-2">
            <span className="font-mono-tech block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Media sosial
            </span>
            <a
              href={dev.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={isExpanded ? 0 : -1}
              aria-label={`Kunjungi Instagram ${dev.name} (${dev.alias})`}
              className="group/ig flex w-full items-center justify-between gap-3 rounded-full border border-white/15 bg-white/10 py-2.5 px-3.5 backdrop-blur-md transition-all duration-200 hover:border-white/30 hover:bg-white/20 active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-tr from-amber-500/30 via-rose-500/30 to-purple-500/30 text-white">
                  <InstagramIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0 leading-tight">
                  <span className="font-mono-tech block text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                    Instagram
                  </span>
                  <span className="block truncate text-xs font-bold text-white sm:text-sm">
                    {dev.instagramHandle}
                  </span>
                </div>
              </div>

              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-200 transition-all duration-200 group-hover/ig:bg-white/20 group-hover/ig:text-white">
                <ExternalLink
                  className="w-4 h-4 transition-transform duration-200 group-hover/ig:translate-x-0.5 group-hover/ig:-translate-y-0.5"
                  aria-hidden="true"
                />
              </span>
            </a>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}

export default function TentangPengembang() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section
      aria-labelledby="tentang-pengembang-heading"
      className="space-y-5 border-t border-[var(--border)] pt-10"
    >
      {/* Header Section 08 */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <span className="font-mono-tech text-sm font-bold text-[var(--accent)]">
            08
          </span>
          <h2
            id="tentang-pengembang-heading"
            className="text-xl font-extrabold tracking-tight text-[var(--text)] sm:text-2xl"
          >
            Tentang ClassHub FTIA & Tim Pengembang
          </h2>
        </div>
        <span className="sticker-note text-lg">di balik layar!</span>
      </div>

      {/* Teaser Card (Collapsed by Default) */}
      <div className="editorial-card p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Tentang ClassHub FTIA
            </span>
            <h3 className="text-lg font-extrabold tracking-tight text-[var(--text)] sm:text-xl">
              Portal Sentral Mahasiswa & Karya Kolaboratif Tim Dev FTIA
            </h3>
            <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              Dibangun untuk menyatukan informasi jadwal kuliah, transparansi
              tugas, pengumuman kelas, serta ruang aspirasi anonim (Menfest)
              dalam satu platform yang cepat dan nyaman digunakan.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-controls="tentang-pengembang-content"
            className="editorial-btn-primary inline-flex min-h-[46px] w-full shrink-0 cursor-pointer items-center justify-center gap-2.5 px-6 py-3 text-sm sm:w-auto"
          >
            <span>
              {isOpen
                ? "Tutup Profil & Cerita Dev"
                : "Buka Profil & Cerita Dev"}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""
                }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Expanded Content with Smooth Grid Transition */}
        <div
          id="tentang-pengembang-content"
          aria-hidden={!isOpen}
          className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out ${isOpen
            ? "grid-rows-[1fr] opacity-100"
            : "pointer-events-none grid-rows-[0fr] opacity-0"
            }`}
        >
          <div className="overflow-hidden">
            <div className="mt-6 space-y-6 border-t border-[var(--border)] pt-6">
              {/* Bagian Atas: Visi ClassHub FTIA & Tech Stack */}
              <div className="editorial-surface space-y-4 p-5 sm:p-6">
                <div className="space-y-2">
                  <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    Visi & Ekosistem Platform
                  </span>
                  <p className="text-xs leading-relaxed text-[var(--text)] sm:text-sm">
                    ClassHub FTIA hadir sebagai pusat kendali informasi kelas
                    agar tidak ada lagi jadwal yang terlewat, tenggat tugas yang
                    simpang siur, atau pengumuman penting yang tenggelam di grup
                    chat. Seluruh fitur dirancang ringan, transparan, dan
                    terhubung real time untuk mendukung produktivitas seluruh
                    mahasiswa FTIA.
                  </p>
                </div>

                {/* Tech Stack Badge Minimalis */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="font-mono-tech mr-1 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Tech Stack:
                  </span>
                  {TECH_STACK.map((tech, idx) => (
                    <span key={tech} className="inline-flex items-center gap-2">
                      <span className="font-mono-tech rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-xs font-semibold text-[var(--text)]">
                        {tech}
                      </span>
                      {idx < TECH_STACK.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="select-none text-xs text-[var(--muted)]"
                        >
                          •
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Bagian Bawah: Developer Showcase (2 Kartu) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text)] sm:text-base">
                    Tim Pengembang ClassHub
                  </h4>
                  <span className="font-mono-tech text-[11px] text-[var(--muted)]">
                    2 Core Contributors
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                  {DEVELOPERS.map((dev) => (
                    <DeveloperCard key={dev.id} dev={dev} isExpanded={isOpen} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

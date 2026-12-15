export function SkeletonMemberGrid({ count = 6 }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Memuat daftar anggota"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="editorial-card flex items-center gap-4 p-4 sm:p-5">
          <div className="skeleton-shimmer h-14 w-14 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="skeleton-shimmer h-4 w-3/4 rounded-lg" />
            <div className="skeleton-shimmer h-3 w-1/2 rounded-md" />
            <div className="skeleton-shimmer h-5 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTugasGrid({ count = 6 }) {
  return (
    <div
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Memuat daftar tugas"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="editorial-card flex flex-col justify-between p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="skeleton-shimmer h-5 w-24 rounded-full" />
              <div className="skeleton-shimmer h-5 w-16 rounded-full" />
            </div>
            <div className="skeleton-shimmer h-3 w-1/3 rounded-md" />
            <div className="skeleton-shimmer h-5 w-4/5 rounded-lg" />
            <div className="space-y-1.5 pt-1">
              <div className="skeleton-shimmer h-3 w-full rounded-md" />
              <div className="skeleton-shimmer h-3 w-5/6 rounded-md" />
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
            <div className="skeleton-shimmer h-4 w-28 rounded-md" />
            <div className="skeleton-shimmer h-7 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonJadwalList({ count = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat jadwal kuliah">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="skeleton-shimmer h-[52px] w-[76px] shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="skeleton-shimmer h-4 w-24 rounded-full" />
              <div className="skeleton-shimmer h-4 w-48 max-w-full rounded-md" />
              <div className="skeleton-shimmer h-3 w-36 rounded-md" />
            </div>
          </div>
          <div className="skeleton-shimmer h-7 w-24 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonMenfestGrid({ count = 4 }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
      aria-busy="true"
      aria-label="Memuat pesan menfest"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="editorial-card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="skeleton-shimmer h-5 w-28 rounded-full" />
            <div className="skeleton-shimmer h-4 w-16 rounded-md" />
          </div>
          <div className="space-y-2">
            <div className="skeleton-shimmer h-3.5 w-full rounded-md" />
            <div className="skeleton-shimmer h-3.5 w-11/12 rounded-md" />
            <div className="skeleton-shimmer h-3.5 w-3/4 rounded-md" />
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
            <div className="skeleton-shimmer h-4 w-24 rounded-md" />
            <div className="skeleton-shimmer h-8 w-16 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonMasonryGallery() {
  const heights = ['h-48', 'h-64', 'h-56', 'h-72', 'h-56', 'h-48'];
  return (
    <div
      className="columns-1 gap-4 sm:columns-2 lg:columns-3"
      aria-busy="true"
      aria-label="Memuat galeri dokumentasi"
    >
      {heights.map((hClass, idx) => (
        <div
          key={idx}
          className={`skeleton-shimmer mb-4 break-inside-avoid rounded-2xl border border-[var(--border)] ${hClass}`}
        />
      ))}
    </div>
  );
}

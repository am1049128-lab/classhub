export default function EmptyState({
  variant = "default",
  title = "Belum ada data",
  description = "Data yang kamu cari belum tersedia saat ini.",
  actionLabel,
  onAction,
}) {
  const renderIcon = () => {
    if (variant === "jadwal") {
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className="h-12 w-12 text-[var(--accent)]"
          aria-hidden="true"
        >
          <rect
            x="8"
            y="10"
            width="32"
            height="30"
            rx="6"
            stroke="currentColor"
            strokeWidth="2"
            className="animate-stroke-draw"
          />
          <path
            d="M16 6v6M32 6v6M8 19h32M18 28l4 4 8-8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-stroke-draw"
            style={{ animationDelay: "150ms" }}
          />
        </svg>
      );
    }

    if (variant === "tugas") {
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className="h-12 w-12 text-[var(--accent)]"
          aria-hidden="true"
        >
          <path
            d="M14 8h20a4 4 0 014 4v26a4 4 0 01-4 4H14a4 4 0 01-4-4V12a4 4 0 014-4z"
            stroke="currentColor"
            strokeWidth="2"
            className="animate-stroke-draw"
          />
          <path
            d="M17 19h14M17 26h10M17 33l3 3 6-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-stroke-draw"
            style={{ animationDelay: "150ms" }}
          />
        </svg>
      );
    }

    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="h-12 w-12 text-[var(--accent)]"
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r="12"
          stroke="currentColor"
          strokeWidth="2"
          className="animate-stroke-draw"
        />
        <path
          d="M31 31l9 9M18 22h8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="animate-stroke-draw"
          style={{ animationDelay: "150ms" }}
        />
      </svg>
    );
  };

  return (
    <div className="animate-card-stagger flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)]/60 px-6 py-12 text-center">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-inner">
        {renderIcon()}
      </div>
      <h3 className="text-base font-bold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="spring-press mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

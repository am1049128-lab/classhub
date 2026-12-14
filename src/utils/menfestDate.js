export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Mengurai nilai `created_at` Menfest menjadi epoch milidetik yang valid.
 * Mengembalikan `null` jika kosong atau tidak valid (tidak pernah fallback ke `Date.now()`).
 */
export function parseMenfestTimestamp(createdAt) {
  if (createdAt === null || createdAt === undefined || createdAt === "") {
    return null;
  }

  if (typeof createdAt === "number") {
    return Number.isFinite(createdAt) ? createdAt : null;
  }

  const parsedMs = new Date(createdAt).getTime();
  return Number.isFinite(parsedMs) ? parsedMs : null;
}

/**
 * Menentukan apakah satu item Menfest masih aktif dalam masa berlaku 7 hari
 * berdasarkan umur masing-masing item (`ageInMs <= SEVEN_DAYS_MS`).
 */
export function isMenfestActive(item, nowMs = Date.now()) {
  const createdMs = parseMenfestTimestamp(item?.created_at);
  if (createdMs === null) return false;

  const ageInMs = nowMs - createdMs;
  return ageInMs <= SEVEN_DAYS_MS;
}

/**
 * Menyaring daftar Menfest secara per-item (hanya menyisakan item <= 7 hari)
 * dan mengurutkannya dari yang terbaru ke terlama (`created_at DESC`).
 */
export function filterAndSortActiveMenfest(items, nowMs = Date.now()) {
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => isMenfestActive(item, nowMs))
    .sort(
      (a, b) =>
        (parseMenfestTimestamp(b?.created_at) ?? 0) -
        (parseMenfestTimestamp(a?.created_at) ?? 0),
    );
}

/**
 * Memformat tanggal dan jam Menfest 100% langsung dari `created_at` asli.
 */
export function formatMenfestDateTime(
  createdAt,
  fallback = "Waktu tidak tersedia",
) {
  const createdMs = parseMenfestTimestamp(createdAt);
  if (createdMs === null) return fallback;

  return new Date(createdMs).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

/**
 * Memformat tanggal Menfest (tanpa jam) 100% langsung dari `created_at` asli.
 */
export function formatMenfestDateOnly(
  createdAt,
  fallback = "Tanggal tidak tersedia",
) {
  const createdMs = parseMenfestTimestamp(createdAt);
  if (createdMs === null) return fallback;

  return new Date(createdMs).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

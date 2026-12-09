export const TUGAS_STATUS_AKTIF = 'Ada Tugas';
export const TUGAS_STATUS_SELESAI = 'Tugas Selesai';

/**
 * Mengurai string deadline tugas (`YYYY-MM-DD` atau ISO) dan menghitung
 * apakah tenggat waktu sudah terlewati terhadap `now`.
 */
export function parseTugasDeadline(deadlineValue, now = Date.now()) {
  const raw = String(deadlineValue || '').trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const isValid =
    isDateOnly ||
    (raw.includes('T') && Number.isFinite(new Date(raw).getTime()));

  if (!isValid) {
    return {
      date: null,
      timestamp: null,
      isValid: false,
      isExpired: false,
      diffDays: null,
    };
  }

  const date = new Date(isDateOnly ? `${raw}T23:59:59` : raw);
  const timestamp = date.getTime();
  if (!Number.isFinite(timestamp)) {
    return {
      date: null,
      timestamp: null,
      isValid: false,
      isExpired: false,
      diffDays: null,
    };
  }

  // Verifikasi kalender valid untuk format YYYY-MM-DD (misal menolak 2026-02-31).
  if (isDateOnly) {
    const [y, m, d] = raw.split('-').map(Number);
    if (
      date.getFullYear() !== y ||
      date.getMonth() + 1 !== m ||
      date.getDate() !== d
    ) {
      return {
        date: null,
        timestamp: null,
        isValid: false,
        isExpired: false,
        diffDays: null,
      };
    }
  }

  const isExpired = now > timestamp;
  const diffDays = Math.ceil((timestamp - now) / 86400000);

  return { date, timestamp, isValid: true, isExpired, diffDays };
}

/**
 * Menormalkan nilai status tersimpan dari Admin atau data lama ke 2 status baku:
 * 'Ada Tugas' | 'Tugas Selesai'.
 */
export function normalizeAdminTugasStatus(status) {
  const normalized = String(status || '').trim().toLowerCase();
  if (normalized === 'selesai' || normalized === 'tugas selesai') {
    return TUGAS_STATUS_SELESAI;
  }
  return TUGAS_STATUS_AKTIF;
}

/**
 * Menghitung status efektif tugas untuk ditampilkan:
 * - Jika ditandai selesai oleh admin ATAU melewati deadline -> 'Tugas Selesai'
 * - Selain itu -> 'Ada Tugas'
 */
export function getEffectiveTugasStatus(tugas, now = Date.now()) {
  if (normalizeAdminTugasStatus(tugas?.status) === TUGAS_STATUS_SELESAI) {
    return TUGAS_STATUS_SELESAI;
  }
  const { isExpired } = parseTugasDeadline(tugas?.deadline, now);
  return isExpired ? TUGAS_STATUS_SELESAI : TUGAS_STATUS_AKTIF;
}

/**
 * Bernilai true jika tugas masih aktif (status efektif 'Ada Tugas').
 */
export function isTugasAktif(tugas, now = Date.now()) {
  return getEffectiveTugasStatus(tugas, now) === TUGAS_STATUS_AKTIF;
}

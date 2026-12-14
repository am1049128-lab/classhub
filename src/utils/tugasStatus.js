export const TUGAS_STATUS_AKTIF = 'Ada Tugas';
export const TUGAS_STATUS_SELESAI = 'Tugas Selesai';

function getWibDatePartsFromMs(ms) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));

  return {
    year: Number(parts.find((p) => p.type === 'year')?.value || 0),
    month: Number(parts.find((p) => p.type === 'month')?.value || 1),
    day: Number(parts.find((p) => p.type === 'day')?.value || 1),
  };
}

/**
 * Mengurai string deadline tugas (`YYYY-MM-DD` atau ISO) ke WIB (`Asia/Jakarta`)
 * dan menghitung selisih hari kalender serta apakah tenggat waktu sudah lewat.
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

  // Tanggal tanpa jam dievaluasi sebagai akhir hari di WIB (+07:00).
  const date = new Date(isDateOnly ? `${raw}T23:59:59+07:00` : raw);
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
    const utcCheck = new Date(Date.UTC(y, m - 1, d));
    if (
      utcCheck.getUTCFullYear() !== y ||
      utcCheck.getUTCMonth() + 1 !== m ||
      utcCheck.getUTCDate() !== d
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
  const nowWib = getWibDatePartsFromMs(now);
  const deadlineWib = getWibDatePartsFromMs(timestamp);
  const nowDayUtc = Date.UTC(nowWib.year, nowWib.month - 1, nowWib.day);
  const deadlineDayUtc = Date.UTC(
    deadlineWib.year,
    deadlineWib.month - 1,
    deadlineWib.day,
  );
  const diffDays = Math.round((deadlineDayUtc - nowDayUtc) / 86400000);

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

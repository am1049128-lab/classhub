export function matchesJadwalProdi(itemProdi, filterProdi) {
  const target = String(filterProdi || '').trim().toLowerCase();
  if (!target || target === 'semua' || target === 'semua prodi') return true;

  const item = String(itemProdi || '').trim().toLowerCase();
  if (!item || item === 'semua' || item === 'semua prodi') return true;

  if (target.includes('ilmu komputer') || target.includes('ilkom')) {
    return item.includes('ilmu komputer') || item.includes('ilkom');
  }

  if (
    target.includes('sistem teknologi informasi') ||
    target.includes('sistem informasi') ||
    target.includes('sti')
  ) {
    return (
      item.includes('sti') ||
      item.includes('sistem teknologi informasi') ||
      item.includes('sistem informasi')
    );
  }

  if (target.includes('aktuaria')) {
    return item.includes('aktuaria');
  }

  return item === target || item.includes(target);
}

export function getJadwalClassBadge(item) {
  const prodi = String(item?.prodi || '').trim().toLowerCase();
  const ruangan = String(item?.ruangan || '').trim();

  if (!prodi || prodi === 'semua' || prodi === 'semua prodi') {
    return {
      label: 'GABUNG',
      className:
        'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    };
  }

  if (prodi.includes('aktuaria')) {
    return {
      label: `PISAH • ${ruangan || '301 Pusat'}`,
      className:
        'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400',
    };
  }

  if (
    prodi.includes('ilmu komputer') ||
    prodi.includes('ilkom') ||
    prodi.includes('sti') ||
    prodi.includes('sistem teknologi informasi') ||
    prodi.includes('sistem informasi')
  ) {
    return {
      label: 'KHUSUS ILKOM & STI',
      className:
        'border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-400',
    };
  }

  return {
    label: item?.prodi || 'Semua Prodi',
    className: 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)]',
  };
}

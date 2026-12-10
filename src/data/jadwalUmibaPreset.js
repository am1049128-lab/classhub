// Template Jadwal Resmi FTIA UMIBA Semester 1 (Kelas Pagi)
// Terdiri dari 6 MK Gabung (303 LAB), 2 MK Khusus STI & Ilkom (303 LAB), dan 2 MK Khusus Ilmu Aktuaria (301 Pusat).

const JADWAL_GABUNG_FTIA = [
  {
    hari: "Senin",
    jam: "13:00 - 15:00",
    mapel: "Pendidikan Agama",
    guru: "Drs. Nurmansyah",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
  {
    hari: "Senin",
    jam: "15:00 - 17:00",
    mapel: "Bahasa Inggris",
    guru: "Dian Yuthika Rizqi",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
  {
    hari: "Selasa",
    jam: "13:00 - 15:00",
    mapel: "Metode Statistika",
    guru: "Revi Meliyani",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
  {
    hari: "Rabu",
    jam: "13:00 - 15:00",
    mapel: "Kalkulus",
    guru: "Qowiyyul Amin Siregar",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
  {
    hari: "Kamis",
    jam: "13:00 - 15:00",
    mapel: "Algoritma dan Pemrograman",
    guru: "Okto Kurnia",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
  {
    hari: "Kamis",
    jam: "15:00 - 17:00",
    mapel: "Pancasila",
    guru: "Ahmad Fajar Sidiq",
    ruangan: "303 LAB",
    prodi: "Semua",
  },
];

const JADWAL_KHUSUS_ILKOM_STI = [
  {
    hari: "Selasa",
    jam: "15:00 - 17:00",
    mapel: "Pengantar Ilmu Komputer",
    guru: "Ahmad Fajar Sidiq",
    ruangan: "303 LAB",
    prodi: "Ilmu Komputer & STI",
  },
  {
    hari: "Rabu",
    jam: "15:00 - 17:00",
    mapel: "Sistem Basis Data",
    guru: "M. Reza F. Tanjung",
    ruangan: "303 LAB",
    prodi: "Ilmu Komputer & STI",
  },
];

const JADWAL_KHUSUS_AKTUARIA = [
  {
    hari: "Selasa",
    jam: "15:00 - 17:00",
    mapel: "Pengantar Ilmu Ekonomi",
    guru: "F Anthon Panguruk",
    ruangan: "301 Pusat",
    prodi: "Ilmu Aktuaria",
  },
  {
    hari: "Rabu",
    jam: "15:00 - 17:00",
    mapel: "Pengantar Teori Peluang",
    guru: "Qowiyyul Amin Siregar",
    ruangan: "301 Pusat",
    prodi: "Ilmu Aktuaria",
  },
];

export const JADWAL_UMIBA_S1_FTIA = [
  ...JADWAL_GABUNG_FTIA,
  ...JADWAL_KHUSUS_ILKOM_STI,
  ...JADWAL_KHUSUS_AKTUARIA,
];

export const JADWAL_UMIBA_ILKOM_STI = [
  ...JADWAL_GABUNG_FTIA,
  ...JADWAL_KHUSUS_ILKOM_STI,
];

export const JADWAL_UMIBA_AKTUARIA = [
  ...JADWAL_GABUNG_FTIA,
  ...JADWAL_KHUSUS_AKTUARIA,
];

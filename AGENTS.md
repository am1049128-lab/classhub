---
description: Panduan workflow GitHub & auto-deploy Vercel untuk workspace ClassHub
---

# ClassHub Workspace Guidelines

## Verifikasi, Commit & Auto-Deploy (GitHub -> Vercel)
- Setelah menyelesaikan perubahan kode, selalu jalankan verifikasi `npm run lint` dan `npm run build` sebelum melakukan commit.
- Setelah verifikasi berhasil, stage perubahan terkait (jangan pernah memasukkan `.env`, `.env.local`, `.vercel`, atau file log sementara), buat commit dengan pesan ringkas dan jelas, lalu jalankan `git push origin main`.
- Repository `origin` (`am1049128-lab/classhub`) terhubung langsung ke project Vercel `leon-954d/classhub` (`https://classhub-sage.vercel.app`), sehingga setiap `git push origin main` otomatis memicu deployment produksi di Vercel.
- Jika deployment otomatis dari Git belum terpicu atau akun GitHub perlu otorisasi ulang di Vercel, gunakan fallback `vercel --prod --yes` lalu verifikasi status deployment `READY`.

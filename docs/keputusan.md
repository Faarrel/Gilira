# Keputusan

## Tahap 0

- TypeScript 6, bukan 7: `@astrojs/check`, `@astrojs/svelte`, dan `typescript-eslint` belum mendukung 7.
- Skrip (`scripts/*.ts`) dijalankan langsung oleh Node tanpa `tsx`. Karena itu impor relatif memakai akhiran `.ts`.
- `output: 'server'`: semua halaman dirender saat diminta.
- `id` berupa integer auto-increment. Waktu disimpan sebagai epoch milidetik.
- `sesi`, `loket_layanan`, dan `panggilan` tanpa `instansi_id`: instansinya mengikuti tabel induk.
- "Email atau username" disimpan dalam satu kolom `username`.
- `instansi` mendapat `wajib_no_hp` dan `prioritas_aktif`, karena bagian 7.1 dan 7.5 membutuhkannya.
- `jam_operasional.hari`: 0 = Minggu. `buka` dan `tutup` berformat `HH:MM`.
- Zod, argon2, Playwright, dan lapisan repository ditambahkan di tahap pertama yang memakainya.
- `npm audit` melaporkan 4 temuan sedang dari `esbuild` lama di dalam `drizzle-kit`. Hanya alat pengembangan, tidak ikut berjalan di produksi.

## Dependency

| Paket                                                                                      | Alasan                                                   |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `astro`, `@astrojs/node`                                                                   | Framework dan server Node standalone sesuai spesifikasi. |
| `@astrojs/svelte`, `svelte`                                                                | Island untuk halaman operator dan admin.                 |
| `tailwindcss`, `@tailwindcss/vite`                                                         | Styling sesuai spesifikasi.                              |
| `better-sqlite3`, `drizzle-orm`                                                            | Database SQLite dan query bertipe.                       |
| `drizzle-kit`                                                                              | Membuat file migrasi dari skema.                         |
| `typescript`, `@types/node`, `@types/better-sqlite3`                                       | Tipe dan type check.                                     |
| `@astrojs/check`, `svelte-check`                                                           | Type check untuk file `.astro` dan `.svelte`.            |
| `vitest`                                                                                   | Tes unit dan integrasi.                                  |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-astro`, `eslint-plugin-svelte` | Lint untuk TS, Astro, dan Svelte.                        |
| `prettier`, `prettier-plugin-astro`, `prettier-plugin-svelte`                              | Format kode.                                             |

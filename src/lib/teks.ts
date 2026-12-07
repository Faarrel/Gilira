export const teks = {
  masuk: {
    judul: 'Masuk staf',
    username: 'Username atau email',
    password: 'Password',
    tombol: 'Masuk',
    salah: 'Username atau password salah.',
    terlaluSering: 'Terlalu banyak percobaan. Coba lagi dalam satu menit.',
    gagal: 'Gagal masuk. Coba lagi.',
  },
  keluar: 'Keluar',
  operator: { judul: 'Halaman operator' },
  admin: { judul: 'Halaman admin' },
  segera: 'Fitur halaman ini sedang disiapkan.',
  galat: {
    asal: 'Permintaan ditolak: asal tidak dikenal.',
    belumMasuk: 'Silakan masuk dulu.',
    dilarang: 'Anda tidak punya akses ke halaman ini.',
    masukan: 'Data yang dikirim tidak valid.',
  },
} as const;

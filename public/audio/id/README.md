# Klip suara panggilan

Monitor merangkai klip di folder ini menjadi kalimat:

> "Nomor antrian, A, nol, satu, dua, silakan menuju, loket, tiga."

Nomor tiket dan nomor loket dibaca angka demi angka. Loket 10 dibaca "satu, nol".

## File yang dibutuhkan

Klip kata berformat MP3, bunyi pembuka berformat WAV. Semua memakai nama persis seperti di bawah (huruf kecil).

| File                               | Diucapkan                |
| ---------------------------------- | ------------------------ |
| `intro-antrian.wav`                | bunyi pembuka (opsional) |
| `nomor-antrian.mp3`                | "Nomor antrian"          |
| `silakan-menuju.mp3`               | "silakan menuju"         |
| `loket.mp3`                        | "loket"                  |
| `huruf-a.mp3` sampai `huruf-z.mp3` | "A" sampai "Z"           |
| `angka-0.mp3` sampai `angka-9.mp3` | "nol" sampai "sembilan"  |

Huruf yang tidak dipakai sebagai awalan layanan boleh tidak direkam.

## Klip terpasang

Semua klip di folder ini sudah berisi suara TTS asli (MP3 mono, 44,1 kHz, 128 kbps). Placeholder
senyap tidak dipakai lagi. Monitor tetap menganggap klip yang hilang atau senyap sebagai tidak ada,
lalu membacakan kalimatnya dengan suara bahasa Indonesia bawaan browser (`speechSynthesis`). Jika
browser tidak punya suara bahasa Indonesia, panggilan hanya tampil di layar dan peringatan dicatat
di konsol.

Untuk mengganti klip, timpa file dengan nama yang sama lalu naikkan versi `CACHE` di
`public/sw.js`. Tidak perlu restart server. Monitor yang terbuka mengambil semua klip baru saat
halamannya dimuat ulang.

## Panduan perekaman

1. Rekam satu orang dengan suara jelas dan tempo sedang, di ruangan yang tenang.
2. Ucapkan setiap kata atau huruf dengan intonasi datar, supaya enak dirangkai.
3. Potong hening di awal dan akhir setiap klip. Monitor sudah memberi jeda pendek antar klip.
4. Samakan volume semua klip (normalisasi, misalnya ke -16 LUFS atau puncak -1 dB).
5. Ekspor sebagai **MP3 mono, 64 kbps**.

Contoh dengan ffmpeg, dari rekaman WAV:

```sh
ffmpeg -i rekaman.wav -af "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB,loudnorm=I=-16" -ac 1 -b:a 64k angka-0.mp3
```

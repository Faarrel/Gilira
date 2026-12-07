# Klip suara panggilan

Monitor merangkai klip di folder ini menjadi kalimat:

> "Nomor antrian, A, nol, satu, dua, silakan menuju, loket, tiga."

Nomor tiket dan nomor loket dibaca angka demi angka. Loket 10 dibaca "satu, nol".

## File yang dibutuhkan

Semua file berformat MP3 dan memakai nama persis seperti di bawah (huruf kecil).

| File                               | Diucapkan               |
| ---------------------------------- | ----------------------- |
| `nomor-antrian.mp3`                | "Nomor antrian"         |
| `silakan-menuju.mp3`               | "silakan menuju"        |
| `loket.mp3`                        | "loket"                 |
| `huruf-a.mp3` sampai `huruf-z.mp3` | "A" sampai "Z"          |
| `angka-0.mp3` sampai `angka-9.mp3` | "nol" sampai "sembilan" |

Huruf yang tidak dipakai sebagai awalan layanan boleh tidak direkam.

## Placeholder

File yang ada sekarang adalah **placeholder senyap**. Monitor menganggap klip senyap sama dengan klip
yang hilang. Selama ada klip yang hilang atau senyap untuk sebuah panggilan, monitor membacakan
kalimat itu dengan suara bahasa Indonesia bawaan browser (`speechSynthesis`). Jika browser tidak
punya suara bahasa Indonesia, panggilan hanya tampil di layar dan peringatan dicatat di konsol.

Ganti file satu per satu dengan rekaman asli. Tidak perlu restart server. Muat ulang halaman
monitor dua kali: muatan pertama memperbarui cache service worker, muatan kedua memakainya.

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

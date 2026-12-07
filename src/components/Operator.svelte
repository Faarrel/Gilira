<script lang="ts">
  import { onMount } from 'svelte';
  import { bolehDari, type JenisAksi } from '../lib/antrian/aturan.ts';
  import type { DataOperator } from '../lib/antrian/operator.ts';
  import type { NamaIkon } from '../lib/ikon.ts';
  import { sambungAliran } from '../lib/sse-klien.ts';
  import { teks } from '../lib/teks.ts';
  import Ikon from './Ikon.svelte';

  interface Props {
    nama: string;
    /** The counter this account is tied to (set by the admin), or null. */
    loket: { id: number; nama: string } | null;
  }
  let { nama, loket }: Props = $props();

  const t = teks.operator;
  const JEDA_MS = 10_000;
  const PER_HALAMAN = 10;
  // Icon over label, so three secondary actions fit side by side in the narrow panel.
  const KECIL =
    'tombol-sekunder h-auto flex-col gap-1 px-1 py-2 text-sm leading-tight whitespace-normal';
  const IKON_AKSI: Record<JenisAksi, NamaIkon> = {
    berikutnya: 'panggil',
    panggil: 'panggil',
    ulang: 'ulang',
    mulai: 'mulai',
    selesai: 'selesai',
    lewati: 'lewati',
    tahan: 'tahan',
  };

  let data = $state<DataOperator | null>(null);
  let pesan = $state('');
  let putus = $state(false);
  let sibuk = $state(false);
  let kini = $state(Date.now());
  let filter = $state<number | null>(null);
  let halaman = $state(0);

  const aktif = $derived(data?.aktif ?? null);
  const bisa = (aksi: JenisAksi) => {
    if (sibuk || !data) return false;
    if (aksi === 'berikutnya' || aksi === 'panggil') return !aktif;
    return !!aktif && bolehDari(aksi, aktif.status);
  };
  // The one big button: call, then start serving, then finish.
  const langkah = $derived<JenisAksi>(
    !aktif ? 'berikutnya' : aktif.status === 'dipanggil' ? 'mulai' : 'selesai',
  );
  const lama = $derived.by(() => {
    const sejak = aktif?.mulaiDilayaniPada ?? aktif?.dipanggilPada;
    if (!sejak) return '';
    const detik = Math.max(0, Math.floor((kini - sejak) / 1000));
    return `${Math.floor(detik / 60)}:${String(detik % 60).padStart(2, '0')}`;
  });
  const salam = $derived.by(() => {
    const jam = new Date(kini).getHours();
    return jam < 11
      ? t.salam.pagi
      : jam < 15
        ? t.salam.siang
        : jam < 18
          ? t.salam.sore
          : t.salam.malam;
  });

  // Every waiting ticket for this counter, in queue order (priority first, then oldest).
  const semuaMenunggu = $derived(
    (data?.menunggu ?? [])
      .flatMap((l) => l.tiket)
      .sort((a, b) => b.prioritas - a.prioritas || a.id - b.id),
  );
  const tersaring = $derived(
    filter === null ? semuaMenunggu : semuaMenunggu.filter((m) => m.layananId === filter),
  );
  const jumlahHalaman = $derived(Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN)));
  const baris = $derived(tersaring.slice(halaman * PER_HALAMAN, (halaman + 1) * PER_HALAMAN));
  $effect(() => {
    if (halaman >= jumlahHalaman) halaman = jumlahHalaman - 1;
  });

  const statistik = $derived([
    { label: t.statistik.menunggu, nilai: data?.statistik.menunggu, ikon: 'antrian' as NamaIkon },
    { label: t.statistik.dilayani, nilai: data?.statistik.dilayani, ikon: 'mulai' as NamaIkon },
    { label: t.statistik.selesai, nilai: data?.statistik.selesai, ikon: 'selesai' as NamaIkon },
  ]);
  const saringan = $derived([
    { id: null as number | null, nama: t.semua, jumlah: semuaMenunggu.length },
    ...(data?.menunggu ?? []).map((l) => ({ id: l.id, nama: l.nama, jumlah: l.tiket.length })),
  ]);

  const fJam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });

  async function kirim(url: string, init?: RequestInit) {
    const r = await fetch(url, { cache: 'no-store', ...init });
    if (r.status === 401) location.assign('/login');
    return r;
  }

  async function muat() {
    try {
      const r = await kirim('/api/operator/data');
      if (r.status === 403 || r.status === 404) return location.reload(); // counter changed
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json();
      putus = false;
    } catch {
      putus = true;
    }
  }

  async function jalankan(aksi: JenisAksi, tiketId = aktif?.id) {
    if (sibuk) return;
    sibuk = true;
    pesan = '';
    try {
      const r = await kirim('/api/operator/aksi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi, tiketId }),
      });
      const hasil = await r.json();
      if (hasil.data) data = hasil.data;
      if (!r.ok) pesan = hasil.pesan;
      putus = false;
    } catch {
      pesan = t.gagal;
    } finally {
      sibuk = false;
    }
  }

  onMount(() => {
    const jam = setInterval(() => (kini = Date.now()), 1000);
    return () => clearInterval(jam);
  });

  $effect(() => {
    if (!loket) return;
    let terhubung = false;
    const tutup = sambungAliran(
      '/api/stream?jenis=operator',
      (_nama, d) => {
        data = d as DataOperator;
        putus = false;
      },
      (ok) => (terhubung = ok),
    );
    // Fallback while the stream is down. It also notices a lost session or counter (401/404),
    // which an EventSource cannot report.
    const timer = setInterval(() => terhubung || muat(), JEDA_MS);
    return () => {
      tutup();
      clearInterval(timer);
    };
  });
</script>

{#snippet tombolAksi(aksi: JenisAksi, kelas: string)}
  <button
    type="button"
    class={['tombol', kelas]}
    disabled={!bisa(aksi)}
    onclick={() => jalankan(aksi)}
  >
    <Ikon nama={IKON_AKSI[aksi]} />
    {t.aksi[aksi]}
  </button>
{/snippet}

{#snippet tombolPanggil(id: number, kode: string)}
  <button
    type="button"
    class="tombol tombol-sekunder"
    disabled={!bisa('panggil')}
    title={aktif ? t.selesaikanDulu : undefined}
    aria-label={`${t.aksi.panggil} ${kode}`}
    onclick={() => jalankan('panggil', id)}
  >
    <Ikon nama="panggil" />
    {t.aksi.panggil}
  </button>
{/snippet}

{#snippet tabelRingkas(
  judul: string,
  status: 'ditahan' | 'dilewati',
  daftar: DataOperator['ditahan'],
)}
  <section class="kartu min-w-0" aria-labelledby={`judul-${status}`}>
    <h2 id={`judul-${status}`} class="border-b border-line px-5 py-3 text-base font-semibold">
      {judul} ({daftar.length})
    </h2>
    {#if daftar.length === 0}
      <p class="px-5 py-4 text-ink-muted">{t.tidakAda}</p>
    {:else}
      <div class="max-h-80 overflow-auto">
        <table class="tabel">
          <tbody>
            {#each daftar as tiket (tiket.id)}
              <tr>
                <td class="font-semibold tabular-nums">{tiket.kodeTampil}</td>
                <td>{tiket.layanan}</td>
                <td><span class="lencana" data-status={status}>{teks.status[status]}</span></td>
                <td class="text-right">{@render tombolPanggil(tiket.id, tiket.kodeTampil)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
{/snippet}

{#if !loket}
  <section class="kartu mx-auto max-w-md p-6">
    <h2 class="mb-1 text-xl font-semibold">{salam}, {nama}</h2>
    <p class="umpan umpan-info mt-4">{t.tanpaLoket}</p>
  </section>
{:else}
  <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
    <div class="min-w-0 space-y-6">
      <section class="kartu p-6">
        <p class="text-ink-muted">{salam}, {nama}</p>
        <h2 class="text-xl font-semibold">{loket.nama}</h2>
      </section>

      {#if putus}
        <p role="status" class="umpan umpan-bahaya"><Ikon nama="terputus" />{t.gagal}</p>
      {/if}

      <dl class="grid grid-cols-3 gap-2 sm:gap-4">
        {#each statistik as { label, nilai, ikon } (label)}
          <div class="kartu flex items-center gap-4 p-3 sm:p-4">
            <span
              class="hidden size-11 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary-700 sm:flex"
            >
              <Ikon nama={ikon} kelas="size-6" />
            </span>
            <div class="flex flex-col-reverse">
              <dt class="text-xs text-ink-muted">{label}</dt>
              <dd class="text-2xl font-bold tabular-nums">{nilai ?? '–'}</dd>
            </div>
          </div>
        {/each}
      </dl>

      <section class="kartu min-w-0" aria-labelledby="judul-menunggu">
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3"
        >
          <h2 id="judul-menunggu" class="text-base font-semibold">
            {t.antrianMenunggu} ({semuaMenunggu.length})
          </h2>
          <div class="flex flex-wrap gap-2" role="group" aria-label={t.saring}>
            {#each saringan as pilihan (pilihan.id)}
              <button
                type="button"
                aria-pressed={filter === pilihan.id}
                class="tombol min-h-9 rounded-full border-line px-3 text-xs aria-pressed:border-primary-600 aria-pressed:bg-primary-600 aria-pressed:text-on-primary"
                onclick={() => {
                  filter = pilihan.id;
                  halaman = 0;
                }}
              >
                {pilihan.nama} ({pilihan.jumlah})
              </button>
            {/each}
          </div>
        </div>
        {#if tersaring.length === 0}
          <p class="px-5 py-8 text-center text-ink-muted">{t.tidakAda}</p>
        {:else}
          <div class="overflow-x-auto">
            <table class="tabel">
              <thead>
                <tr>
                  <th class="angka">{t.kolom.no}</th>
                  <th>{t.kolom.kode}</th>
                  <th>{t.kolom.layanan}</th>
                  <th>{t.kolom.nama}</th>
                  <th>{t.kolom.jenis}</th>
                  <th>{t.kolom.status}</th>
                  <th>{t.kolom.waktu}</th>
                  <th><span class="sr-only">{t.kolom.aksi}</span></th>
                </tr>
              </thead>
              <tbody>
                {#each baris as tiket, i (tiket.id)}
                  <tr>
                    <td class="angka text-ink-muted">{halaman * PER_HALAMAN + i + 1}</td>
                    <td class="text-base font-semibold tabular-nums">{tiket.kodeTampil}</td>
                    <td>{tiket.layanan}</td>
                    <td>{tiket.nama ?? '–'}</td>
                    <td>
                      {#if tiket.prioritas}
                        <span class="lencana" data-status="prioritas">{t.prioritas}</span>
                      {:else}
                        <span class="text-ink-muted">{t.biasa}</span>
                      {/if}
                    </td>
                    <td>
                      <span class="lencana" data-status="menunggu">{teks.status.menunggu}</span>
                    </td>
                    <td class="tabular-nums">{fJam.format(tiket.dibuatPada)}</td>
                    <td class="text-right">{@render tombolPanggil(tiket.id, tiket.kodeTampil)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#if jumlahHalaman > 1}
            <nav
              class="flex items-center justify-end gap-2 border-t border-line px-5 py-2"
              aria-label={t.halaman}
            >
              <span class="text-xs text-ink-muted">
                {t.halamanDari(halaman + 1, jumlahHalaman)}
              </span>
              <button
                type="button"
                class="tombol tombol-hantu tombol-ikon"
                aria-label={t.sebelumnya}
                disabled={halaman === 0}
                onclick={() => halaman--}
              >
                <Ikon nama="kembali" />
              </button>
              <button
                type="button"
                class="tombol tombol-hantu tombol-ikon"
                aria-label={t.berikutnyaHalaman}
                disabled={halaman >= jumlahHalaman - 1}
                onclick={() => halaman++}
              >
                <Ikon nama="kanan" />
              </button>
            </nav>
          {/if}
        {/if}
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        {@render tabelRingkas(t.ditahan, 'ditahan', data?.ditahan ?? [])}
        {@render tabelRingkas(t.dilewati, 'dilewati', data?.dilewati ?? [])}
      </div>
    </div>

    <!-- First on phones: the active ticket and its buttons matter most at the counter. -->
    <aside class="order-first min-w-0 xl:order-none">
      <section class="kartu overflow-hidden xl:sticky xl:top-6" aria-labelledby="judul-aktif">
        <div class="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 id="judul-aktif" class="text-base font-semibold">{t.tiketAktif}</h2>
          {#if aktif}
            <span class="lencana" data-status={aktif.status}>{teks.status[aktif.status]}</span>
          {/if}
        </div>
        <div class="space-y-4 p-5">
          <div aria-live="polite">
            {#if aktif}
              <div
                class={[
                  'rounded-xl px-4 py-6 text-center',
                  aktif.status === 'dipanggil' ? 'bg-accent-100 text-accent-ink' : 'bg-primary-50',
                ]}
              >
                <p class="text-7xl leading-none font-bold tracking-wide tabular-nums">
                  {aktif.kodeTampil}
                </p>
                <p class="mt-3 font-medium">{aktif.layanan}</p>
                {#if aktif.nama}<p class="text-sm opacity-75">{aktif.nama}</p>{/if}
              </div>
              <dl class="mt-4 grid grid-cols-2 gap-3 text-center">
                <div class="rounded-lg border border-line px-3 py-2">
                  <dt class="text-xs text-ink-muted">{t.dipanggil}</dt>
                  <dd class="text-xl font-semibold tabular-nums">{aktif.jumlahDipanggil}×</dd>
                </div>
                <div class="rounded-lg border border-line px-3 py-2">
                  <dt class="text-xs text-ink-muted">
                    {aktif.status === 'dilayani' ? t.lamaLayanan : t.lamaPanggil}
                  </dt>
                  <dd class="text-xl font-semibold tabular-nums" role="timer">{lama}</dd>
                </div>
              </dl>
            {:else}
              <div class="flex flex-col items-center gap-3 py-6 text-center">
                <span
                  class="flex size-14 items-center justify-center rounded-full bg-primary-50 text-primary-700"
                >
                  <Ikon nama="antrian" kelas="size-7" />
                </span>
                <p class="font-medium">{t.kosong}</p>
                <p class="text-sm text-ink-muted">{t.jumlahMenunggu(semuaMenunggu.length)}</p>
              </div>
            {/if}
          </div>

          {#if aktif?.batasUlang}
            <p role="alert" class="umpan umpan-peringatan">
              <Ikon nama="peringatan" />{t.batasUlang}
            </p>
          {/if}
          {#if pesan}
            <p role="alert" class="umpan umpan-bahaya"><Ikon nama="info" />{pesan}</p>
          {/if}

          {@render tombolAksi(langkah, 'tombol-utama tombol-besar w-full')}
          {#if aktif}
            <div class="grid grid-cols-3 gap-2">
              {@render tombolAksi('ulang', KECIL)}
              {@render tombolAksi('lewati', KECIL)}
              {@render tombolAksi('tahan', KECIL)}
            </div>
          {/if}
        </div>
      </section>
    </aside>
  </div>
{/if}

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

  // The first card is the highlighted one; an arrow scrolls to the matching list.
  const statistik = $derived([
    { label: t.statistik.menunggu, nilai: data?.statistik.menunggu, ke: 'judul-menunggu' },
    { label: t.statistik.dilayani, nilai: data?.statistik.dilayani, ke: '' },
    { label: t.statistik.selesai, nilai: data?.statistik.selesai, ke: '' },
    { label: t.dilewati, nilai: data?.dilewati.length, ke: 'judul-dilewati' },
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

{#snippet tombolBulat(aksi: JenisAksi)}
  <button
    type="button"
    class="flex flex-col items-center gap-2 text-sm font-medium text-white disabled:opacity-40"
    disabled={!bisa(aksi)}
    onclick={() => jalankan(aksi)}
  >
    <span class="flex size-14 items-center justify-center rounded-full bg-white text-primary-900">
      <Ikon nama={IKON_AKSI[aksi]} kelas="size-6" />
    </span>
    {t.aksi[aksi]}
  </button>
{/snippet}

{#snippet daftarRingkas(
  judul: string,
  status: 'ditahan' | 'dilewati',
  daftar: DataOperator['ditahan'],
  kelas: string,
)}
  <section class={['kartu min-w-0', kelas]} aria-labelledby={`judul-${status}`}>
    <h2 id={`judul-${status}`} class="px-5 pt-5 pb-3 text-[1.0625rem] font-semibold">
      {judul} ({daftar.length})
    </h2>
    {#if daftar.length === 0}
      <p class="px-5 pb-5 text-ink-muted">{t.tidakAda}</p>
    {:else}
      <ul class="daftar-baris max-h-96 overflow-auto">
        {#each daftar as tiket (tiket.id)}
          <li>
            <span class="bulat text-sm tabular-nums">{tiket.kodeTampil}</span>
            <span class="min-w-0 grow">
              <span class="block truncate font-semibold">{tiket.layanan}</span>
              <span class="lencana mt-0.5" data-status={status}>{teks.status[status]}</span>
            </span>
            {@render tombolPanggil(tiket.id, tiket.kodeTampil)}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/snippet}

{#if !loket}
  <section class="kartu mx-auto max-w-md p-6">
    <h2 class="mb-1 text-xl font-semibold">{salam}, {nama}</h2>
    <p class="umpan umpan-info mt-4">{t.tanpaLoket}</p>
  </section>
{:else}
  {#if putus}
    <p role="status" class="umpan umpan-bahaya mb-4"><Ikon nama="terputus" />{t.gagal}</p>
  {/if}

  <div class="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
    <dl class="contents">
      {#each statistik as { label, nilai, ke }, i (label)}
        <div
          class={[
            'relative flex justify-between gap-2 p-4 max-sm:items-center sm:flex-col sm:p-5',
            i === 0 ? 'sorotan' : 'kartu',
          ]}
        >
          <dt class="font-medium sm:pr-11 sm:text-[1.0625rem]">{label}</dt>
          <dd class="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            {nilai ?? '–'}
          </dd>
          {#if ke}
            <a
              href={`#${ke}`}
              aria-label={t.lihatDaftar(label)}
              class={[
                'tombol tombol-ikon absolute top-4 right-4 size-10 min-h-10 max-sm:hidden',
                i === 0 ? 'bg-white text-primary-900' : 'tombol-garis border-ink',
              ]}
            >
              <Ikon nama="serong" />
            </a>
          {/if}
        </div>
      {/each}
    </dl>

    <!-- First on phones: the active ticket and its buttons matter most at the counter. -->
    <section
      class="kartu flex min-w-0 flex-col gap-4 p-5 max-md:-order-2 sm:col-span-2"
      aria-labelledby="judul-aktif"
    >
      <div class="flex items-center justify-between gap-3">
        <h2 id="judul-aktif" class="text-[1.0625rem] font-semibold">{t.tiketAktif}</h2>
        {#if aktif}
          <span class="lencana" data-status={aktif.status}>{teks.status[aktif.status]}</span>
        {/if}
      </div>
      <div aria-live="polite" class="grow">
        {#if aktif}
          <p
            class={[
              'text-7xl leading-none font-bold tracking-tight tabular-nums',
              aktif.status === 'dipanggil' ? 'text-accent-ink' : 'text-primary-700',
            ]}
          >
            <span class={aktif.status === 'dipanggil' ? 'rounded-xl bg-accent-100 px-2' : ''}>
              {aktif.kodeTampil}
            </span>
          </p>
          <p class="mt-3 text-lg font-medium">{aktif.layanan}</p>
          {#if aktif.nama}<p class="text-ink-muted">{aktif.nama}</p>{/if}
        {:else}
          <p class="text-2xl font-semibold text-primary-700">{t.kosong}</p>
          <p class="mt-1 text-ink-muted">{t.jumlahMenunggu(semuaMenunggu.length)}</p>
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
      {@render tombolAksi(
        langkah,
        'tombol-utama tombol-besar w-full bg-primary-900 hover:bg-primary-800',
      )}
    </section>

    <section
      class="kartu-gelap flex min-w-0 flex-col justify-between gap-5 p-5 max-md:-order-1"
      aria-labelledby="judul-lama"
    >
      <div>
        <h2 id="judul-lama" class="text-[1.0625rem] font-medium text-white/85">
          {aktif?.status === 'dilayani' ? t.lamaLayanan : t.lamaPanggil}
        </h2>
        <p class="mt-2 text-5xl font-semibold tracking-tight tabular-nums" role="timer">
          {lama || '0:00'}
        </p>
        {#if aktif}
          <p class="mt-1 text-sm text-primary-300">{t.dipanggil} {aktif.jumlahDipanggil}×</p>
        {/if}
      </div>
      <div class="flex justify-around gap-2">
        {@render tombolBulat('ulang')}
        {@render tombolBulat('lewati')}
        {@render tombolBulat('tahan')}
      </div>
    </section>

    {@render daftarRingkas(t.ditahan, 'ditahan', data?.ditahan ?? [], '')}

    <section class="kartu min-w-0 sm:col-span-2 xl:col-span-3" aria-labelledby="judul-menunggu">
      <div class="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 id="judul-menunggu" class="text-[1.0625rem] font-semibold">
          {t.antrianMenunggu} ({semuaMenunggu.length})
        </h2>
        <div class="flex flex-wrap gap-2" role="group" aria-label={t.saring}>
          {#each saringan as pilihan (pilihan.id)}
            <button
              type="button"
              aria-pressed={filter === pilihan.id}
              class="tombol min-h-9 border-line px-3 text-xs aria-pressed:border-primary-600 aria-pressed:bg-primary-600 aria-pressed:text-on-primary"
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
        <p class="px-5 pt-3 pb-8 text-center text-ink-muted">{t.tidakAda}</p>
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
          <nav class="flex items-center justify-end gap-2 px-5 py-3" aria-label={t.halaman}>
            <span class="text-xs text-ink-muted">
              {t.halamanDari(halaman + 1, jumlahHalaman)}
            </span>
            <button
              type="button"
              class="tombol tombol-ikon tombol-garis"
              aria-label={t.sebelumnya}
              disabled={halaman === 0}
              onclick={() => halaman--}
            >
              <Ikon nama="kembali" />
            </button>
            <button
              type="button"
              class="tombol tombol-ikon tombol-garis"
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

    {@render daftarRingkas(
      t.dilewati,
      'dilewati',
      data?.dilewati ?? [],
      'sm:col-span-2 xl:col-span-1',
    )}
  </div>
{/if}

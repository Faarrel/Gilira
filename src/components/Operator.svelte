<script lang="ts">
  import { onMount } from 'svelte';
  import { bolehDari, type JenisAksi } from '../lib/antrian/aturan.ts';
  import type { DataOperator } from '../lib/antrian/operator.ts';
  import type { NamaIkon } from '../lib/ikon.ts';
  import { sambungAliran } from '../lib/sse-klien.ts';
  import { teks } from '../lib/teks.ts';
  import Ikon from './Ikon.svelte';

  interface Props {
    slug: string;
    nama: string;
    daftarLoket: { id: number; nama: string }[];
  }
  let { slug, nama, daftarLoket }: Props = $props();

  const t = teks.operator;
  const kunciLoket = $derived(`gilira_loket_${slug}`);
  const JEDA_MS = 10_000;
  const PER_HALAMAN = 10;
  const PINTASAN: Record<string, JenisAksi> = {
    n: 'berikutnya',
    r: 'ulang',
    m: 'mulai',
    s: 'selesai',
    l: 'lewati',
    t: 'tahan',
  };
  const IKON_AKSI: Record<JenisAksi, NamaIkon> = {
    berikutnya: 'panggil',
    panggil: 'panggil',
    ulang: 'ulang',
    mulai: 'mulai',
    selesai: 'selesai',
    lewati: 'lewati',
    tahan: 'tahan',
    transfer: 'transfer',
  };
  const kunciDari = (aksi: JenisAksi) =>
    Object.keys(PINTASAN)
      .find((k) => PINTASAN[k] === aksi)
      ?.toUpperCase();

  let loketId = $state<number | null>(null);
  let data = $state<DataOperator | null>(null);
  let pesan = $state('');
  let putus = $state(false);
  let sibuk = $state(false);
  let kini = $state(Date.now());
  let tujuan = $state('');
  let filter = $state<number | null>(null);
  let halaman = $state(0);
  let dialogBantuan: HTMLDialogElement;

  const aktif = $derived(data?.aktif ?? null);
  const bisa = (aksi: JenisAksi) => {
    if (sibuk || !data) return false;
    if (aksi === 'berikutnya' || aksi === 'panggil') return !aktif;
    if (!aktif || !bolehDari(aksi, aktif.status)) return false;
    return aksi !== 'transfer' || (tujuan !== '' && Number(tujuan) !== aktif.layananId);
  };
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

  function pilihLoket(id: number | null) {
    loketId = id;
    data = null;
    pesan = '';
    if (id) localStorage.setItem(kunciLoket, String(id));
    else localStorage.removeItem(kunciLoket);
  }

  async function kirim(url: string, init?: RequestInit) {
    const r = await fetch(url, { cache: 'no-store', ...init });
    if (r.status === 401) location.assign(`/${slug}/masuk`);
    return r;
  }

  async function muat() {
    if (!loketId) return;
    try {
      const r = await kirim(`/api/operator/data?loket=${loketId}`);
      if (r.status === 404) return pilihLoket(null); // counter removed or deactivated
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json();
      putus = false;
    } catch {
      putus = true;
    }
  }

  async function jalankan(aksi: JenisAksi, tiketId = aktif?.id) {
    if (!loketId || sibuk) return;
    sibuk = true;
    pesan = '';
    try {
      const r = await kirim('/api/operator/aksi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi,
          loketId,
          tiketId,
          layananId: aksi === 'transfer' ? Number(tujuan) : undefined,
        }),
      });
      const hasil = await r.json();
      if (hasil.data) data = hasil.data;
      if (!r.ok) pesan = hasil.pesan;
      else if (aksi === 'transfer') tujuan = '';
      putus = false;
    } catch {
      pesan = t.gagal;
    } finally {
      sibuk = false;
    }
  }

  function tombolKeyboard(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest('input, select, textarea, dialog')) return;
    if (e.key === '?') return dialogBantuan.showModal();
    const aksi = PINTASAN[e.key.toLowerCase()];
    if (aksi && bisa(aksi)) {
      e.preventDefault();
      jalankan(aksi);
    }
  }

  onMount(() => {
    const tersimpan = Number(localStorage.getItem(kunciLoket));
    if (daftarLoket.some((l) => l.id === tersimpan)) loketId = tersimpan;
    const jam = setInterval(() => (kini = Date.now()), 1000);
    return () => clearInterval(jam);
  });

  $effect(() => {
    if (!loketId) return;
    let terhubung = false;
    const tutup = sambungAliran(
      `/api/stream?jenis=operator&loket=${loketId}`,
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

<svelte:window onkeydown={tombolKeyboard} />

{#snippet tombolAksi(aksi: JenisAksi, utama: boolean, besar = false)}
  <button
    type="button"
    class={['tombol w-full', utama ? 'tombol-utama' : 'tombol-sekunder', besar && 'tombol-besar']}
    disabled={!bisa(aksi)}
    aria-keyshortcuts={kunciDari(aksi)}
    onclick={() => jalankan(aksi)}
  >
    <Ikon nama={IKON_AKSI[aksi]} />
    {t.aksi[aksi]}
    <!-- Small buttons leave the key to the help dialog and aria-keyshortcuts. -->
    {#if besar && kunciDari(aksi)}<kbd class="font-sans text-xs opacity-75">
        {kunciDari(aksi)}
      </kbd>{/if}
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

{#if !loketId}
  <section class="kartu mx-auto max-w-md p-6">
    <h2 class="mb-1 text-xl font-semibold">{salam}, {nama}</h2>
    <p class="mb-5 text-ink-muted">{t.pilihLoket}</p>
    <div class="space-y-3">
      {#each daftarLoket as l (l.id)}
        <button
          type="button"
          class="tombol tombol-sekunder tombol-besar w-full justify-between"
          onclick={() => pilihLoket(l.id)}
        >
          {l.nama}
          <Ikon nama="kanan" />
        </button>
      {:else}
        <p class="umpan umpan-info">{t.tidakAdaLoket}</p>
      {/each}
    </div>
  </section>
{:else}
  <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
    <div class="min-w-0 space-y-6">
      <section class="kartu flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p class="text-ink-muted">{salam}, {nama}</p>
          <h2 class="text-xl font-semibold">{data?.loket.nama ?? ''}</h2>
          <div class="mt-2 flex flex-wrap gap-2">
            <button type="button" class="tombol tombol-hantu" onclick={() => pilihLoket(null)}>
              {t.gantiLoket}
            </button>
            <button
              type="button"
              class="tombol tombol-hantu"
              aria-keyshortcuts="?"
              onclick={() => dialogBantuan.showModal()}
            >
              <Ikon nama="bantuan" />
              {t.bantuan}
            </button>
          </div>
        </div>
        <div class="w-full sm:w-auto">
          {@render tombolAksi('berikutnya', true, true)}
          {#if aktif}<p class="bantu text-center">{t.selesaikanDulu}</p>{/if}
        </div>
      </section>

      {#if putus}
        <p role="status" class="umpan umpan-bahaya"><Ikon nama="terputus" />{t.gagal}</p>
      {/if}

      <dl class="grid gap-4 sm:grid-cols-3">
        {#each statistik as { label, nilai, ikon } (label)}
          <div class="kartu flex items-center gap-4 p-4">
            <span
              class="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary-700"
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

    <aside class="min-w-0">
      <section
        class={[
          'kartu sticky top-6 overflow-hidden',
          aktif?.status === 'dipanggil' && 'border-accent-500',
        ]}
        aria-labelledby="judul-aktif"
      >
        <h2
          id="judul-aktif"
          class={[
            'border-b px-5 py-3 text-base font-semibold',
            aktif?.status === 'dipanggil'
              ? 'border-accent-500 bg-accent-100 text-accent-ink'
              : 'border-line',
          ]}
        >
          {t.tiketAktif}
        </h2>
        <div class="space-y-5 p-5">
          <div aria-live="polite">
            {#if aktif}
              <div class="flex flex-wrap items-center gap-2">
                <span class="lencana" data-status={aktif.status}>{teks.status[aktif.status]}</span>
                {#if aktif.prioritas}
                  <span class="lencana" data-status="prioritas">{t.prioritas}</span>
                {/if}
              </div>
              <p class="mt-2 text-6xl font-bold tracking-wide tabular-nums">{aktif.kodeTampil}</p>
              <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt class="text-ink-muted">{t.kolom.layanan}</dt>
                <dd class="font-medium">{aktif.layanan}</dd>
                <dt class="text-ink-muted">{t.kolom.nama}</dt>
                <dd class="font-medium">{aktif.nama ?? '–'}</dd>
                <dt class="text-ink-muted">{t.dipanggil}</dt>
                <dd class="font-medium">{t.dipanggilKali(aktif.jumlahDipanggil)}</dd>
                <dt class="text-ink-muted">{t.lama}</dt>
                <dd class="font-medium tabular-nums" role="timer">{lama}</dd>
              </dl>
            {:else}
              <div class="flex flex-col items-center gap-2 py-6 text-center text-ink-muted">
                <Ikon nama="antrian" kelas="size-10" />
                <p>{t.kosong}</p>
                <p class="bantu">{t.petunjukKosong}</p>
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

          <div class="grid grid-cols-2 gap-3">
            {@render tombolAksi('mulai', aktif?.status === 'dipanggil', true)}
            {@render tombolAksi('selesai', aktif?.status === 'dilayani', true)}
          </div>
          <!-- Icon over label, so three always fit in a narrow panel. -->
          <div
            class="grid grid-cols-3 gap-2 *:h-auto *:flex-col *:gap-1 *:px-1 *:py-2 *:text-sm *:leading-tight *:whitespace-normal"
          >
            {@render tombolAksi('ulang', false)}
            {@render tombolAksi('lewati', false)}
            {@render tombolAksi('tahan', false)}
          </div>

          <div class="space-y-2 border-t border-line pt-4">
            <label class="block">
              <span class="label">{t.transferKe}</span>
              <select bind:value={tujuan} class="kolom" disabled={!aktif}>
                <option value=""></option>
                {#each data?.layananTujuan ?? [] as l (l.id)}
                  <option value={String(l.id)} disabled={l.id === aktif?.layananId}>
                    {l.nama}
                  </option>
                {/each}
              </select>
            </label>
            {@render tombolAksi('transfer', false)}
          </div>
        </div>
      </section>
    </aside>
  </div>
{/if}

<dialog bind:this={dialogBantuan} class="modal max-w-sm" aria-labelledby="judul-bantuan">
  <div class="modal-kepala">
    <h2 id="judul-bantuan" class="text-base font-semibold">{t.bantuan}</h2>
    <form method="dialog">
      <button class="tombol tombol-hantu tombol-ikon" aria-label={t.tutup}>
        <Ikon nama="tutup" />
      </button>
    </form>
  </div>
  <dl class="modal-isi grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3">
    {#each Object.entries(PINTASAN) as [kunci, aksi] (kunci)}
      <dt>
        <kbd class="rounded-md border border-line-strong px-2 py-0.5 font-sans font-semibold">
          {kunci.toUpperCase()}
        </kbd>
      </dt>
      <dd>{t.aksi[aksi]}</dd>
    {/each}
    <dt>
      <kbd class="rounded-md border border-line-strong px-2 py-0.5 font-sans font-semibold">?</kbd>
    </dt>
    <dd>{t.bantuan}</dd>
  </dl>
</dialog>

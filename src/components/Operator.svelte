<script lang="ts">
  import { onMount } from 'svelte';
  import { bolehDari, type JenisAksi } from '../lib/antrian/aturan.ts';
  import type { DataOperator } from '../lib/antrian/operator.ts';
  import { sambungAliran } from '../lib/sse-klien.ts';
  import { teks } from '../lib/teks.ts';

  interface Props {
    slug: string;
    daftarLoket: { id: number; nama: string }[];
  }
  let { slug, daftarLoket }: Props = $props();

  const t = teks.operator;
  const kunciLoket = $derived(`gilira_loket_${slug}`);
  const JEDA_MS = 10_000;
  const PINTASAN: Record<string, JenisAksi> = {
    n: 'berikutnya',
    r: 'ulang',
    m: 'mulai',
    s: 'selesai',
    l: 'lewati',
    t: 'tahan',
  };
  const AKSI_UTAMA = ['berikutnya', 'ulang', 'mulai', 'selesai', 'lewati', 'tahan'] as const;

  let loketId = $state<number | null>(null);
  let data = $state<DataOperator | null>(null);
  let pesan = $state('');
  let putus = $state(false);
  let sibuk = $state(false);
  let kini = $state(Date.now());
  let tujuan = $state('');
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

{#snippet daftarTiket(
  judul: string,
  daftar: { id: number; kodeTampil: string; prioritas: number; layanan: string }[],
  tampilkanLayanan: boolean,
)}
  <section class="space-y-2">
    <h3 class="font-semibold">{judul} ({daftar.length})</h3>
    {#if daftar.length === 0}
      <p class="text-slate-600">{t.tidakAda}</p>
    {:else}
      <ul class="max-h-64 space-y-1 overflow-y-auto">
        {#each daftar as tiket (tiket.id)}
          <li
            class="flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-1"
          >
            <span>
              <span class="font-mono text-lg font-bold">{tiket.kodeTampil}</span>
              {#if tiket.prioritas}
                <span class="ml-1 rounded bg-amber-200 px-1.5 text-sm text-amber-950">
                  {t.prioritas}
                </span>
              {/if}
              {#if tampilkanLayanan}<span class="ml-1 text-sm text-slate-600">
                  {tiket.layanan}
                </span>{/if}
            </span>
            <button
              type="button"
              class="min-h-11 rounded border border-slate-400 px-3 disabled:opacity-40"
              disabled={!bisa('panggil')}
              onclick={() => jalankan('panggil', tiket.id)}
            >
              {t.aksi.panggil}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/snippet}

{#if !loketId}
  <section class="max-w-md space-y-3">
    <h2 class="text-xl font-semibold">{t.pilihLoket}</h2>
    {#each daftarLoket as l (l.id)}
      <button
        type="button"
        class="block min-h-14 w-full rounded-lg border-2 border-slate-300 px-4 text-left text-lg font-semibold hover:border-(--warna)"
        onclick={() => pilihLoket(l.id)}
      >
        {l.nama}
      </button>
    {:else}
      <p>{t.tidakAdaLoket}</p>
    {/each}
  </section>
{:else}
  <div class="mb-4 flex flex-wrap items-center gap-3">
    <h2 class="text-xl font-semibold">{data?.loket.nama ?? ''}</h2>
    <button
      type="button"
      class="min-h-11 rounded border border-slate-400 px-3"
      onclick={() => pilihLoket(null)}
    >
      {t.gantiLoket}
    </button>
    <button
      type="button"
      class="min-h-11 rounded border border-slate-400 px-3"
      aria-keyshortcuts="?"
      onclick={() => dialogBantuan.showModal()}
    >
      {t.bantuan}
    </button>
    {#if putus}<p role="status" class="text-red-700">{t.gagal}</p>{/if}
  </div>

  <div class="grid gap-6 md:grid-cols-[3fr_2fr]">
    <section class="space-y-4" aria-labelledby="judul-aktif">
      <h2 id="judul-aktif" class="sr-only">{t.tiketAktif}</h2>
      <div class="rounded-xl bg-(--warna) p-6 text-(--warna-teks)" aria-live="polite">
        {#if aktif}
          <p class="text-lg">{aktif.layanan}{aktif.nama ? ` · ${aktif.nama}` : ''}</p>
          <p class="text-7xl font-bold tracking-wider">{aktif.kodeTampil}</p>
          <p class="mt-2 text-lg">
            {teks.status[aktif.status]} · {t.dipanggilKali(aktif.jumlahDipanggil)}
            {#if aktif.prioritas}· {t.prioritas}{/if}
          </p>
          <p class="text-lg">{t.lama}: <span class="font-mono" role="timer">{lama}</span></p>
        {:else}
          <p class="py-8 text-xl">{t.kosong}</p>
        {/if}
      </div>

      {#if aktif?.batasUlang}
        <p role="alert" class="rounded bg-amber-100 p-3 text-amber-950">{t.batasUlang}</p>
      {/if}
      <p role="alert" class="min-h-6 text-red-700">{pesan}</p>

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {#each AKSI_UTAMA as aksi (aksi)}
          {@const kunci = Object.keys(PINTASAN).find((k) => PINTASAN[k] === aksi)!}
          <button
            type="button"
            class={[
              'min-h-14 rounded-lg px-3 text-lg font-semibold disabled:opacity-40',
              aksi === 'berikutnya'
                ? 'col-span-2 bg-(--warna) text-(--warna-teks) sm:col-span-3'
                : 'border-2 border-slate-400',
            ]}
            disabled={!bisa(aksi)}
            aria-keyshortcuts={kunci.toUpperCase()}
            onclick={() => jalankan(aksi)}
          >
            {t.aksi[aksi]}
            <span class="text-sm font-normal opacity-80">({kunci.toUpperCase()})</span>
          </button>
        {/each}
      </div>

      <div class="flex flex-wrap items-end gap-3">
        <label class="grow">
          {t.transferKe}
          <select
            bind:value={tujuan}
            class="mt-1 block min-h-11 w-full rounded border border-slate-400 px-2"
          >
            <option value=""></option>
            {#each data?.layananTujuan ?? [] as l (l.id)}
              <option value={String(l.id)} disabled={l.id === aktif?.layananId}>{l.nama}</option>
            {/each}
          </select>
        </label>
        <button
          type="button"
          class="min-h-11 rounded-lg border-2 border-slate-400 px-4 font-semibold disabled:opacity-40"
          disabled={!bisa('transfer')}
          onclick={() => jalankan('transfer')}
        >
          {t.aksi.transfer}
        </button>
      </div>
    </section>

    <aside class="space-y-6">
      {#each data?.menunggu ?? [] as l (l.id)}
        {@render daftarTiket(`${t.menunggu}: ${l.nama}`, l.tiket, false)}
      {/each}
      {@render daftarTiket(t.ditahan, data?.ditahan ?? [], true)}
      {@render daftarTiket(t.dilewati, data?.dilewati ?? [], true)}
    </aside>
  </div>
{/if}

<dialog bind:this={dialogBantuan} class="m-auto rounded-xl p-6 backdrop:bg-black/40">
  <h2 class="mb-4 text-xl font-semibold">{t.bantuan}</h2>
  <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
    {#each Object.entries(PINTASAN) as [kunci, aksi] (kunci)}
      <dt><kbd class="rounded border px-2 font-mono">{kunci.toUpperCase()}</kbd></dt>
      <dd>{t.aksi[aksi]}</dd>
    {/each}
    <dt><kbd class="rounded border px-2 font-mono">?</kbd></dt>
    <dd>{t.bantuan}</dd>
  </dl>
  <form method="dialog" class="mt-6">
    <button class="min-h-11 rounded border border-slate-400 px-4">{t.tutup}</button>
  </form>
</dialog>

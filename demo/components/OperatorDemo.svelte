<script lang="ts">
  // The operator screen of the demo, reduced to what shows the flow: choose a loket, call,
  // call again, finish or skip, and call a specific number from the waiting or skipped list.
  import { onMount } from 'svelte';
  import type { JenisAksi } from '../../src/lib/antrian/aturan.ts';
  import Ikon from '../../src/components/Ikon.svelte';
  import { teks } from '../../src/lib/teks.ts';
  import {
    aksi,
    antrianLoket,
    LOKET,
    loket,
    namaLayanan,
    pengunjungLain,
    tiketDiLoket,
  } from '../lib/simulasi.ts';
  import { toko } from '../lib/toko.ts';

  const t = teks.operator;
  const ts = teks.demo.sim;
  const MAKS_ULANG = 3; // instansi.maks_panggil_ulang
  const TAMPIL = 6;

  let loketId = $state(1);
  let galat = $state('');
  let kini = $state(Date.now());

  const k = $derived($toko);
  const aktif = $derived(tiketDiLoket(k, loketId));
  const antre = $derived(antrianLoket(k, loketId));
  const dilewati = $derived(
    k.tiket.filter((x) => x.status === 'dilewati' && loket(loketId).layanan.includes(x.layananId)),
  );
  const lama = $derived.by(() => {
    const s = Math.max(0, Math.floor((kini - (aktif?.dipanggilPada ?? kini)) / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });

  onMount(() => {
    const iv = setInterval(() => (kini = Date.now()), 1000);
    return () => clearInterval(iv);
  });

  function jalankan(jenis: JenisAksi, tiketId: number | null = null) {
    galat = '';
    try {
      toko.ubah((s, w) => aksi(s, jenis, loketId, tiketId, w));
    } catch (e) {
      galat = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<div class="space-y-4">
  <div class="flex flex-wrap gap-2" role="group" aria-label={teks.demo.sim.operator}>
    {#each LOKET as l (l.id)}
      <button
        type="button"
        class={['tombol', l.id === loketId ? 'tombol-utama' : 'tombol-garis']}
        aria-pressed={l.id === loketId}
        onclick={() => ((loketId = l.id), (galat = ''))}
      >
        {l.nama}
        <span class="text-xs opacity-80">({l.layanan.map(namaLayanan).join(', ')})</span>
      </button>
    {/each}
  </div>

  <section class={['p-5', aktif ? 'sorotan' : 'kartu']}>
    <h3 class={['text-sm', aktif ? 'text-white/80' : 'text-ink-muted']}>{t.tiketAktif}</h3>
    {#if aktif}
      <div class="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-5xl leading-tight font-bold tabular-nums">{aktif.kode}</p>
          <p class="font-medium">
            {namaLayanan(aktif.layananId)}{aktif.nama ? ` · ${aktif.nama}` : ''}
          </p>
          <p class="mt-1 text-sm text-white/80">
            {t.dipanggilKali(aktif.jumlahDipanggil)}
            {#if aktif.prioritas}<span class="lencana ml-1" data-status="prioritas">
                {t.prioritas}
              </span>{/if}
          </p>
        </div>
        <p class="text-right">
          <span class="block text-sm text-white/80">{ts.sejak}</span>
          <span class="text-3xl font-semibold tabular-nums">{lama}</span>
        </p>
      </div>
      {#if aktif.jumlahDipanggil > MAKS_ULANG}
        <p class="mt-3 rounded-xl bg-white/15 px-3 py-2 text-sm">{t.batasUlang}</p>
      {/if}
    {:else}
      <p class="mt-1 text-ink-muted">{t.kosong}</p>
    {/if}
  </section>

  <div class="grid gap-2 sm:grid-cols-3">
    {#if aktif}
      <button
        type="button"
        class="tombol tombol-utama tombol-besar"
        onclick={() => jalankan('selesai')}
      >
        <Ikon nama="selesai" />{t.aksi.selesai}
      </button>
      <button
        type="button"
        class="tombol tombol-garis tombol-besar"
        onclick={() => jalankan('ulang')}
      >
        <Ikon nama="ulang" />{t.aksi.ulang}
      </button>
      <button
        type="button"
        class="tombol tombol-garis tombol-besar"
        onclick={() => jalankan('lewati')}
      >
        <Ikon nama="lewati" />{t.aksi.lewati}
      </button>
    {:else}
      <button
        type="button"
        class="tombol tombol-utama tombol-besar sm:col-span-3"
        disabled={!antre.length}
        onclick={() => jalankan('berikutnya')}
      >
        <Ikon nama="panggil" />{t.aksi.berikutnya}
      </button>
    {/if}
  </div>
  <p role="alert" class="galat">{galat}</p>

  <section class="kartu p-4">
    <h3 class="font-semibold">{t.antrianMenunggu}</h3>
    <p class="text-sm text-ink-muted">{t.jumlahMenunggu(antre.length)}</p>
    {#if antre.length}
      <div class="mt-2 overflow-x-auto">
        <table class="tabel w-full">
          <thead>
            <tr>
              <th>{t.kolom.kode}</th>
              <th>{t.kolom.layanan}</th>
              <th>{t.kolom.nama}</th>
              <th><span class="sr-only">{t.kolom.aksi}</span></th>
            </tr>
          </thead>
          <tbody>
            {#each antre.slice(0, TAMPIL) as x (x.id)}
              <tr>
                <td class="font-semibold tabular-nums">
                  {x.kode}
                  {#if x.prioritas}<span class="lencana ml-1" data-status="prioritas">
                      {t.prioritas}
                    </span>{/if}
                </td>
                <td>{namaLayanan(x.layananId)}</td>
                <td class="text-ink-muted">{x.nama ?? '–'}</td>
                <td class="text-right">
                  <button
                    type="button"
                    class="tombol tombol-ikon"
                    aria-label={`${t.aksi.panggil} ${x.kode}`}
                    title={aktif ? t.selesaikanDulu : t.aksi.panggil}
                    disabled={!!aktif}
                    onclick={() => jalankan('panggil', x.id)}
                  >
                    <Ikon nama="panggil" />
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if antre.length > TAMPIL}
        <p class="mt-2 text-sm text-ink-muted">{ts.lainnya(antre.length - TAMPIL)}</p>
      {/if}
    {/if}
  </section>

  <section class="kartu p-4">
    <h3 class="font-semibold">{t.dilewati}</h3>
    {#if dilewati.length}
      <ul class="mt-2 flex flex-wrap gap-2">
        {#each dilewati as x (x.id)}
          <li>
            <button
              type="button"
              class="tombol tombol-garis"
              disabled={!!aktif}
              title={aktif ? t.selesaikanDulu : t.aksi.panggil}
              onclick={() => jalankan('panggil', x.id)}
            >
              <Ikon nama="panggil" />{x.kode}
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-sm text-ink-muted">{t.tidakAda}</p>
    {/if}
  </section>

  <div class="flex flex-wrap gap-2">
    <button
      type="button"
      class="tombol tombol-sekunder"
      onclick={() => toko.ubah((s, w) => pengunjungLain(s, w))}
    >
      <Ikon nama="tambah" />{ts.pengunjungLain}
    </button>
    <button
      type="button"
      class="tombol tombol-hantu"
      onclick={() => confirm(ts.konfirmasiReset) && toko.reset()}
    >
      <Ikon nama="ulang" />{ts.reset}
    </button>
  </div>
</div>

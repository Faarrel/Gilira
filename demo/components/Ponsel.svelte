<script lang="ts">
  // The visitor's phone: choose a layanan, take a number, then follow the ticket status,
  // like src/pages/[layanan].astro and src/pages/ticket/[kode].astro.
  import { BATAS_HP, BATAS_NAMA } from '../../src/lib/antrian/masukan.ts';
  import Ikon from '../../src/components/Ikon.svelte';
  import { teks } from '../../src/lib/teks.ts';
  import {
    ambil,
    batal,
    diDepan,
    estimasi,
    LAYANAN,
    loket,
    menunggu,
    namaLayanan,
    sedangDipanggil,
  } from '../lib/simulasi.ts';
  import { toko } from '../lib/toko.ts';

  const t = teks.tiket;
  const td = teks.daftar;
  const ts = teks.demo.sim;

  const k = $derived($toko);
  const saya = $derived(k.tiket.find((x) => x.id === k.tiketSaya));
  let mengambil = $state(false);
  let pilihan = $state<number | null>(null);
  let galat = $state('');
  let nama = $state('');
  let noHp = $state('');
  let prioritas = $state(false);

  const layar = $derived(!saya || mengambil ? (pilihan ? 'form' : 'pilih') : 'tiket');
  const dipanggil = $derived(saya?.status === 'dipanggil');

  // Called: vibrate and change the tab title, like the real ticket page.
  const judulAsli = typeof document === 'undefined' ? '' : document.title;
  $effect(() => {
    if (dipanggil && saya) {
      navigator.vibrate?.([300, 150, 300]);
      document.title = t.judulDipanggil(saya.kode);
    } else {
      document.title = judulAsli;
    }
  });

  function coba(f: () => void) {
    galat = '';
    try {
      f();
    } catch (e) {
      galat = e instanceof Error ? e.message : String(e);
    }
  }

  function kirim(e: SubmitEvent) {
    e.preventDefault();
    coba(() => {
      toko.ubah((s, kini) => ambil(s, { layananId: pilihan!, nama, noHp, prioritas }, kini));
      mengambil = false;
      pilihan = null;
      nama = noHp = '';
      prioritas = false;
    });
  }
</script>

<div
  class="mx-auto h-[640px] w-full max-w-[340px] overflow-hidden rounded-[2.75rem] border-[10px] border-ink bg-ink shadow-xl"
>
  <div class="h-full overflow-y-auto rounded-[2rem] bg-bg p-4">
    <p class="mb-3 text-center text-sm font-semibold text-ink-muted">Gilira</p>

    {#if layar === 'pilih'}
      <h3 class="text-lg font-semibold">{td.pilihLayanan}</h3>
      <ul class="mt-3 space-y-3">
        {#each LAYANAN as l (l.id)}
          {@const n = menunggu(k, l.id)}
          <li>
            <button
              type="button"
              class="kartu flex w-full items-center gap-3 p-4 text-left hover:ring-2 hover:ring-primary-300"
              onclick={() => ((pilihan = l.id), (galat = ''))}
            >
              <span
                class="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-100 text-lg font-bold text-primary-800"
              >
                {l.awalan}
              </span>
              <span class="min-w-0 grow">
                <span class="block font-semibold">{l.nama}</span>
                <span class="block text-sm text-ink-muted">
                  {td.labelMenunggu}: {n} · {estimasi(k, l.id, n)}
                </span>
              </span>
              <Ikon nama="kanan" kelas="text-ink-faint" />
            </button>
          </li>
        {/each}
      </ul>
      {#if saya}
        <button
          type="button"
          class="tombol tombol-hantu mt-3 w-full"
          onclick={() => (mengambil = false)}
        >
          {td.lihatTiket}
        </button>
      {/if}
    {:else if layar === 'form' && pilihan}
      <button type="button" class="tombol tombol-hantu -ml-2" onclick={() => (pilihan = null)}>
        <Ikon nama="kembali" />
        {ts.kembali}
      </button>
      <h3 class="mt-1 text-lg font-semibold">{namaLayanan(pilihan)}</h3>
      <form class="mt-3 space-y-4" onsubmit={kirim}>
        <label class="block">
          <span class="label">{td.nama}</span>
          <input
            class="kolom"
            name="nama"
            bind:value={nama}
            maxlength={BATAS_NAMA.maks}
            autocomplete="off"
          />
        </label>
        <label class="block">
          <span class="label">{td.noHp}</span>
          <input
            class="kolom"
            name="noHp"
            inputmode="numeric"
            bind:value={noHp}
            maxlength={BATAS_HP.maks}
            oninput={() => (noHp = noHp.replace(/\D/g, ''))}
            autocomplete="off"
          />
        </label>
        <label class="flex items-start gap-2 text-sm">
          <input type="checkbox" class="mt-0.5 size-5" bind:checked={prioritas} />
          {ts.prioritas}
        </label>
        <p role="alert" class="galat">{galat}</p>
        <button class="tombol tombol-utama tombol-besar w-full">{td.tombol}</button>
      </form>
    {:else if saya}
      {@const depan = diDepan(k, saya)}
      {@const sedang = sedangDipanggil(k, saya.layananId)}
      <section
        class={[
          'sorotan p-5 text-center transition-colors',
          dipanggil && 'bg-primary-950 bg-none ring-4 ring-accent-400',
        ]}
      >
        <h3 class="text-white/80">{ts.nomorSaya}</h3>
        <p class="text-[64px] leading-tight font-bold tracking-tight tabular-nums">{saya.kode}</p>
        <p class="font-medium">{namaLayanan(saya.layananId)}</p>
        <p class="mt-2" aria-live="polite">
          <span class="lencana" data-status={saya.status}>{teks.status[saya.status]}</span>
        </p>
        {#if dipanggil && saya.loketId}
          <p role="alert" class="mt-3 text-2xl leading-tight font-bold text-accent-400">
            {t.menujuLoket(loket(saya.loketId).nama)}
          </p>
        {/if}
      </section>

      {#if saya.status === 'menunggu'}
        <dl class="mt-3 grid grid-cols-2 gap-3" aria-live="polite">
          <div class="kartu p-3">
            <dt class="text-xs text-ink-muted">{t.diDepan}</dt>
            <dd class="text-2xl font-semibold tabular-nums">{depan}</dd>
          </div>
          <div class="kartu p-3">
            <dt class="text-xs text-ink-muted">{t.estimasi}</dt>
            <dd class="font-semibold">{estimasi(k, saya.layananId, depan)}</dd>
          </div>
          <div class="kartu col-span-2 p-3">
            <dt class="text-xs text-ink-muted">{t.sedangDipanggil}</dt>
            <dd class="text-2xl font-semibold tabular-nums">{sedang?.kode ?? t.tidakAda}</dd>
          </div>
        </dl>
        <p role="alert" class="galat mt-2">{galat}</p>
        <button
          type="button"
          class="tombol tombol-sekunder mt-2 w-full border-danger text-danger"
          onclick={() => confirm(t.konfirmasiBatal) && coba(() => toko.ubah((s) => batal(s)))}
        >
          {t.batal}
        </button>
      {:else if saya.status !== 'dipanggil'}
        <p class="umpan umpan-info mt-3">
          <Ikon nama="info" />
          {ts.akhir[saya.status]}
        </p>
      {/if}

      {#if saya.status !== 'menunggu'}
        <button
          type="button"
          class="tombol tombol-garis mt-3 w-full"
          onclick={() => ((mengambil = true), (galat = ''))}
        >
          {ts.ambilLagi}
        </button>
      {/if}
    {/if}
  </div>
</div>

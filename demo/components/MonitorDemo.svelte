<script lang="ts">
  // The TV monitor of the demo: same layout as src/pages/monitor/[token].astro, sized in
  // container units so it fits the small panel, a full window, and portrait phones.
  import { onMount } from 'svelte';
  import { buatAudioCaller } from '../../src/lib/audio/audio-caller.ts';
  import { teks } from '../../src/lib/teks.ts';
  import { LOKET, loket, namaLayanan, tiketDiLoket } from '../lib/simulasi.ts';
  import { toko } from '../lib/toko.ts';

  /** Full page: the first tap or key unlocks sound and goes fullscreen. */
  let { penuh = false }: { penuh?: boolean } = $props();

  const t = teks.monitor;
  const d = teks.demo;
  const suara = buatAudioCaller();
  let suaraNyala = $state(false);
  let jam = $state('');
  let tanggal = $state('');
  let kedip = $state(false);

  const k = $derived($toko);
  const panggilan = $derived(k.panggilan);
  const tiketBesar = $derived(panggilan && k.tiket.find((x) => x.id === panggilan.tiketId));
  const sorot = $derived(kedip ? panggilan?.loketId : undefined);

  // A new call (not the one already there when the page opened): blink and announce it.
  let urutTerakhir = $toko.panggilan?.urut ?? 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const p = panggilan;
    if (!p) urutTerakhir = 0; // demo restarted
    if (!p || p.urut <= urutTerakhir) return;
    urutTerakhir = p.urut;
    const tiket = k.tiket.find((x) => x.id === p.tiketId);
    kedip = false;
    requestAnimationFrame(() => (kedip = true));
    clearTimeout(timer);
    timer = setTimeout(() => (kedip = false), 3000);
    if (tiket) void suara.panggil({ kode: tiket.kode, loket: loket(p.loketId).nomor });
  });

  function nyalakan() {
    suara.buka();
    if (penuh && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  onMount(() => {
    suara.pantau((on) => (suaraNyala = on));
    const fJam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
    const fTanggal = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const detak = () => {
      jam = fJam.format(new Date());
      tanggal = fTanggal.format(new Date());
    };
    detak();
    const iv = setInterval(detak, 10_000);
    if (!penuh) return () => clearInterval(iv);
    nyalakan(); // works when autoplay is allowed (kiosk Chrome)
    addEventListener('pointerdown', nyalakan);
    addEventListener('keydown', nyalakan);
    return () => {
      clearInterval(iv);
      removeEventListener('pointerdown', nyalakan);
      removeEventListener('keydown', nyalakan);
    };
  });
</script>

<div class="relative h-full w-full overflow-hidden bg-bg text-ink [container-type:size]">
  <div class="layar contents">
    <div class="grid h-full grid-rows-[auto_1fr_auto]">
      <header
        class="mx-[2cqw] mt-[calc(var(--u)*2)] flex items-center gap-[1.2cqw] rounded-[calc(var(--u)*2.5)] bg-surface px-[2cqw] py-[calc(var(--u)*1)]"
      >
        <span
          aria-hidden="true"
          class="flex size-[calc(var(--u)*4.5)] items-center justify-center rounded-full bg-primary-600 text-[calc(var(--u)*2.4)] font-bold text-on-primary"
        >
          {d.instansi.slice(0, 1)}
        </span>
        <h2 class="min-w-0 grow truncate text-[calc(var(--u)*2.6)] font-semibold">{d.instansi}</h2>
        <p class="flex shrink-0 items-baseline gap-[1cqw]">
          <span class="text-[calc(var(--u)*2)] text-ink-muted">{tanggal}</span>
          <span class="text-[calc(var(--u)*3.2)] font-bold tabular-nums">{jam}</span>
        </p>
      </header>

      <section class="flex min-h-0 flex-col gap-[calc(var(--u)*2)] px-[2cqw] py-[calc(var(--u)*2)]">
        <div
          aria-live="assertive"
          class={[
            'sorotan relative flex min-h-0 flex-[3] flex-col items-center justify-center rounded-[calc(var(--u)*3)] text-center',
            kedip && 'panggilan-baru',
          ]}
        >
          <p class="text-[calc(var(--u)*3)] font-medium tracking-wide text-white/80 uppercase">
            {t.sedangDipanggil}
          </p>
          <p
            data-kode
            class="text-[calc(var(--u)*18)] leading-none font-bold tracking-tight text-white tabular-nums"
          >
            {tiketBesar?.kode ?? '–'}
          </p>
          <p
            class="mt-[calc(var(--u)*2)] rounded-full bg-white px-[3cqw] py-[calc(var(--u)*0.8)] text-[calc(var(--u)*5.5)] leading-tight font-semibold text-primary-900"
          >
            {panggilan ? loket(panggilan.loketId).nama : t.belumAda}
          </p>
          <p class="mt-[calc(var(--u)*1)] text-[calc(var(--u)*3)] text-white/80">
            {tiketBesar ? namaLayanan(tiketBesar.layananId) : ''}
          </p>
        </div>

        <ul class="grid min-h-0 flex-[2] auto-rows-fr grid-cols-3 gap-[calc(var(--u)*2)]">
          {#each LOKET as l, i (l.id)}
            {@const tk = tiketDiLoket(k, l.id)}
            <li
              class="kartu kartu-warna flex min-h-0 flex-col justify-center rounded-[calc(var(--u)*3)] px-[1.5cqw] py-[calc(var(--u)*1.2)] transition-colors"
              data-warna={i}
              data-sorot={sorot === l.id ? '' : undefined}
            >
              <p data-nama class="truncate text-[calc(var(--u)*2.8)] font-semibold">{l.nama}</p>
              <p
                data-kode={sorot === l.id ? '' : undefined}
                class="text-[calc(var(--u)*9)] leading-tight font-bold tabular-nums"
              >
                {tk?.kode ?? '–'}
              </p>
              <p data-info class="truncate text-[calc(var(--u)*2.2)] text-ink-muted">
                {tk ? namaLayanan(tk.layananId) : t.loketKosong}
              </p>
            </li>
          {/each}
        </ul>
      </section>

      <footer
        class="mx-[2cqw] mb-[calc(var(--u)*2)] flex items-center gap-[1.5cqw] rounded-[calc(var(--u)*2.5)] bg-surface px-[1cqw]"
      >
        <span
          class="shrink-0 rounded-full bg-primary-900 px-[calc(var(--u)*1.4)] py-[calc(var(--u)*0.4)] text-[calc(var(--u)*2)] font-semibold text-on-primary"
        >
          {t.info}
        </span>
        <div class="min-w-0 grow overflow-hidden py-[calc(var(--u)*1.1)]">
          <p class="berjalan inline-block text-[calc(var(--u)*2.6)] whitespace-nowrap">
            {d.teksBerjalan}
          </p>
        </div>
      </footer>
    </div>

    {#if !suaraNyala}
      {#if penuh}
        <p
          role="status"
          class="absolute bottom-[calc(var(--u)*9)] left-1/2 -translate-x-1/2 rounded-full bg-ink px-[calc(var(--u)*2)] py-[calc(var(--u)*0.8)] text-[calc(var(--u)*2)] font-medium text-white"
        >
          {t.suaraMati}
        </p>
      {:else}
        <button
          type="button"
          class="tombol tombol-utama absolute bottom-[calc(var(--u)*12)] left-1/2 -translate-x-1/2 shadow-lg"
          onclick={nyalakan}
        >
          {d.sim.nyalakanSuara}
        </button>
      {/if}
    {/if}
  </div>
</div>

<style>
  /* One size unit: the screen height on a TV, the width on a portrait screen (phones). */
  .layar {
    --u: 1cqh;
  }
  @container (orientation: portrait) {
    .layar {
      --u: 1.15cqw;
    }
  }
</style>

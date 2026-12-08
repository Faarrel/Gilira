<script lang="ts">
  // The TV monitor of the demo: same layout as src/pages/monitor/[token].astro, sized in
  // container units (cqh/cqw) so it fits both the small panel and a full browser window.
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
  <div class="grid h-full grid-rows-[auto_1fr_auto]">
    <header
      class="mx-[2cqw] mt-[2cqh] flex items-center gap-[1.2cqw] rounded-[2.5cqh] bg-surface px-[2cqw] py-[1cqh]"
    >
      <span
        aria-hidden="true"
        class="flex size-[4.5cqh] items-center justify-center rounded-full bg-primary-600 text-[2.4cqh] font-bold text-on-primary"
      >
        {d.instansi.slice(0, 1)}
      </span>
      <h2 class="min-w-0 grow truncate text-[2.6cqh] font-semibold">{d.instansi}</h2>
      <p class="flex shrink-0 items-baseline gap-[1cqw]">
        <span class="text-[2cqh] text-ink-muted">{tanggal}</span>
        <span class="text-[3.2cqh] font-bold tabular-nums">{jam}</span>
      </p>
    </header>

    <section class="flex min-h-0 flex-col gap-[2cqh] px-[2cqw] py-[2cqh]">
      <div
        aria-live="assertive"
        class={[
          'sorotan relative flex min-h-0 flex-[3] flex-col items-center justify-center rounded-[3cqh] text-center',
          kedip && 'panggilan-baru',
        ]}
      >
        <p class="text-[3cqh] font-medium tracking-wide text-white/80 uppercase">
          {t.sedangDipanggil}
        </p>
        <p
          data-kode
          class="text-[18cqh] leading-none font-bold tracking-tight text-white tabular-nums"
        >
          {tiketBesar?.kode ?? '–'}
        </p>
        <p
          class="mt-[2cqh] rounded-full bg-white px-[3cqw] py-[0.8cqh] text-[5.5cqh] leading-tight font-semibold text-primary-900"
        >
          {panggilan ? loket(panggilan.loketId).nama : t.belumAda}
        </p>
        <p class="mt-[1cqh] text-[3cqh] text-white/80">
          {tiketBesar ? namaLayanan(tiketBesar.layananId) : ''}
        </p>
      </div>

      <ul class="grid min-h-0 flex-[2] auto-rows-fr grid-cols-3 gap-[2cqh]">
        {#each LOKET as l, i (l.id)}
          {@const tk = tiketDiLoket(k, l.id)}
          <li
            class="kartu kartu-warna flex min-h-0 flex-col justify-center rounded-[3cqh] px-[1.5cqw] py-[1.2cqh] transition-colors"
            data-warna={i}
            data-sorot={sorot === l.id ? '' : undefined}
          >
            <p data-nama class="truncate text-[2.8cqh] font-semibold">{l.nama}</p>
            <p
              data-kode={sorot === l.id ? '' : undefined}
              class="text-[9cqh] leading-tight font-bold tabular-nums"
            >
              {tk?.kode ?? '–'}
            </p>
            <p data-info class="truncate text-[2.2cqh] text-ink-muted">
              {tk ? namaLayanan(tk.layananId) : t.loketKosong}
            </p>
          </li>
        {/each}
      </ul>
    </section>

    <footer
      class="mx-[2cqw] mb-[2cqh] flex items-center gap-[1.5cqw] rounded-[2.5cqh] bg-surface px-[1cqw]"
    >
      <span
        class="shrink-0 rounded-full bg-primary-900 px-[1.4cqh] py-[0.4cqh] text-[2cqh] font-semibold text-on-primary"
      >
        {t.info}
      </span>
      <div class="min-w-0 grow overflow-hidden py-[1.1cqh]">
        <p class="berjalan inline-block text-[2.6cqh] whitespace-nowrap">{d.teksBerjalan}</p>
      </div>
    </footer>
  </div>

  {#if !suaraNyala}
    {#if penuh}
      <p
        role="status"
        class="absolute bottom-[9cqh] left-1/2 -translate-x-1/2 rounded-full bg-ink px-[2cqh] py-[0.8cqh] text-[2cqh] font-medium text-white"
      >
        {t.suaraMati}
      </p>
    {:else}
      <button
        type="button"
        class="tombol tombol-utama absolute bottom-[12cqh] left-1/2 -translate-x-1/2 shadow-lg"
        onclick={nyalakan}
      >
        {d.sim.nyalakanSuara}
      </button>
    {/if}
  {/if}
</div>

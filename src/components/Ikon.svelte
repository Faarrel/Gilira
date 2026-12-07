<script lang="ts">
  import { IKON, type NamaIkon } from '../lib/ikon.ts';

  let { nama, kelas = '' }: { nama: NamaIkon; kelas?: string } = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 24 24"
  width="1.25em"
  height="1.25em"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
  class={kelas}
>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- constant markup from src/lib/ikon.ts, never user input -->
  {@html IKON[nama]}
</svg>

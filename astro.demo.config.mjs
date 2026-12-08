// Static demo (demo/): the queue runs in the visitor's browser, so it can be hosted for free
// on any static host. Build: npm run demo:build -> dist-demo/.
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Absolute URLs for link previews (og:image needs one).
  site: 'https://gilira.pages.dev',
  output: 'static',
  srcDir: './demo',
  outDir: './dist-demo',
  integrations: [svelte()],
  server: { port: 4322 },
  vite: { plugins: [tailwindcss()] },
});

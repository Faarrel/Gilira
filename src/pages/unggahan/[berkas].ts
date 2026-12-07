import type { APIRoute } from 'astro';
import { bacaUnggahan } from '../../lib/unggahan.ts';

/** Uploaded logos. Names are random per upload, so they never change and cache forever. */
export const GET: APIRoute = ({ params }) => {
  const isi = bacaUnggahan(params.berkas ?? '');
  if (!isi) return new Response('404', { status: 404 });
  return new Response(new Uint8Array(isi), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};

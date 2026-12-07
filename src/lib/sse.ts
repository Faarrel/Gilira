const DETAK_MS = 25_000;
const enc = new TextEncoder();

export type Kirim = (nama: string, data: unknown, id: number) => void;

/**
 * A text/event-stream response. `mulai` sends the first events and returns its cleanup; it may
 * call `tutup` to end the stream (for example when the client lost access).
 */
export function aliranSse(
  signal: AbortSignal,
  mulai: (kirim: Kirim, tutup: () => void) => () => void,
): Response {
  let selesai = false;
  let bersihkan: (() => void) | undefined;
  let detak: ReturnType<typeof setInterval> | undefined;
  let tutup = () => {};

  const body = new ReadableStream<Uint8Array>({
    start(ctrl) {
      const tulis = (s: string) => {
        if (!selesai) ctrl.enqueue(enc.encode(s));
      };
      tutup = () => {
        if (selesai) return;
        selesai = true;
        clearInterval(detak);
        signal.removeEventListener('abort', tutup);
        bersihkan?.();
        try {
          ctrl.close();
        } catch {
          // already closed by the client
        }
      };

      // A comment line keeps proxies from closing an idle connection.
      detak = setInterval(() => tulis(': detak\n\n'), DETAK_MS);
      signal.addEventListener('abort', tutup);
      const lepas = mulai(
        (nama, data, id) => tulis(`id: ${id}\nevent: ${nama}\ndata: ${JSON.stringify(data)}\n\n`),
        () => tutup(),
      );
      // `mulai` may have closed the stream before its cleanup existed.
      if (selesai) lepas();
      else bersihkan = lepas;
      if (signal.aborted) tutup();
    },
    cancel() {
      tutup();
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    },
  });
}

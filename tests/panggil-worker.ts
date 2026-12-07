// One "operator" with its own SQLite connection, calling until the queue is empty.
import { parentPort, workerData } from 'node:worker_threads';
import { Ditolak } from '../src/lib/antrian/galat.ts';
import { jalankanAksi } from '../src/lib/antrian/operator.ts';
import { bukaDb } from '../src/lib/db/index.ts';

const { path, loketId, penggunaId, kini, sinyal } = workerData as {
  path: string;
  loketId: number;
  penggunaId: number;
  kini: number;
  sinyal: SharedArrayBuffer;
};
const db = bukaDb(path);
const pelaku = { instansiId: 1, penggunaId };
const didapat: number[] = [];
const jeda = new Int32Array(new SharedArrayBuffer(4));

parentPort!.postMessage('siap');
Atomics.wait(new Int32Array(sinyal), 0, 0); // both workers start together

for (;;) {
  try {
    const t = jalankanAksi(db, pelaku, { aksi: 'berikutnya', loketId }, new Date(kini));
    didapat.push(t.id);
    jalankanAksi(db, pelaku, { aksi: 'lewati', loketId, tiketId: t.id }, new Date(kini));
    // Pause outside the transaction like a real operator. Without it one worker re-takes the
    // lock at once while SQLite's busy handler keeps the other asleep, and never interleaves.
    Atomics.wait(jeda, 0, 0, 1);
  } catch (e) {
    if (e instanceof Ditolak && e.status === 404) break; // queue empty
    throw e;
  }
}
parentPort!.postMessage(didapat);

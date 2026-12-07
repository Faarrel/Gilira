import { bukaDb } from '../src/lib/db/index.ts';
import { seed } from '../src/lib/db/seed.ts';

console.log(seed(bukaDb()) ? 'Data contoh dibuat.' : 'Database sudah berisi data. Dilewati.');

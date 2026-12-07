import { bukaDb, migrasi } from '../src/lib/db/index.ts';

migrasi(bukaDb());
console.log('Migrasi selesai.');

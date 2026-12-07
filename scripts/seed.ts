import { bukaDb } from '../src/lib/db/index.ts';
import { seed } from '../src/lib/db/seed.ts';
import { instansi, perangkatMonitor } from '../src/lib/db/skema.ts';
import { eq } from 'drizzle-orm';

const db = bukaDb();
console.log(seed(db) ? 'Data contoh dibuat.' : 'Database sudah berisi data. Dilewati.');

const monitor = db
  .select({ slug: instansi.slug, token: perangkatMonitor.token })
  .from(perangkatMonitor)
  .innerJoin(instansi, eq(perangkatMonitor.instansiId, instansi.id))
  .all();
for (const m of monitor) console.log(`Monitor: /${m.slug}/monitor/${m.token}`);

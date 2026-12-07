import { bukaDb } from './index.ts';

// One connection for the single app process. Run `npm run db:migrate` first.
export const db = bukaDb();

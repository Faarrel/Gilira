import { z } from 'zod';

export const skemaUsername = z.string().trim().toLowerCase().min(1).max(100);
export const skemaPassword = z.string().min(1).max(200);
export const skemaMasuk = z.object({
  instansi: z.string().min(1).max(100),
  username: skemaUsername,
  password: skemaPassword,
});

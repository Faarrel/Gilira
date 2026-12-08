// No server imports: the visitor form rules, shared by the server and the static demo.
import { z } from 'zod';
import { teks } from '../teks.ts';

const t = teks.ambil;

/** Limits shared by the form and the server (design: one place to change them). */
export const BATAS_NAMA = { min: 2, maks: 50 } as const;
export const BATAS_HP = { min: 10, maks: 13 } as const;

/**
 * Indonesian mobile number, digits only: 08 followed by 8 to 11 digits. A leading 62 (country
 * code typed without the plus) becomes 0, so one phone has one form.
 */
export const skemaHp = z
  .string()
  .max(20)
  .refine((v) => /^\d*$/.test(v), t.hpTidakValid)
  .transform((v) => v.replace(/^62(?=8)/, '0'))
  .refine(
    (v) =>
      v === '' || (v.length >= BATAS_HP.min && v.length <= BATAS_HP.maks && v.startsWith('08')),
    t.hpTidakValid,
  )
  .transform((v) => v || null);

/**
 * A person's name: letters (any script) with single spaces and the marks names use (. ' -).
 * No digits, symbols, emoji, markup or control characters.
 */
export const skemaNama = z
  .string()
  .max(200) // before trimming: refuse junk early
  .transform((v) => v.normalize('NFC').trim().replace(/\s+/g, ' '))
  .refine(
    (v) =>
      v === '' ||
      (v.length >= BATAS_NAMA.min &&
        v.length <= BATAS_NAMA.maks &&
        /^\p{L}[\p{L}\p{M} .'’-]*$/u.test(v)),
    t.namaTidakValid,
  )
  .transform((v) => v || null);

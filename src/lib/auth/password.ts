import { hash, verify } from '@node-rs/argon2';

export const hashPassword = (password: string) => hash(password);

// Verifying against a dummy hash keeps unknown usernames as slow as wrong passwords.
const tiruan = hash('tidak-dipakai');

export async function cocokPassword(hashTersimpan: string | undefined, password: string) {
  const cocok = await verify(hashTersimpan ?? (await tiruan), password);
  return hashTersimpan !== undefined && cocok;
}

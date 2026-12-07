declare namespace App {
  interface Locals {
    pengguna?: NonNullable<ReturnType<typeof import('./lib/auth/sesi.ts').periksaSesi>>['pengguna'];
  }
}

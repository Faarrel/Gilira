// No server imports: SSE clients subscribe to these names too.
export const NAMA_EVENT = [
  'tiket.dibuat',
  'tiket.dipanggil',
  'tiket.diperbarui',
  'antrian.diubah',
  'pengaturan.diubah',
] as const;
export type NamaEvent = (typeof NAMA_EVENT)[number];

/** Payload of `tiket.dipanggil`: what the monitor announces. */
export interface DataPanggilan {
  tiketId: number;
  layananId: number;
  kodeTampil: string;
  layanan: string;
  loketId: number;
  loket: string;
  nomorLoket: number;
  jenis: 'baru' | 'ulang';
}
